"""Stage 4 tests for AI integration interface, evidence validation, and analysis pipeline."""

from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings, get_settings
from app.db.session import build_engine, get_db
from app.integrations.base import AIProviderTimeoutError, AIProviderUnavailableError
from app.integrations.factory import build_ai_provider, get_ai_provider_dependency
from app.integrations.mock_provider import MockAIProvider
from app.main import create_app
from app.models.entities import AnalysisRun, ClientRequest, Evidence, Issue, Question, Requirement
from app.services.analysis_service import run_request_analysis

SAMPLE_TEXT = "Patients must book appointments online.\nPayment handling should be simple."


def _valid_payload() -> dict:
    return {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Online appointment booking for patients",
                "classification": "Confirmed",
                "confidence": 0.96,
                "metadata": {"category": "functional"},
                "evidence": [
                    {
                        "source_quote": "Patients must book appointments online.",
                        "evidence_type": "direct_quote",
                    }
                ],
            },
            {
                "ref_id": "r2",
                "description": "Payment handling workflow",
                "classification": "Unclear",
                "evidence": [
                    {
                        "source_quote": "Payment handling should be simple.",
                        "evidence_type": "partial_quote",
                    }
                ],
            },
            {
                "ref_id": "r3",
                "description": "Cancellation and refund policy",
                "classification": "Missing",
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "'Simple' payment handling does not specify a payment provider.",
                "severity": "high",
                "requirement_ref_id": "r2",
            }
        ],
        "questions": [
            {
                "question_text": "Which payment gateway should be integrated?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r2",
                "issue_ref_id": "i1",
            },
            {
                "question_text": "What cancellation window should apply?",
                "priority": "medium",
                "status": "open",
                "requirement_ref_id": "r3",
            },
        ],
    }


@pytest.fixture
def make_env(tmp_path: Path):
    """Factory creating an isolated FastAPI app with a configurable AI provider."""
    engines = []

    def _build(provider: MockAIProvider | None = None):
        db_path = tmp_path / f"analysis_{uuid4().hex}.db"
        engine = build_engine(f"sqlite:///{db_path}")
        engines.append(engine)
        session_local = sessionmaker(
            bind=engine,
            autocommit=False,
            autoflush=False,
            expire_on_commit=False,
        )
        app = create_app(db_engine=engine)

        def override_get_db():
            db = session_local()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        if provider is not None:
            app.dependency_overrides[get_ai_provider_dependency] = lambda: provider

        client = TestClient(app, raise_server_exceptions=False)
        client.__enter__()
        return client, session_local, engine

    clients = []

    def _managed_build(provider: MockAIProvider | None = None):
        client, session_local, engine = _build(provider)
        clients.append(client)
        signup = client.post(
            "/api/auth/signup",
            json={
                "full_name": "Analysis Tester",
                "email": f"analysis-{uuid4().hex[:8]}@example.com",
                "password": "Password!123",
                "accepted_terms": True,
            },
        )
        assert signup.status_code == 201
        client.headers["Authorization"] = f"Bearer {signup.json()['access_token']}"
        return client, session_local, engine

    yield _managed_build

    for client in clients:
        client.__exit__(None, None, None)
    for engine in engines:
        engine.dispose()


def _seed_request(client: TestClient, text: str = SAMPLE_TEXT) -> tuple[str, str]:
    project_id = client.post("/api/projects", json={"name": "Clinic MVP"}).json()["id"]
    req_res = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": text},
    )
    assert req_res.status_code == 201
    return project_id, req_res.json()["id"]


def test_successful_analysis_persistence_and_retrieval(make_env) -> None:
    """POST /api/analyze persists validated analysis and GET /api/analysis/{id} retrieves it."""
    client, session_factory, _ = make_env(MockAIProvider(payload=_valid_payload()))
    project_id, request_id = _seed_request(client)

    res = client.post("/api/analyze", json={"request_id": request_id})
    assert res.status_code == 201
    data = res.json()

    assert data["request_id"] == request_id
    assert data["project_id"] == project_id
    assert data["request_version"] == 1
    assert data["provider"] == "mock_test_double"
    assert data["status"] == "completed"
    assert data["original_text"] == SAMPLE_TEXT
    assert len(data["requirements"]) == 3
    assert len(data["issues"]) == 1
    assert len(data["questions"]) == 2

    # Check exact evidence substring and computed offset reference
    confirmed = next(r for r in data["requirements"] if r["classification"] == "Confirmed")
    assert confirmed["review_status"] == "ai_suggested"
    assert confirmed["evidence"][0]["source_quote"] == "Patients must book appointments online."
    assert confirmed["evidence"][0]["source_reference"] == "chars 0-39"

    missing = next(r for r in data["requirements"] if r["classification"] == "Missing")
    assert missing["evidence"] == []

    # Retrieve saved analysis
    fetched = client.get(f"/api/analysis/{data['analysis_id']}")
    assert fetched.status_code == 200
    assert fetched.json() == data

    # Original client request remains completely unchanged
    with session_factory() as db:
        saved_req = db.get(ClientRequest, request_id)
        assert saved_req is not None
        assert saved_req.original_text == SAMPLE_TEXT


def test_rejects_fabricated_and_paraphrased_evidence(make_env) -> None:
    """Evidence quotes that are fabricated or paraphrased fail with 422 and persist nothing."""
    bad_payload = {
        "requirements": [
            {
                "description": "Booking feature",
                "classification": "Confirmed",
                "evidence": [{"source_quote": "Users can schedule visits on the web."}],
            }
        ],
        "issues": [],
        "questions": [],
    }
    client, session_factory, _ = make_env(MockAIProvider(payload=bad_payload))
    _, request_id = _seed_request(client)

    res = client.post("/api/analyze", json={"request_id": request_id})
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "evidence_integrity_error"

    with session_factory() as db:
        assert db.scalars(select(AnalysisRun)).all() == []
        assert db.scalars(select(Requirement)).all() == []
        assert db.scalars(select(Evidence)).all() == []


def test_confirmed_without_evidence_and_missing_with_evidence_rejected(make_env) -> None:
    """Confirmed requires evidence; Missing forbids fabricated evidence."""
    confirmed_no_ev = {
        "requirements": [
            {
                "description": "Confirmed without quote",
                "classification": "Confirmed",
                "evidence": [],
            }
        ],
        "issues": [],
        "questions": [],
    }
    client1, _, _ = make_env(MockAIProvider(payload=confirmed_no_ev))
    _, req_id_1 = _seed_request(client1)
    r1 = client1.post("/api/analyze", json={"request_id": req_id_1})
    assert r1.status_code == 422
    assert r1.json()["error"]["code"] == "analysis_validation_error"

    missing_with_ev = {
        "requirements": [
            {
                "description": "Missing with fabricated quote",
                "classification": "Missing",
                "evidence": [{"source_quote": "Patients must book appointments online."}],
            }
        ],
        "issues": [],
        "questions": [],
    }
    client2, _, _ = make_env(MockAIProvider(payload=missing_with_ev))
    _, req_id_2 = _seed_request(client2)
    r2 = client2.post("/api/analyze", json={"request_id": req_id_2})
    assert r2.status_code == 422
    assert r2.json()["error"]["code"] == "analysis_validation_error"


def test_invalid_schema_classification_and_cross_references(make_env) -> None:
    """Malformed AI payloads, bad classifications, and dangling refs are rejected."""
    invalid_classification = {
        "requirements": [{"description": "Bad", "classification": "MAYBE", "evidence": []}],
        "issues": [],
        "questions": [],
    }
    client1, _, _ = make_env(MockAIProvider(payload=invalid_classification))
    _, req_id_1 = _seed_request(client1)
    assert client1.post("/api/analyze", json={"request_id": req_id_1}).status_code == 502

    dangling_ref = {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Booking",
                "classification": "Confirmed",
                "evidence": [{"source_quote": "Patients must book appointments online."}],
            }
        ],
        "issues": [],
        "questions": [
            {
                "question_text": "Clarify?",
                "requirement_ref_id": "does-not-exist",
            }
        ],
    }
    client2, _, _ = make_env(MockAIProvider(payload=dangling_ref))
    _, req_id_2 = _seed_request(client2)
    r2 = client2.post("/api/analyze", json={"request_id": req_id_2})
    assert r2.status_code == 422
    assert r2.json()["error"]["code"] == "analysis_validation_error"

    non_dict_client, _, _ = make_env(MockAIProvider(handler=lambda _t, _to: "not-a-dict"))  # type: ignore[arg-type]
    _, req_id_3 = _seed_request(non_dict_client)
    assert non_dict_client.post("/api/analyze", json={"request_id": req_id_3}).status_code == 502


def test_provider_unavailable_and_timeout_errors(make_env) -> None:
    """Provider unavailability (503) and timeouts (504) never save fake analysis."""
    # Unconfigured / gemini default factory raises 503
    with pytest.raises(AIProviderUnavailableError):
        build_ai_provider(Settings(_env_file=None, AI_PROVIDER="gemini", GEMINI_API_KEY=""))

    with pytest.raises(AIProviderUnavailableError):
        build_ai_provider(Settings(_env_file=None, AI_PROVIDER="stub", GEMINI_API_KEY=""))

    # Default app without configured provider returns 503 cleanly
    default_client, session_factory, _ = make_env(provider=None)
    default_client.app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        AI_PROVIDER="stub",
        GEMINI_API_KEY="",
    )
    _, req_id = _seed_request(default_client)
    unavail_res = default_client.post("/api/analyze", json={"request_id": req_id})
    assert unavail_res.status_code == 503
    assert unavail_res.json()["error"]["code"] == "ai_provider_unavailable"
    with session_factory() as db:
        assert db.scalars(select(AnalysisRun)).all() == []

    # Timeout returns 504
    def timeout_handler(_t: str, _to: int):
        raise AIProviderTimeoutError("Provider exceeded timeout.")

    timeout_client, _, _ = make_env(MockAIProvider(handler=timeout_handler))
    _, req_id_2 = _seed_request(timeout_client)
    timeout_res = timeout_client.post("/api/analyze", json={"request_id": req_id_2})
    assert timeout_res.status_code == 504
    assert timeout_res.json()["error"]["code"] == "ai_provider_timeout"


def test_multiple_analyses_do_not_corrupt_earlier_results(make_env) -> None:
    """Running analysis multiple times on the same request isolates each AnalysisRun."""
    client, _, _ = make_env(MockAIProvider(payload=_valid_payload()))
    _, request_id = _seed_request(client)

    run_1 = client.post("/api/analyze", json={"request_id": request_id}).json()
    run_2 = client.post("/api/analyze", json={"request_id": request_id}).json()

    assert run_1["analysis_id"] != run_2["analysis_id"]

    fetched_1 = client.get(f"/api/analysis/{run_1['analysis_id']}").json()
    fetched_2 = client.get(f"/api/analysis/{run_2['analysis_id']}").json()

    assert len(fetched_1["requirements"]) == 3
    assert len(fetched_2["requirements"]) == 3
    ids_1 = {r["id"] for r in fetched_1["requirements"]}
    ids_2 = {r["id"] for r in fetched_2["requirements"]}
    assert ids_1.isdisjoint(ids_2)


def test_unknown_and_invalid_request_and_analysis_ids(make_env) -> None:
    """Malformed UUIDs return 422; unknown request or analysis IDs return 404."""
    client, _, _ = make_env(MockAIProvider(payload=_valid_payload()))
    missing_id = str(uuid4())

    assert client.post("/api/analyze", json={"request_id": "bad-id"}).status_code == 422
    assert client.get("/api/analysis/bad-id").status_code == 422

    assert client.post("/api/analyze", json={"request_id": missing_id}).status_code == 404
    assert client.get(f"/api/analysis/{missing_id}").status_code == 404


def test_persistence_rollback_on_database_error(make_env, monkeypatch: pytest.MonkeyPatch) -> None:
    """Failure during commit rolls back all analysis rows atomically."""
    client, session_factory, _ = make_env(MockAIProvider(payload=_valid_payload()))
    _, request_id = _seed_request(client)

    with session_factory() as db:
        rolled_back = False
        real_rollback = db.rollback

        def spy_rollback() -> None:
            nonlocal rolled_back
            rolled_back = True
            real_rollback()

        def failing_commit() -> None:
            raise OperationalError("COMMIT", {}, Exception("simulated commit failure"))

        monkeypatch.setattr(db, "rollback", spy_rollback)
        monkeypatch.setattr(db, "commit", failing_commit)

        with pytest.raises(OperationalError):
            run_request_analysis(
                db,
                request_id=request_id,
                provider=MockAIProvider(payload=_valid_payload()),
                timeout_seconds=30,
            )
        assert rolled_back is True

    with session_factory() as verify_db:
        assert verify_db.scalars(select(AnalysisRun)).all() == []
        assert verify_db.scalars(select(Requirement)).all() == []
        assert verify_db.scalars(select(Evidence)).all() == []
        assert verify_db.scalars(select(Issue)).all() == []
        assert verify_db.scalars(select(Question)).all() == []
