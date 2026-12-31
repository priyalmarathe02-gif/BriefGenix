"""Stage 4.1 tests verifying safe in-place upgrade from Stage 3 SQLite schema to Stage 4."""

import sqlite3
from pathlib import Path
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.orm import sessionmaker

from app.db.session import build_engine, get_db, init_db
from app.integrations.factory import get_ai_provider_dependency
from app.integrations.mock_provider import MockAIProvider
from app.main import create_app
from app.models.entities import Issue, Project, Question, Requirement


def _create_stage3_sqlite_db(db_path: Path) -> dict[str, str]:
    """Create a realistic Stage 3 SQLite database (no analysis_runs table or analysis_id cols)."""
    ids = {
        "project_id": str(uuid4()),
        "request_id": str(uuid4()),
        "requirement_id": str(uuid4()),
        "evidence_id": str(uuid4()),
        "issue_id": str(uuid4()),
        "question_id": str(uuid4()),
    }
    ts = "2026-12-29T10:00:00+00:00"
    req_text = "Patients must book appointments online.\nPayment handling should be simple."

    conn = sqlite3.connect(db_path)
    try:
        conn.execute("PRAGMA foreign_keys=ON")
        conn.executescript(
            """
            CREATE TABLE projects (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                name VARCHAR(200) NOT NULL,
                description TEXT,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            );
            CREATE TABLE requests (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                original_text TEXT NOT NULL,
                version INTEGER NOT NULL CHECK (version >= 1),
                created_at DATETIME NOT NULL,
                UNIQUE (project_id, version)
            );
            CREATE TABLE requirements (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                request_id VARCHAR(36) NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
                description TEXT NOT NULL,
                classification VARCHAR(20) NOT NULL,
                review_status VARCHAR(30) NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            );
            CREATE TABLE evidence (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                requirement_id VARCHAR(36) NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
                source_quote TEXT NOT NULL,
                source_reference VARCHAR(255),
                evidence_type VARCHAR(30) NOT NULL,
                created_at DATETIME NOT NULL
            );
            CREATE TABLE issues (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                request_id VARCHAR(36) NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
                issue_type VARCHAR(20) NOT NULL,
                description TEXT NOT NULL,
                severity VARCHAR(20) NOT NULL,
                status VARCHAR(20) NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            );
            CREATE TABLE questions (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                request_id VARCHAR(36) NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
                requirement_id VARCHAR(36) REFERENCES requirements(id) ON DELETE SET NULL,
                issue_id VARCHAR(36) REFERENCES issues(id) ON DELETE SET NULL,
                question_text TEXT NOT NULL,
                priority VARCHAR(20) NOT NULL,
                status VARCHAR(20) NOT NULL,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            );
            CREATE TABLE briefs (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
                content JSON NOT NULL,
                version INTEGER NOT NULL CHECK (version >= 1),
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL,
                UNIQUE (project_id, version)
            );
            CREATE TABLE revisions (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                brief_id VARCHAR(36) NOT NULL REFERENCES briefs(id) ON DELETE CASCADE,
                content_snapshot JSON NOT NULL,
                change_description TEXT,
                created_at DATETIME NOT NULL
            );
            """
        )
        conn.execute(
            "INSERT INTO projects VALUES (?, ?, ?, ?, ?)",
            (ids["project_id"], "Legacy Stage 3 Project", "Pre-upgrade project", ts, ts),
        )
        conn.execute(
            "INSERT INTO requests VALUES (?, ?, ?, ?, ?)",
            (ids["request_id"], ids["project_id"], req_text, 1, ts),
        )
        conn.execute(
            "INSERT INTO requirements VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                ids["requirement_id"],
                ids["request_id"],
                "Online booking",
                "Confirmed",
                "ai_suggested",
                ts,
                ts,
            ),
        )
        conn.execute(
            "INSERT INTO evidence VALUES (?, ?, ?, ?, ?, ?)",
            (
                ids["evidence_id"],
                ids["requirement_id"],
                "Patients must book appointments online.",
                "chars 0-39",
                "direct_quote",
                ts,
            ),
        )
        conn.execute(
            "INSERT INTO issues VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                ids["issue_id"],
                ids["project_id"],
                ids["request_id"],
                "ambiguity",
                "Payment flow unclear",
                "high",
                "open",
                ts,
                ts,
            ),
        )
        conn.execute(
            "INSERT INTO questions VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                ids["question_id"],
                ids["request_id"],
                ids["requirement_id"],
                ids["issue_id"],
                "Which gateway?",
                "high",
                "open",
                ts,
                ts,
            ),
        )
        conn.commit()
    finally:
        conn.close()
    return ids


def test_stage3_database_upgrades_safely_and_is_idempotent(tmp_path: Path) -> None:
    """Existing Stage 3 SQLite DB upgrades cleanly to Stage 4 without losing data."""
    db_path = tmp_path / "stage3_legacy.db"
    ids = _create_stage3_sqlite_db(db_path)

    # Confirm pre-upgrade Stage 3 state lacks analysis_runs and analysis_id columns
    raw_conn = sqlite3.connect(db_path)
    pre_tables = {row[0] for row in raw_conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert "analysis_runs" not in pre_tables
    for tbl in ("requirements", "issues", "questions"):
        cols = {row[1] for row in raw_conn.execute(f"PRAGMA table_info({tbl})")}
        assert "analysis_id" not in cols
    raw_conn.close()

    # Run upgrade via init_db() twice to verify idempotency
    engine = build_engine(f"sqlite:///{db_path}")
    try:
        init_db(engine)
        init_db(engine)

        inspector = inspect(engine)
        tables = set(inspector.get_table_names())
        assert "analysis_runs" in tables
        assert "schema_migrations" in tables

        # Verify columns, FK metadata, and indexes exist on upgraded tables
        for tbl in ("requirements", "issues", "questions"):
            col_names = {col["name"] for col in inspector.get_columns(tbl)}
            assert "analysis_id" in col_names
            fks = inspector.get_foreign_keys(tbl)
            assert any(
                fk["referred_table"] == "analysis_runs" and fk["constrained_columns"] == ["analysis_id"]
                for fk in fks
            ), f"Expected FK to analysis_runs on {tbl}"
            idx_names = {idx["name"] for idx in inspector.get_indexes(tbl)}
            assert f"ix_{tbl}_analysis_id" in idx_names

        # Verify migration versions recorded exactly once each
        with engine.connect() as conn:
            versions = conn.execute(text("SELECT version FROM schema_migrations ORDER BY version")).fetchall()
            assert [row[0] for row in versions] == [1, 2, 3]
        assert "review_logs" in tables
        assert {"users", "user_sessions", "password_reset_tokens"}.issubset(tables)

        # Verify all existing Stage 3 records and relationships remain intact
        session_local = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
        with session_local() as db:
            project = db.get(Project, ids["project_id"])
            assert project is not None and project.name == "Legacy Stage 3 Project"
            assert len(project.requests) == 1
            legacy_req = db.get(Requirement, ids["requirement_id"])
            legacy_issue = db.get(Issue, ids["issue_id"])
            legacy_q = db.get(Question, ids["question_id"])
            assert legacy_req is not None and legacy_req.analysis_id is None
            assert legacy_issue is not None and legacy_issue.analysis_id is None
            assert legacy_q is not None and legacy_q.analysis_id is None
            assert legacy_q.requirement_id == ids["requirement_id"]
            assert legacy_q.issue_id == ids["issue_id"]

        # Verify upgraded database enforces auth and allows an assigned owner to analyze
        provider = MockAIProvider(
            payload={
                "requirements": [
                    {
                        "description": "Online appointment booking",
                        "classification": "Confirmed",
                        "evidence": [{"source_quote": "Patients must book appointments online."}],
                    }
                ],
                "issues": [],
                "questions": [],
            }
        )
        app = create_app(db_engine=engine)

        def override_get_db():
            db = session_local()
            try:
                yield db
            finally:
                db.close()

        app.dependency_overrides[get_db] = override_get_db
        app.dependency_overrides[get_ai_provider_dependency] = lambda: provider

        with TestClient(app) as client:
            # Unauthenticated access is blocked
            assert client.post("/api/analyze", json={"request_id": ids["request_id"]}).status_code == 401

            signup = client.post(
                "/api/auth/signup",
                json={
                    "full_name": "Legacy Owner",
                    "email": "legacy-owner@example.com",
                    "password": "Password!123",
                    "accepted_terms": True,
                },
            )
            assert signup.status_code == 201
            owner_id = signup.json()["user"]["id"]
            client.headers["Authorization"] = f"Bearer {signup.json()['access_token']}"

            # Unowned legacy project cannot be accessed until ownership is assigned
            assert client.get(f"/api/requests/{ids['request_id']}").status_code == 403

            with session_local() as db:
                legacy_proj = db.get(Project, ids["project_id"])
                assert legacy_proj is not None
                legacy_proj.owner_id = owner_id
                db.commit()

            analyze_res = client.post("/api/analyze", json={"request_id": ids["request_id"]})
            assert analyze_res.status_code == 201
            analysis_id = analyze_res.json()["analysis_id"]

            fetch_res = client.get(f"/api/analysis/{analysis_id}")
            assert fetch_res.status_code == 200
            assert len(fetch_res.json()["requirements"]) == 1

            # Legacy request remains untouched and retrievable by its owner
            req_res = client.get(f"/api/requests/{ids['request_id']}")
            assert req_res.status_code == 200
            assert req_res.json()["original_text"] == "Patients must book appointments online.\nPayment handling should be simple."
    finally:
        engine.dispose()
