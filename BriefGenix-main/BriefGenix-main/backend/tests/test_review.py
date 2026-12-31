"""Stage 5 tests for human review workflows, transition rules, audit logs, and persistence."""

from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.db.session import build_engine, get_db
from app.integrations.factory import get_ai_provider_dependency
from app.integrations.mock_provider import MockAIProvider
from app.main import create_app
from app.models.entities import ClientRequest, ReviewLog
from app.schemas.analysis import RequirementUpdate
from app.services.review_service import update_requirement_review

SAMPLE_TEXT = "Patients must book appointments online.\nPayment handling should be simple."


def _analysis_payload() -> dict:
    return {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Online appointment booking",
                "classification": "Confirmed",
                "evidence": [
                    {
                        "source_quote": "Patients must book appointments online.",
                        "evidence_type": "direct_quote",
                    }
                ],
            },
            {
                "ref_id": "r2",
                "description": "Cancellation and refund policy",
                "classification": "Missing",
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "Payment handling is ambiguous.",
                "severity": "high",
                "requirement_ref_id": "r1",
            }
        ],
        "questions": [
            {
                "question_text": "Which payment gateway should be used?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r1",
                "issue_ref_id": "i1",
            }
        ],
    }


@pytest.fixture
def env(tmp_path: Path):
    """Isolated FastAPI app backed by a temporary SQLite DB with seeded analysis."""
    db_path = tmp_path / "review_test.db"
    engine = build_engine(f"sqlite:///{db_path}")
    session_local = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    app = create_app(db_engine=engine)

    def override_get_db():
        db = session_local()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_ai_provider_dependency] = lambda: MockAIProvider(payload=_analysis_payload())

    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            auth_res = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "Review Tester",
                    "email": f"review-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            token = auth_res.json()["access_token"]
            client.headers["Authorization"] = f"Bearer {token}"
            project_id = client.post("/api/projects", json={"name": "Clinic MVP"}).json()["id"]
            req_id = client.post(
                f"/api/projects/{project_id}/requests",
                json={"original_text": SAMPLE_TEXT},
            ).json()["id"]
            analysis = client.post("/api/analyze", json={"request_id": req_id}).json()
            yield client, session_local, db_path, analysis, req_id
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_requirement_edit_approve_reject_and_audit_trail(env) -> None:
    """Editing and approving requirements preserves evidence, original request, and full audit trail."""
    client, session_factory, _, analysis, req_id = env
    confirmed_req = next(r for r in analysis["requirements"] if r["classification"] == "Confirmed")
    original_ev = confirmed_req["evidence"]

    # Edit description + developer approval
    res1 = client.patch(
        f"/api/requirements/{confirmed_req['id']}",
        json={
            "description": "Patients can book clinic appointments online",
            "review_status": "developer_approved",
        },
    )
    assert res1.status_code == 200
    body1 = res1.json()
    assert body1["description"] == "Patients can book clinic appointments online"
    assert body1["review_status"] == "developer_approved"
    # Developer approval does NOT mean client confirmation
    assert body1["review_status"] != "client_confirmed"
    # Original evidence stays untouched
    assert body1["evidence"] == original_ev

    # Explicit rejection from developer_approved
    res2 = client.patch(
        f"/api/requirements/{confirmed_req['id']}",
        json={"review_status": "developer_rejected"},
    )
    assert res2.status_code == 200
    assert res2.json()["review_status"] == "developer_rejected"

    # Invalid jump directly from developer_rejected -> client_confirmed via PATCH is blocked
    bad_jump = client.patch(
        f"/api/requirements/{confirmed_req['id']}",
        json={"review_status": "client_confirmed"},
    )
    assert bad_jump.status_code == 422
    assert bad_jump.json()["error"]["code"] == "client_confirmation_requires_explicit_endpoint"

    # Verify original client request unchanged and audit history preserved chronologically
    with session_factory() as db:
        saved_req = db.get(ClientRequest, req_id)
        assert saved_req is not None and saved_req.original_text == SAMPLE_TEXT

        logs = list(
            db.scalars(
                select(ReviewLog)
                .where(ReviewLog.entity_type == "requirement", ReviewLog.entity_id == confirmed_req["id"])
                .order_by(ReviewLog.created_at.asc())
            ).all()
        )
        assert len(logs) == 2
        assert logs[0].previous_value == {
            "description": "Online appointment booking",
            "review_status": "ai_suggested",
        }
        assert logs[0].new_value == {
            "description": "Patients can book clinic appointments online",
            "review_status": "developer_approved",
        }
        assert logs[0].actor_type == "developer"
        assert logs[1].previous_value == {"review_status": "developer_approved"}
        assert logs[1].new_value == {"review_status": "developer_rejected"}


def test_missing_requirement_cannot_become_confirmed_without_evidence(env) -> None:
    """Promoting a Missing requirement with no evidence to Confirmed is rejected with 422."""
    client, _, _, analysis, _ = env
    missing_req = next(r for r in analysis["requirements"] if r["classification"] == "Missing")

    res = client.patch(
        f"/api/requirements/{missing_req['id']}",
        json={"classification": "Confirmed"},
    )
    assert res.status_code == 422
    assert res.json()["error"]["code"] == "evidence_required_for_confirmation"


def test_requirement_validation_and_error_cases(env) -> None:
    """Invalid IDs, unknown fields, empty descriptions, and empty payloads fail cleanly."""
    client, _, _, analysis, _ = env
    rid = analysis["requirements"][0]["id"]

    assert client.patch("/api/requirements/bad-id", json={"description": "x"}).status_code == 422
    assert client.patch(f"/api/requirements/{uuid4()}", json={"description": "x"}).status_code == 404
    assert client.patch(f"/api/requirements/{rid}", json={}).status_code == 422
    assert client.patch(f"/api/requirements/{rid}", json={"description": "   "}).status_code == 422
    assert client.patch(f"/api/requirements/{rid}", json={"classification": "BOGUS"}).status_code == 422
    assert client.patch(f"/api/requirements/{rid}", json={"extra": 123}).status_code == 422


def test_issue_review_updates_transitions_and_audit(env) -> None:
    """Issue edit, severity change, valid/invalid transitions, and audit trail work properly."""
    client, session_factory, _, analysis, _ = env
    issue = analysis["issues"][0]

    res = client.patch(
        f"/api/issues/{issue['id']}",
        json={"description": "Clarify Stripe vs Razorpay.", "severity": "critical", "status": "resolved"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["description"] == "Clarify Stripe vs Razorpay."
    assert body["severity"] == "critical"
    assert body["status"] == "resolved"
    assert body["request_id"] == issue["request_id"]

    # Invalid transition: resolved -> dismissed
    bad = client.patch(f"/api/issues/{issue['id']}", json={"status": "dismissed"})
    assert bad.status_code == 422
    assert bad.json()["error"]["code"] == "invalid_status_transition"

    # Bad ID / missing / invalid enum
    assert client.patch("/api/issues/not-uuid", json={"status": "open"}).status_code == 422
    assert client.patch(f"/api/issues/{uuid4()}", json={"status": "open"}).status_code == 404
    assert client.patch(f"/api/issues/{issue['id']}", json={"severity": "extreme"}).status_code == 422

    with session_factory() as db:
        logs = list(
            db.scalars(select(ReviewLog).where(ReviewLog.entity_type == "issue", ReviewLog.entity_id == issue["id"])).all()
        )
        assert len(logs) == 1
        assert logs[0].previous_value["status"] == "open"
        assert logs[0].new_value["status"] == "resolved"


def test_question_review_updates_transitions_and_links_preserved(env) -> None:
    """Question edits, priority/status changes, invalid transitions, and links stay intact."""
    client, session_factory, _, analysis, _ = env
    q = analysis["questions"][0]

    res = client.patch(
        f"/api/questions/{q['id']}",
        json={"question_text": "Which gateway (Stripe or Razorpay)?", "priority": "critical", "status": "asked"},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["question_text"] == "Which gateway (Stripe or Razorpay)?"
    assert body["priority"] == "critical"
    assert body["status"] == "asked"
    assert body["requirement_id"] == q["requirement_id"]
    assert body["issue_id"] == q["issue_id"]

    # Dismiss then confirm cannot jump straight to answered
    res2 = client.patch(f"/api/questions/{q['id']}", json={"status": "dismissed"})
    assert res2.status_code == 200
    bad = client.patch(f"/api/questions/{q['id']}", json={"status": "answered"})
    assert bad.status_code == 422
    assert bad.json()["error"]["code"] == "invalid_status_transition"

    # Bad ID / missing / blank text / invalid enum
    assert client.patch("/api/questions/bad-id", json={"status": "open"}).status_code == 422
    assert client.patch(f"/api/questions/{uuid4()}", json={"status": "open"}).status_code == 404
    assert client.patch(f"/api/questions/{q['id']}", json={"question_text": "   "}).status_code == 422
    assert client.patch(f"/api/questions/{q['id']}", json={"status": "unknown"}).status_code == 422

    with session_factory() as db:
        logs = list(
            db.scalars(
                select(ReviewLog).where(ReviewLog.entity_type == "question", ReviewLog.entity_id == q["id"])
            ).all()
        )
        assert len(logs) == 2


def test_review_rollback_on_commit_failure(env, monkeypatch: pytest.MonkeyPatch) -> None:
    """Failed commit during review rolls back both entity update and ReviewLog row."""
    _, session_factory, _, analysis, _ = env
    rid = analysis["requirements"][0]["id"]

    with session_factory() as db:
        rolled_back = False
        real_rollback = db.rollback

        def spy_rollback() -> None:
            nonlocal rolled_back
            rolled_back = True
            real_rollback()

        def failing_commit() -> None:
            raise OperationalError("COMMIT", {}, Exception("simulated failure"))

        monkeypatch.setattr(db, "rollback", spy_rollback)
        monkeypatch.setattr(db, "commit", failing_commit)

        with pytest.raises(OperationalError):
            update_requirement_review(
                db,
                requirement_id=rid,
                payload=RequirementUpdate(description="Should not persist"),
            )
        assert rolled_back is True

    with session_factory() as verify_db:
        logs = verify_db.scalars(select(ReviewLog).where(ReviewLog.entity_id == rid)).all()
        assert logs == []


def test_review_changes_persist_across_restart(env) -> None:
    """Reviewed changes persist after creating a brand-new engine and FastAPI app."""
    client, _, db_path, analysis, _ = env
    auth_header = client.headers["Authorization"]
    rid = analysis["requirements"][0]["id"]

    res = client.patch(
        f"/api/requirements/{rid}",
        json={"description": "Persisted reviewed desc", "review_status": "developer_approved"},
    )
    assert res.status_code == 200

    engine_2 = build_engine(f"sqlite:///{db_path}")
    factory_2 = sessionmaker(bind=engine_2, autocommit=False, autoflush=False, expire_on_commit=False)
    app_2 = create_app(db_engine=engine_2)

    def override_2():
        db = factory_2()
        try:
            yield db
        finally:
            db.close()

    app_2.dependency_overrides[get_db] = override_2
    try:
        with TestClient(app_2) as client_2:
            client_2.headers["Authorization"] = auth_header
            fetched = client_2.get(f"/api/analysis/{analysis['analysis_id']}").json()
            updated = next(r for r in fetched["requirements"] if r["id"] == rid)
            assert updated["description"] == "Persisted reviewed desc"
            assert updated["review_status"] == "developer_approved"
    finally:
        engine_2.dispose()


def test_patch_cannot_record_client_confirmation_and_explicit_endpoint_distinguishes_audit(env) -> None:
    """Developer PATCH blocks client_confirmed; explicit endpoint records separate audit event."""
    client, session_factory, _, analysis, req_id = env
    confirmed_req = next(r for r in analysis["requirements"] if r["classification"] == "Confirmed")
    missing_req = next(r for r in analysis["requirements"] if r["classification"] == "Missing")
    rid = confirmed_req["id"]

    # Developer approves first
    approve_res = client.patch(
        f"/api/requirements/{rid}",
        json={"review_status": "developer_approved"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["review_status"] == "developer_approved"

    # Attempting to set client_confirmed via ordinary PATCH is blocked
    blocked_res = client.patch(
        f"/api/requirements/{rid}",
        json={"review_status": "client_confirmed"},
    )
    assert blocked_res.status_code == 422
    assert blocked_res.json()["error"]["code"] == "client_confirmation_requires_explicit_endpoint"

    # Missing requirement with no evidence cannot be client-confirmed
    missing_confirm = client.post(
        f"/api/requirements/{missing_req['id']}/client-confirmation",
        json={
            "confirmation_source": "email 2026-12-29",
            "confirmation_note": "Tried confirming without evidence",
        },
    )
    assert missing_confirm.status_code == 422
    assert missing_confirm.json()["error"]["code"] == "evidence_required_for_confirmation"

    # Missing/blank source or note rejected
    assert client.post(
        f"/api/requirements/{rid}/client-confirmation",
        json={"confirmation_source": "   ", "confirmation_note": "Valid note"},
    ).status_code == 422

    # Explicit client confirmation succeeds and records separate audit metadata
    confirm_res = client.post(
        f"/api/requirements/{rid}/client-confirmation",
        json={
            "confirmation_source": "client email thread 2026-12-29",
            "confirmation_note": "Client explicitly confirmed online booking requirement.",
        },
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["review_status"] == "client_confirmed"

    with session_factory() as db:
        saved_req = db.get(ClientRequest, req_id)
        assert saved_req is not None and saved_req.original_text == SAMPLE_TEXT

        logs = list(
            db.scalars(
                select(ReviewLog)
                .where(ReviewLog.entity_type == "requirement", ReviewLog.entity_id == rid)
                .order_by(ReviewLog.created_at.asc())
            ).all()
        )
        assert len(logs) == 2
        assert logs[0].action == "review_update"
        assert logs[0].actor_type == "developer"
        assert logs[1].action == "client_confirmation"
        assert logs[1].actor_type == "client_confirmation_recorded"
        assert logs[1].new_value["confirmation_source"] == "client email thread 2026-12-29"
        assert logs[1].new_value["confirmation_note"] == "Client explicitly confirmed online booking requirement."
