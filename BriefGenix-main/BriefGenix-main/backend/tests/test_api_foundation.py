"""Stage 2 tests for FastAPI DB lifespan, project endpoints, error handling, and schemas."""

from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import inspect
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker

from app.db.session import build_engine, get_db
from app.main import create_app
from app.models.enums import RequirementClassification, ReviewStatus
from app.schemas import (
    AnalysisResponse,
    BriefContent,
    ClientRequestCreate,
    RequirementCreate,
)


@pytest.fixture
def isolated_env(tmp_path: Path):
    """Create an isolated FastAPI app backed by a temporary SQLite database."""
    db_path = tmp_path / "api_test.db"
    engine = build_engine(f"sqlite:///{db_path}")
    testing_session_local = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )

    test_app = create_app(db_engine=engine)

    def override_get_db():
        db = testing_session_local()
        try:
            yield db
        finally:
            db.close()

    test_app.dependency_overrides[get_db] = override_get_db

    try:
        with TestClient(test_app, raise_server_exceptions=False) as client:
            auth_res = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "API Foundation Tester",
                    "email": f"api-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            client.headers["Authorization"] = f"Bearer {auth_res.json()['access_token']}"
            yield client, engine, db_path
    finally:
        test_app.dependency_overrides.clear()
        engine.dispose()


def test_lifespan_initializes_all_database_tables(isolated_env) -> None:
    """FastAPI startup lifespan creates all eight ORM tables safely."""
    client, engine, _ = isolated_env
    response = client.get("/api/health")
    assert response.status_code == 200

    tables = set(inspect(engine).get_table_names())
    assert {
        "projects",
        "requests",
        "requirements",
        "evidence",
        "issues",
        "questions",
        "briefs",
        "revisions",
    }.issubset(tables)


def test_create_list_get_and_delete_project(isolated_env) -> None:
    """Project CRUD lifecycle works end-to-end with expected schemas and status codes."""
    client, _, _ = isolated_env

    # Empty list initially
    empty_res = client.get("/api/projects")
    assert empty_res.status_code == 200
    assert empty_res.json() == {"items": [], "total": 0}

    # Create project
    create_res = client.post(
        "/api/projects",
        json={"name": "  Dental Clinic Booking  ", "description": "Online appointment MVP"},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["name"] == "Dental Clinic Booking"
    assert created["description"] == "Online appointment MVP"
    assert "id" in created and "created_at" in created and "updated_at" in created
    project_id = created["id"]

    # List contains created project
    list_res = client.get("/api/projects")
    assert list_res.status_code == 200
    list_data = list_res.json()
    assert list_data["total"] == 1
    assert list_data["items"][0]["id"] == project_id

    # Retrieve single project
    get_res = client.get(f"/api/projects/{project_id}")
    assert get_res.status_code == 200
    assert get_res.json()["id"] == project_id

    # Delete project
    del_res = client.delete(f"/api/projects/{project_id}")
    assert del_res.status_code == 204
    assert del_res.content == b""

    # Verify deletion
    after_get = client.get(f"/api/projects/{project_id}")
    assert after_get.status_code == 404
    assert after_get.json()["error"]["code"] == "not_found"


def test_invalid_project_payloads_return_standard_422(isolated_env) -> None:
    """Missing, empty, or unknown fields return standardized 422 error responses."""
    client, _, _ = isolated_env

    for payload in [
        {},
        {"name": "   "},
        {"name": "Valid Name", "unexpected": "field"},
    ]:
        res = client.post("/api/projects", json=payload)
        assert res.status_code == 422
        body = res.json()
        assert "error" in body
        assert body["error"]["code"] == "validation_error"
        assert isinstance(body["error"]["details"], list)


def test_invalid_and_missing_project_ids(isolated_env) -> None:
    """Malformed UUIDs return 422; unknown valid UUIDs return 404."""
    client, _, _ = isolated_env

    bad_get = client.get("/api/projects/not-a-uuid")
    assert bad_get.status_code == 422
    assert bad_get.json()["error"]["code"] == "validation_error"

    bad_del = client.delete("/api/projects/not-a-uuid")
    assert bad_del.status_code == 422

    missing_id = str(uuid4())
    missing_get = client.get(f"/api/projects/{missing_id}")
    assert missing_get.status_code == 404
    assert missing_get.json()["error"]["code"] == "not_found"

    missing_del = client.delete(f"/api/projects/{missing_id}")
    assert missing_del.status_code == 404
    assert missing_del.json()["error"]["code"] == "not_found"


def test_project_persistence_across_app_restart(tmp_path: Path) -> None:
    """Projects created through one app instance persist in a fresh app instance."""
    db_path = tmp_path / "persist_api.db"
    engine_1 = build_engine(f"sqlite:///{db_path}")
    factory_1 = sessionmaker(bind=engine_1, autocommit=False, autoflush=False, expire_on_commit=False)
    app_1 = create_app(db_engine=engine_1)

    def override_1():
        db = factory_1()
        try:
            yield db
        finally:
            db.close()

    app_1.dependency_overrides[get_db] = override_1
    with TestClient(app_1) as client_1:
        signup = client_1.post(
            "/api/auth/signup",
            json={
                "full_name": "Restart Tester",
                "email": "restart-api@example.com",
                "password": "Password!123",
                "accepted_terms": True,
            },
        )
        assert signup.status_code == 201
        token = signup.json()["access_token"]
        client_1.headers["Authorization"] = f"Bearer {token}"
        res = client_1.post("/api/projects", json={"name": "Persistent API Project"})
        assert res.status_code == 201
        project_id = res.json()["id"]
    engine_1.dispose()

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
            client_2.headers["Authorization"] = f"Bearer {token}"
            res = client_2.get(f"/api/projects/{project_id}")
            assert res.status_code == 200
            assert res.json()["name"] == "Persistent API Project"
    finally:
        engine_2.dispose()


def test_database_error_returns_sanitized_500(tmp_path: Path) -> None:
    """Database errors return standardized 500 JSON without leaking internals."""
    engine = build_engine(f"sqlite:///{tmp_path / 'err_test.db'}")
    app = create_app(db_engine=engine)

    def failing_get_db():
        raise OperationalError("SELECT secret_table", {}, Exception("disk failure"))

    app.dependency_overrides[get_db] = failing_get_db
    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            res = client.get("/api/projects")
            assert res.status_code == 500
            body = res.json()
            assert body["error"]["code"] == "database_error"
            assert "secret_table" not in res.text
            assert "disk failure" not in res.text
    finally:
        engine.dispose()


def test_pydantic_schemas_reject_invalid_values() -> None:
    """Schemas for requests, requirements, analysis, and briefs validate strictly."""
    with pytest.raises(ValidationError):
        ClientRequestCreate(project_id=str(uuid4()), original_text="   ")

    with pytest.raises(ValidationError):
        RequirementCreate(
            description="Booking",
            classification="UnknownStatus",  # type: ignore[arg-type]
        )

    valid_req = RequirementCreate(
        description="Online booking",
        classification=RequirementClassification.CONFIRMED,
        review_status=ReviewStatus.AI_SUGGESTED,
    )
    assert valid_req.classification == RequirementClassification.CONFIRMED

    brief = BriefContent(overview="MVP", to_be_confirmed=["Payment gateway"])
    assert brief.to_be_confirmed == ["Payment gateway"]

    with pytest.raises(ValidationError):
        BriefContent(overview="MVP", unknown_field="nope")  # type: ignore[call-arg]

    analysis = AnalysisResponse(
        analysis_id=str(uuid4()),
        project_id=str(uuid4()),
        request_version=1,
        original_text="Book online",
        created_at="2026-12-29T10:30:00Z",  # type: ignore[arg-type]
    )
    assert analysis.status == "completed"
