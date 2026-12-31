"""Stage 7 tests for in-memory brief PDF export, layout, Unicode, headers, and integrity."""

import re
import zlib
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.db.session import build_engine, get_db
from app.integrations.factory import get_ai_provider_dependency
from app.integrations.mock_provider import MockAIProvider
from app.main import create_app
from app.models.entities import Brief, ClientRequest, Evidence, Revision
from app.services.pdf_service import sanitize_filename

SAMPLE_TEXT = (
    "Patients must book appointments online.\n"
    "Payment handling should be simple."
)


def _extract_pdf_text(pdf_bytes: bytes) -> str:
    """Decompress FlateDecode PDF content streams to inspect rendered text."""
    chunks: list[str] = []
    for match in re.finditer(rb"stream\r?\n(.*?)\r?\nendstream", pdf_bytes, flags=re.DOTALL):
        raw = match.group(1)
        try:
            decoded = zlib.decompress(raw).decode("latin-1", errors="ignore")
        except zlib.error:
            decoded = raw.decode("latin-1", errors="ignore")
        # Extract literal strings inside PDF TJ/Tj text operators
        chunks.extend(re.findall(r"\(([^)]*)\)", decoded))
    return " ".join(chunks)


def _payload() -> dict:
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
                "description": "Payment gateway handling",
                "classification": "Unclear",
                "evidence": [{"source_quote": "Payment handling should be simple."}],
            },
            {
                "ref_id": "r3",
                "description": "Cancellation policy",
                "classification": "Missing",
                "evidence": [],
            },
        ],
        "issues": [
            {
                "ref_id": "i1",
                "issue_type": "ambiguity",
                "description": "Payment provider not chosen.",
                "severity": "high",
                "requirement_ref_id": "r2",
            }
        ],
        "questions": [
            {
                "question_text": "Which gateway should be supported?",
                "priority": "high",
                "status": "open",
                "requirement_ref_id": "r2",
                "issue_ref_id": "i1",
            }
        ],
    }


@pytest.fixture
def env(tmp_path: Path):
    """Isolated FastAPI app with seeded project, request, analysis, and generated brief."""
    db_path = tmp_path / "pdf_test.db"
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
    app.dependency_overrides[get_ai_provider_dependency] = lambda: MockAIProvider(payload=_payload())

    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            auth_res = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "PDF Tester",
                    "email": f"pdf-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            client.headers["Authorization"] = f"Bearer {auth_res.json()['access_token']}"
            project_id = client.post(
                "/api/projects",
                json={"name": 'Clinic/Booking "MVP" — 2026!', "description": "Online dental booking platform"},
            ).json()["id"]
            req_id = client.post(
                f"/api/projects/{project_id}/requests",
                json={"original_text": SAMPLE_TEXT},
            ).json()["id"]
            analysis = client.post("/api/analyze", json={"request_id": req_id}).json()
            r1_id = analysis["requirements"][0]["id"]
            client.patch(f"/api/requirements/{r1_id}", json={"review_status": "developer_approved"})
            brief = client.post("/api/briefs/generate", json={"project_id": project_id}).json()
            yield client, session_local, project_id, req_id, analysis, brief
    finally:
        app.dependency_overrides.clear()
        engine.dispose()


def test_export_generated_brief_valid_pdf_headers_and_no_db_mutation(env) -> None:
    """GET /export returns valid PDF bytes, safe filename header, and leaves DB untouched."""
    client, session_factory, _, req_id, _, brief = env
    brief_id = brief["id"]

    res = client.get(f"/api/briefs/{brief_id}/export")
    assert res.status_code == 200
    assert res.headers["content-type"] == "application/pdf"
    disposition = res.headers["content-disposition"]
    assert disposition.startswith('attachment; filename="briefgenix-')
    assert disposition.endswith('.pdf"')
    assert "/" not in disposition and "\\" not in disposition

    pdf_bytes = res.content
    assert pdf_bytes.startswith(b"%PDF-")
    assert b"%%EOF" in pdf_bytes

    extracted = _extract_pdf_text(pdf_bytes)
    assert "Project Overview" in extracted
    assert "Problem Statement" in extracted
    assert "Functional Requirements" in extracted
    assert "Developer Approved" in extracted
    assert "Items Requiring Client Confirmation" in extracted
    assert "Open Questions" in extracted
    assert "Unresolved Issues" in extracted
    assert "Not specified" in extracted
    assert "Online appointment booking" in extracted

    # Verify export did not mutate brief, revisions, request, or evidence
    with session_factory() as db:
        revisions = list(db.scalars(select(Revision).where(Revision.brief_id == brief_id)).all())
        assert len(revisions) == 1
        assert db.get(ClientRequest, req_id).original_text == SAMPLE_TEXT  # type: ignore[union-attr]
        assert len(db.scalars(select(Evidence)).all()) == 2
        assert db.get(Brief, brief_id) is not None


def test_export_human_edited_brief_unicode_and_multipage(env) -> None:
    """Edited brief with Unicode symbols and long multi-page content exports cleanly."""
    client, _, _, _, _, brief = env
    brief_id = brief["id"]

    long_paragraph = " ".join(
        [f"Detail {i}: Patients receive smart quotes \u201chello\u201d, em-dash \u2014 €50 / ₹4000, and café." for i in range(90)]
    )
    edited = dict(brief["content"])
    edited["overview"] = long_paragraph
    edited["problem_statement"] = "Clients need clear scope — zero ambiguity."
    edited["non_functional_requirements"] = []
    edited["deliverables"] = []
    edited["constraints"] = []
    edited["dependencies"] = []

    patch_res = client.patch(
        f"/api/briefs/{brief_id}",
        json={"content": edited, "change_description": "Long Unicode edit"},
    )
    assert patch_res.status_code == 200

    res = client.get(f"/api/briefs/{brief_id}/export")
    assert res.status_code == 200
    pdf_bytes = res.content
    assert pdf_bytes.startswith(b"%PDF-")

    # Expect multiple pages due to long overview content
    page_count = len(re.findall(rb"/Type\s*/Page\b", pdf_bytes))
    assert page_count >= 2

    extracted = _extract_pdf_text(pdf_bytes)
    assert "Human-edited" in extracted
    assert "Clients need clear scope" in extracted
    assert "EUR 50" in extracted
    assert "INR 4000" in extracted


def test_export_invalid_and_missing_brief_ids(env) -> None:
    """Invalid UUID returns 422; unknown brief UUID returns 404."""
    client, _, _, _, _, _ = env

    bad = client.get("/api/briefs/not-a-uuid/export")
    assert bad.status_code == 422
    assert bad.json()["error"]["code"] == "validation_error"

    missing = client.get(f"/api/briefs/{uuid4()}/export")
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "not_found"


def test_sanitize_filename_removes_unsafe_characters() -> None:
    """Unsafe slashes, quotes, spaces, and control characters are stripped."""
    name = sanitize_filename('../../etc/passwd "Bad"\r\nName!', "12345678-aaaa-bbbb-cccc-ddddeeeeffff")
    assert name == "briefgenix-etc-passwd-bad-name-12345678.pdf"
    assert "/" not in name and "\\" not in name and "\r" not in name and "\n" not in name
