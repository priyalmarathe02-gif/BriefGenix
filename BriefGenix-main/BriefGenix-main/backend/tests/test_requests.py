"""Stage 3 tests for project client-request management, integrity, isolation, and rollback."""

from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings, get_settings
from app.db.session import build_engine, get_db
from app.main import create_app
from app.models.entities import ClientRequest
from app.services.request_service import create_client_request


@pytest.fixture
def isolated_env(tmp_path: Path):
    """Create an isolated FastAPI app backed by a temporary SQLite database."""
    db_path = tmp_path / "requests_test.db"
    engine = build_engine(f"sqlite:///{db_path}")
    testing_session_local = sessionmaker(
        bind=engine,
        autocommit=False,
        autoflush=False,
        expire_on_commit=False,
    )

    test_app = create_app(db_engine=engine)
    test_settings = Settings(MAX_REQUEST_CHARS=100)

    def override_get_db():
        db = testing_session_local()
        try:
            yield db
        finally:
            db.close()

    def override_get_settings() -> Settings:
        return test_settings

    test_app.dependency_overrides[get_db] = override_get_db
    test_app.dependency_overrides[get_settings] = override_get_settings

    try:
        with TestClient(test_app, raise_server_exceptions=False) as client:
            auth_res = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "Request Tester",
                    "email": f"req-{uuid4().hex[:8]}@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert auth_res.status_code == 201
            client.headers["Authorization"] = f"Bearer {auth_res.json()['access_token']}"
            yield client, testing_session_local, db_path, test_settings
    finally:
        test_app.dependency_overrides.clear()
        engine.dispose()


def _create_project(client: TestClient, name: str = "Booking Platform") -> str:
    res = client.post("/api/projects", json={"name": name})
    assert res.status_code == 201
    return res.json()["id"]


def test_create_and_retrieve_request_persisted_in_sqlite(isolated_env) -> None:
    """POST creates a request (201), persists it in SQLite, and GET retrieves it."""
    client, session_factory, _, _ = isolated_env
    project_id = _create_project(client)

    text = "Patients need online appointment booking."
    create_res = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": text},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["project_id"] == project_id
    assert created["original_text"] == text
    assert created["version"] == 1
    assert "id" in created and "created_at" in created

    request_id = created["id"]

    # Retrieve via API
    get_res = client.get(f"/api/requests/{request_id}")
    assert get_res.status_code == 200
    assert get_res.json() == created

    # Verify directly in SQLite
    with session_factory() as db:
        row = db.get(ClientRequest, request_id)
        assert row is not None
        assert row.project_id == project_id
        assert row.original_text == text
        assert row.version == 1


def test_exact_original_text_preserved_verbatim(isolated_env) -> None:
    """Leading/trailing whitespace, tabs, CRLF/LF line breaks, and punctuation stay untouched."""
    client, _, _, _ = isolated_env
    project_id = _create_project(client)

    verbatim = "  \tFirst line with leading indent.\r\n\nSecond line with emoji/punct!  \n  "
    create_res = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": verbatim},
    )
    assert create_res.status_code == 201
    created = create_res.json()
    assert created["original_text"] == verbatim

    get_res = client.get(f"/api/requests/{created['id']}")
    assert get_res.status_code == 200
    assert get_res.json()["original_text"] == verbatim


def test_list_requests_empty_and_multiple_versions(isolated_env) -> None:
    """Listing handles empty projects and sequential versioned requests in order."""
    client, _, _, _ = isolated_env
    project_id = _create_project(client)

    empty_res = client.get(f"/api/projects/{project_id}/requests")
    assert empty_res.status_code == 200
    assert empty_res.json() == {"items": [], "total": 0}

    r1 = client.post(f"/api/projects/{project_id}/requests", json={"original_text": "Initial brief"})
    r2 = client.post(f"/api/projects/{project_id}/requests", json={"original_text": "Updated brief"})
    r3 = client.post(f"/api/projects/{project_id}/requests", json={"original_text": "Final brief"})

    assert r1.status_code == 201 and r1.json()["version"] == 1
    assert r2.status_code == 201 and r2.json()["version"] == 2
    assert r3.status_code == 201 and r3.json()["version"] == 3

    list_res = client.get(f"/api/projects/{project_id}/requests")
    assert list_res.status_code == 200
    data = list_res.json()
    assert data["total"] == 3
    assert [item["version"] for item in data["items"]] == [1, 2, 3]
    assert [item["original_text"] for item in data["items"]] == [
        "Initial brief",
        "Updated brief",
        "Final brief",
    ]


def test_cross_project_isolation_and_independent_versions(isolated_env) -> None:
    """Requests are strictly isolated per project and version independently."""
    client, _, _, _ = isolated_env
    project_a = _create_project(client, name="Project A")
    project_b = _create_project(client, name="Project B")

    a1 = client.post(f"/api/projects/{project_a}/requests", json={"original_text": "Alpha v1"})
    a2 = client.post(f"/api/projects/{project_a}/requests", json={"original_text": "Alpha v2"})
    b1 = client.post(f"/api/projects/{project_b}/requests", json={"original_text": "Beta v1"})

    assert a1.json()["version"] == 1
    assert a2.json()["version"] == 2
    assert b1.json()["version"] == 1

    list_a = client.get(f"/api/projects/{project_a}/requests").json()
    list_b = client.get(f"/api/projects/{project_b}/requests").json()

    assert list_a["total"] == 2
    assert all(item["project_id"] == project_a for item in list_a["items"])
    assert list_b["total"] == 1
    assert all(item["project_id"] == project_b for item in list_b["items"])


def test_empty_whitespace_and_oversized_requests_rejected(isolated_env) -> None:
    """Empty, whitespace-only, missing, extra-field, and oversized requests return 422."""
    client, _, _, test_settings = isolated_env
    project_id = _create_project(client)

    for payload in [
        {},
        {"original_text": ""},
        {"original_text": "   \t\n  "},
        {"original_text": "Valid", "extra_field": True},
    ]:
        res = client.post(f"/api/projects/{project_id}/requests", json=payload)
        assert res.status_code == 422
        assert res.json()["error"]["code"] == "validation_error"

    oversized = "x" * (test_settings.max_request_chars + 1)
    too_big = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": oversized},
    )
    assert too_big.status_code == 422
    assert too_big.json()["error"]["code"] == "request_too_large"

    # Boundary: exact max length is accepted
    exact_max = "x" * test_settings.max_request_chars
    ok_res = client.post(
        f"/api/projects/{project_id}/requests",
        json={"original_text": exact_max},
    )
    assert ok_res.status_code == 201


def test_invalid_uuids_and_nonexistent_resources(isolated_env) -> None:
    """Malformed UUIDs return 422; unknown project or request IDs return 404."""
    client, _, _, _ = isolated_env
    missing_id = str(uuid4())

    assert client.post("/api/projects/bad-id/requests", json={"original_text": "Hi"}).status_code == 422
    assert client.get("/api/projects/bad-id/requests").status_code == 422
    assert client.get("/api/requests/bad-id").status_code == 422

    post_missing = client.post(
        f"/api/projects/{missing_id}/requests",
        json={"original_text": "Hi"},
    )
    assert post_missing.status_code == 404
    assert post_missing.json()["error"]["code"] == "not_found"

    list_missing = client.get(f"/api/projects/{missing_id}/requests")
    assert list_missing.status_code == 404
    assert list_missing.json()["error"]["code"] == "not_found"

    get_missing = client.get(f"/api/requests/{missing_id}")
    assert get_missing.status_code == 404
    assert get_missing.json()["error"]["code"] == "not_found"


def test_request_persistence_across_app_restart(tmp_path: Path) -> None:
    """Saved requests survive disposing and recreating the app and SQLite engine."""
    db_path = tmp_path / "persist_requests.db"
    verbatim = "  Keep exact text.\nLine 2!  "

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
                "full_name": "Request Restart Tester",
                "email": "restart-req@example.com",
                "password": "Password!123",
                "accepted_terms": True,
            },
        )
        assert signup.status_code == 201
        token = signup.json()["access_token"]
        client_1.headers["Authorization"] = f"Bearer {token}"
        project_id = _create_project(client_1, name="Persistent")
        req_res = client_1.post(
            f"/api/projects/{project_id}/requests",
            json={"original_text": verbatim},
        )
        assert req_res.status_code == 201
        request_id = req_res.json()["id"]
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
            fetched = client_2.get(f"/api/requests/{request_id}")
            assert fetched.status_code == 200
            assert fetched.json()["original_text"] == verbatim
            assert fetched.json()["project_id"] == project_id
            assert fetched.json()["version"] == 1
    finally:
        engine_2.dispose()


def test_transaction_rollback_on_commit_failure(isolated_env, monkeypatch: pytest.MonkeyPatch) -> None:
    """Service rolls back the session cleanly when commit fails."""
    client, session_factory, _, _ = isolated_env
    project_id = _create_project(client, name="Rollback Test")

    with session_factory() as db:
        rolled_back = False
        real_rollback = db.rollback

        def spy_rollback() -> None:
            nonlocal rolled_back
            rolled_back = True
            real_rollback()

        def failing_commit() -> None:
            raise OperationalError("INSERT", {}, Exception("simulated write error"))

        monkeypatch.setattr(db, "rollback", spy_rollback)
        monkeypatch.setattr(db, "commit", failing_commit)

        with pytest.raises(OperationalError):
            create_client_request(
                db,
                project_id=project_id,
                original_text="Should roll back",
                max_request_chars=50000,
            )

        assert rolled_back is True

    # Verify nothing was persisted
    with session_factory() as verify_db:
        assert isinstance(verify_db, Session)
        rows = verify_db.scalars(select(ClientRequest).where(ClientRequest.project_id == project_id)).all()
        assert rows == []
