"""Stage 6 tests for structured project brief generation, integrity, editing, and revisions."""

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
from app.models.entities import Brief, ClientRequest, Evidence, Revision
from app.schemas.brief import BriefGenerateRequest
from app.services.brief_service import generate_project_brief

SAMPLE_TEXT = (
    "Patients must book appointments online.\n"
    "Payment handling should be simple.\n"
    "We expect doctors to view their schedule."
)


def _analysis_payload() -> dict:
    return {
        "requirements": [
            {
                "ref_id": "r1",
                "description": "Online appointment booking",
                "classification": "Confirmed",
                "evidence": [{"source_quote": "Patients must book appointments online."}],
            },
            {
                "ref_id": "r2",
                "description": "Doctor schedule view",
                "classification": "Confirmed",
                "evidence": [{"source_quote": "We expect doctors to view their schedule."}],
            },
            {
                "ref_id": "r3",
                "description": "Payment gateway workflow",
                "classification": "Unclear",
                "evidence": [{"source_quote": "Payment handling should be simple."}],
            },
            {
                "ref_id": "r4",
                "description": "Cancellation and refund policy",
                "classification": "Missing",
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "'Simple' payment handling lacks provider specification.",
                "severity": "high",
                "requirement_ref_id": "r3",
            },
            {
                "ref_id": "i2",
                "issue_type": "assumption",
                "description": "Assumed web-only application without native mobile apps.",
                "severity": "medium",
            },
        ],
        "questions": [
            {
                "question_text": "Which payment gateway should be integrated?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r3",
                "issue_ref_id": "i1",
            },
            {
                "question_text": "What is the cancellation window?",
                "priority": "medium",
                "status": "open",
                "requirement_ref_id": "r4",
            },
        ],
    }


@pytest.fixture
def env(tmp_path: Path):
    """Isolated FastAPI app with seeded project, request, and analysis."""
    db_path = tmp_path / "brief_test.db"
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
                    "full_name": "Brief Tester",
                    "email": f"brief-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            client.headers["Authorization"] = f"Bearer {auth_res.json()['access_token']}"
            project_id = client.post(
                "/api/projects",
                json={"name": "Clinic Booking MVP", "description": "Dental clinic appointment platform"},
            ).json()["id"]
            req_id = client.post(
                f"/api/projects/{project_id}/requests",
                json={"original_text": SAMPLE_TEXT},
            ).json()["id"]
            analysis = client.post("/api/analyze", json={"request_id": req_id}).json()
            yield client, session_local, db_path, project_id, req_id, analysis
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_generate_brief_preserves_distinctions_and_unresolved_items(env) -> None:
    """Generated brief keeps AI suggestions, developer approval, and client confirmation distinct."""
    client, session_factory, _, project_id, req_id, analysis = env
    confirmed_reqs = [r for r in analysis["requirements"] if r["classification"] == "Confirmed"]
    r1_id = confirmed_reqs[0]["id"]
    r2_id = confirmed_reqs[1]["id"]

    # Developer approves r1 (NOT client confirmed)
    assert client.patch(f"/api/requirements/{r1_id}", json={"review_status": "developer_approved"}).status_code == 200
    # Client explicitly confirms r2
    assert (
        client.post(
            f"/api/requirements/{r2_id}/client-confirmation",
            json={
                "confirmation_source": "client call 2026-12-29",
                "confirmation_note": "Confirmed doctor schedule view is in MVP.",
            },
        ).status_code
        == 200
    )

    gen_res = client.post(
        "/api/briefs/generate",
        json={"project_id": project_id, "request_id": req_id, "analysis_id": analysis["analysis_id"]},
    )
    assert gen_res.status_code == 201
    brief = gen_res.json()
    assert brief["project_id"] == project_id
    assert brief["version"] == 1

    content = brief["content"]
    assert content["overview"] == "Dental clinic appointment platform"
    assert content["problem_statement"] == "Not specified"
    assert content["objective"] == "Not specified"
    assert len(content["confirmed_requirements"]) == 2
    assert len(content["functional_requirements"]) == 4

    # Check exact evidence & client-confirmation distinction
    fr_map = {item["id"]: item for item in content["functional_requirements"]}
    assert fr_map[r1_id]["review_status"] == "developer_approved"
    assert fr_map[r1_id]["is_client_confirmed"] is False
    assert fr_map[r1_id]["evidence"][0]["source_quote"] == "Patients must book appointments online."
    assert fr_map[r2_id]["review_status"] == "client_confirmed"
    assert fr_map[r2_id]["is_client_confirmed"] is True

    # Unconfirmed items include r1 (developer_approved != client_confirmed), r3, r4
    needs_confirm_ids = {item["requirement_id"] for item in content["items_requiring_client_confirmation"]}
    assert r1_id in needs_confirm_ids
    assert r2_id not in needs_confirm_ids

    # Unresolved issues, assumptions, and open questions are never silently omitted
    assert len(content["unresolved_issues"]) == 1
    assert len(content["assumptions_requiring_confirmation"]) == 1
    assert len(content["open_questions"]) == 2
    assert len(content["unresolved_questions"]) == 2
    assert any("Cancellation and refund policy" in item for item in content["to_be_confirmed"])
    assert content["source_metadata"]["origin"] == "generated"
    assert content["source_metadata"]["request_id"] == req_id
    assert content["source_metadata"]["analysis_id"] == analysis["analysis_id"]

    # Retrieve via GET
    get_res = client.get(f"/api/briefs/{brief['id']}")
    assert get_res.status_code == 200
    assert get_res.json() == brief

    # Original request and evidence untouched
    with session_factory() as db:
        saved_req = db.get(ClientRequest, req_id)
        assert saved_req is not None and saved_req.original_text == SAMPLE_TEXT
        revisions = list(db.scalars(select(Revision).where(Revision.brief_id == brief["id"])).all())
        assert len(revisions) == 1
        assert revisions[0].change_description == "Initial generated brief"


def test_edit_brief_persists_creates_revision_and_preserves_evidence(env) -> None:
    """PATCH updates brief content, marks origin human_edited, saves Revision, and leaves analysis intact."""
    client, session_factory, _, project_id, req_id, analysis = env
    brief = client.post("/api/briefs/generate", json={"project_id": project_id}).json()
    brief_id = brief["id"]

    edited_content = dict(brief["content"])
    edited_content["problem_statement"] = "Patients struggle to book appointments by phone."
    edited_content["objective"] = "Enable 24/7 online booking."

    patch_res = client.patch(
        f"/api/briefs/{brief_id}",
        json={"content": edited_content, "change_description": "Added problem statement and objective"},
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["content"]["problem_statement"] == "Patients struggle to book appointments by phone."
    assert updated["content"]["objective"] == "Enable 24/7 online booking."
    assert updated["content"]["source_metadata"]["origin"] == "human_edited"
    assert updated["content"]["source_metadata"]["analysis_id"] == analysis["analysis_id"]
    assert "edited_at" in updated["content"]["source_metadata"]

    with session_factory() as db:
        revisions = list(
            db.scalars(
                select(Revision).where(Revision.brief_id == brief_id).order_by(Revision.created_at.asc())
            ).all()
        )
        assert len(revisions) == 2
        assert revisions[0].content_snapshot["problem_statement"] == "Not specified"
        assert revisions[1].content_snapshot["problem_statement"] == "Patients struggle to book appointments by phone."
        assert revisions[1].change_description == "Added problem statement and objective"

        # Original request and evidence untouched
        assert db.get(ClientRequest, req_id).original_text == SAMPLE_TEXT  # type: ignore[union-attr]
        assert len(db.scalars(select(Evidence)).all()) == 3


def test_brief_validation_cross_project_and_missing_records(env) -> None:
    """Invalid IDs, missing records, missing analyses, and cross-project references fail cleanly."""
    client, _, _, project_id, _, analysis = env
    missing_id = str(uuid4())

    other_project = client.post("/api/projects", json={"name": "Other Project"}).json()["id"]

    assert client.get("/api/briefs/bad-id").status_code == 422
    assert client.get(f"/api/briefs/{missing_id}").status_code == 404
    assert client.patch(f"/api/briefs/{missing_id}", json={"content": {"overview": "x"}}).status_code == 404

    # Other project has no requests
    no_req = client.post("/api/briefs/generate", json={"project_id": other_project})
    assert no_req.status_code == 422
    assert no_req.json()["error"]["code"] == "request_required"

    # Cross-project analysis reference rejected
    cross_ref = client.post(
        "/api/briefs/generate",
        json={"project_id": other_project, "analysis_id": analysis["analysis_id"]},
    )
    assert cross_ref.status_code == 422
    assert cross_ref.json()["error"]["code"] == "invalid_reference"

    # Request without analysis rejected
    other_req = client.post(
        f"/api/projects/{other_project}/requests",
        json={"original_text": "Unanalyzed request."},
    ).json()["id"]
    no_analysis = client.post(
        "/api/briefs/generate",
        json={"project_id": other_project, "request_id": other_req},
    )
    assert no_analysis.status_code == 422
    assert no_analysis.json()["error"]["code"] == "analysis_required"


def test_brief_generation_rollback_on_commit_failure(env, monkeypatch: pytest.MonkeyPatch) -> None:
    """Failed DB commit rolls back both Brief and Revision rows atomically."""
    _, session_factory, _, project_id, _, _ = env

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
            generate_project_brief(db, payload=BriefGenerateRequest(project_id=project_id))  # type: ignore[arg-type]
        assert rolled_back is True

    with session_factory() as verify_db:
        assert verify_db.scalars(select(Brief)).all() == []
        assert verify_db.scalars(select(Revision)).all() == []


def test_phase4_brief_sections_lists_revisions_and_pdf(env) -> None:
    """Extended 12 brief sections, project list endpoints, revisions, and PDF export stay consistent."""
    client, _, _, project_id, _, analysis = env

    # Project analyses list endpoint returns the run
    analyses_res = client.get(f"/api/projects/{project_id}/analyses")
    assert analyses_res.status_code == 200
    assert len(analyses_res.json()) == 1
    assert analyses_res.json()[0]["analysis_id"] == analysis["analysis_id"]

    # Initially zero briefs
    empty_briefs = client.get(f"/api/projects/{project_id}/briefs")
    assert empty_briefs.status_code == 200
    assert empty_briefs.json() == {"items": [], "total": 0}

    # Generate v1 brief
    gen_res = client.post("/api/briefs/generate", json={"project_id": project_id})
    assert gen_res.status_code == 201
    brief = gen_res.json()
    content = brief["content"]
    assert content["user_roles"] == []
    assert content["workflows"] == []
    assert content["technical_requirements"] == []
    assert content["acceptance_criteria"] == []
    assert content["source_metadata"]["original_request_text"] == SAMPLE_TEXT

    # Edit new Phase 4 sections
    edited = dict(content)
    edited["user_roles"] = ["Clinic Admin", "Patient"]
    edited["workflows"] = ["Patient selects slot -> Confirmation email dispatched"]
    edited["technical_requirements"] = ["TLS 1.3 transport encryption"]
    edited["acceptance_criteria"] = ["Booking confirmation displays within 2 seconds"]

    patch_res = client.patch(
        f"/api/briefs/{brief['id']}",
        json={"content": edited, "change_description": "Populated roles, workflows, and acceptance criteria"},
    )
    assert patch_res.status_code == 200
    updated = patch_res.json()
    assert updated["content"]["user_roles"] == ["Clinic Admin", "Patient"]
    assert updated["content"]["source_metadata"]["original_request_text"] == SAMPLE_TEXT

    # Project briefs list & revision history endpoints
    briefs_list = client.get(f"/api/projects/{project_id}/briefs")
    assert briefs_list.status_code == 200
    assert briefs_list.json()["total"] == 1
    assert briefs_list.json()["items"][0]["id"] == brief["id"]

    revisions_res = client.get(f"/api/briefs/{brief['id']}/revisions")
    assert revisions_res.status_code == 200
    assert len(revisions_res.json()) == 2
    assert revisions_res.json()[0]["change_description"] == "Populated roles, workflows, and acceptance criteria"

    # Export edited brief to PDF cleanly
    pdf_res = client.get(f"/api/briefs/{brief['id']}/export")
    assert pdf_res.status_code == 200
    assert pdf_res.headers["content-type"] == "application/pdf"
    assert pdf_res.content.startswith(b"%PDF-")
