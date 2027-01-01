"""Stage 1 database architecture tests using isolated temporary SQLite databases."""

from pathlib import Path

import pytest
from sqlalchemy import inspect, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker

from app.core.config import Settings
from app.db import build_engine, init_db
from app.db.session import normalize_database_url
from app.models import (
    Brief,
    ClientRequest,
    Evidence,
    EvidenceType,
    Issue,
    IssueStatus,
    IssueType,
    PriorityLevel,
    Project,
    Question,
    QuestionStatus,
    Requirement,
    RequirementClassification,
    ReviewStatus,
    Revision,
)


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    """Provide an isolated SQLite database file path per test."""
    return tmp_path / "test_briefgenix.db"


@pytest.fixture
def db_engine(db_path: Path):
    """Create and initialize a disposable SQLite engine for a test."""
    engine = build_engine(f"sqlite:///{db_path}")
    init_db(engine)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def session_factory(db_engine):
    """Return a sessionmaker bound to the isolated test engine."""
    return sessionmaker(bind=db_engine, autocommit=False, autoflush=False, expire_on_commit=False)


def test_all_eight_tables_created(db_engine) -> None:
    """Database initialization creates all eight required tables."""
    inspector = inspect(db_engine)
    table_names = set(inspector.get_table_names())
    expected_tables = {
        "projects",
        "requests",
        "requirements",
        "evidence",
        "issues",
        "questions",
        "briefs",
        "revisions",
    }
    assert expected_tables.issubset(table_names)


def test_sqlite_foreign_keys_pragma_enabled(db_engine) -> None:
    """Every SQLite connection enables PRAGMA foreign_keys=ON."""
    with db_engine.connect() as conn:
        result = conn.execute(text("PRAGMA foreign_keys")).scalar_one()
    assert result == 1


def test_full_entity_crud_and_relationships(session_factory) -> None:
    """Insert, read, update, and traverse relationships across all eight entities."""
    with session_factory() as session:
        project = Project(
            name="Clinic Booking MVP",
            description="Online appointment booking system",
        )
        session.add(project)
        session.flush()

        client_req = ClientRequest(
            project_id=project.id,
            original_text="Patients should be able to book appointments online.",
            version=1,
        )
        session.add(client_req)
        session.flush()

        req = Requirement(
            request_id=client_req.id,
            description="Online appointment booking for patients",
            classification=RequirementClassification.CONFIRMED,
            review_status=ReviewStatus.AI_SUGGESTED,
        )
        session.add(req)
        session.flush()

        ev = Evidence(
            requirement_id=req.id,
            source_quote="Patients should be able to book appointments online.",
            source_reference="chars 0-52",
            evidence_type=EvidenceType.DIRECT_QUOTE,
        )
        issue = Issue(
            project_id=project.id,
            request_id=client_req.id,
            issue_type=IssueType.AMBIGUITY,
            description="Payment requirements are not specified.",
            severity=PriorityLevel.HIGH,
            status=IssueStatus.OPEN,
        )
        session.add_all([ev, issue])
        session.flush()

        question = Question(
            request_id=client_req.id,
            requirement_id=req.id,
            issue_id=issue.id,
            question_text="Should patients pay online when booking?",
            priority=PriorityLevel.HIGH,
            status=QuestionStatus.OPEN,
        )
        brief = Brief(
            project_id=project.id,
            content={"overview": "Clinic booking platform", "to_be_confirmed": ["Payments"]},
            version=1,
        )
        session.add_all([question, brief])
        session.flush()

        revision = Revision(
            brief_id=brief.id,
            content_snapshot=brief.content,
            change_description="Initial generated brief snapshot",
        )
        session.add(revision)
        session.commit()

        # Read and verify relationships
        loaded = session.get(Project, project.id)
        assert loaded is not None
        assert len(loaded.requests) == 1
        assert loaded.requests[0].original_text == "Patients should be able to book appointments online."
        assert len(loaded.requests[0].requirements) == 1
        assert len(loaded.requests[0].requirements[0].evidence_items) == 1
        assert len(loaded.issues) == 1
        assert len(loaded.requests[0].questions) == 1
        assert len(loaded.briefs) == 1
        assert len(loaded.briefs[0].revisions) == 1

        # Update and verify UTC timestamps & persisted changes
        req.review_status = ReviewStatus.DEVELOPER_APPROVED
        issue.status = IssueStatus.RESOLVED
        question.status = QuestionStatus.ANSWERED
        brief.content = {**brief.content, "overview": "Updated clinic booking platform"}
        session.commit()

    with session_factory() as session:
        refreshed_req = session.get(Requirement, req.id)
        refreshed_issue = session.get(Issue, issue.id)
        refreshed_question = session.get(Question, question.id)
        refreshed_brief = session.get(Brief, brief.id)

        assert refreshed_req is not None and refreshed_req.review_status == ReviewStatus.DEVELOPER_APPROVED
        assert refreshed_issue is not None and refreshed_issue.status == IssueStatus.RESOLVED
        assert refreshed_question is not None and refreshed_question.status == QuestionStatus.ANSWERED
        assert refreshed_brief is not None and refreshed_brief.content["overview"] == "Updated clinic booking platform"


def test_foreign_key_constraint_rejects_orphan_request(session_factory) -> None:
    """Inserting a request with a nonexistent project_id fails with IntegrityError."""
    with session_factory() as session:
        orphan = ClientRequest(
            project_id="00000000-0000-0000-0000-000000000000",
            original_text="Orphan request",
            version=1,
        )
        session.add(orphan)
        with pytest.raises(IntegrityError):
            session.commit()


def test_unique_constraints_prevent_duplicate_versions(session_factory) -> None:
    """Duplicate request or brief version numbers for the same project are rejected."""
    with session_factory() as session:
        project = Project(name="Versioned Project")
        session.add(project)
        session.flush()

        session.add(ClientRequest(project_id=project.id, original_text="v1", version=1))
        session.commit()

        session.add(ClientRequest(project_id=project.id, original_text="dup v1", version=1))
        with pytest.raises(IntegrityError):
            session.commit()
        session.rollback()

        session.add(Brief(project_id=project.id, content={"a": 1}, version=1))
        session.commit()

        session.add(Brief(project_id=project.id, content={"a": 2}, version=1))
        with pytest.raises(IntegrityError):
            session.commit()


def test_delete_project_cascades_to_children(session_factory) -> None:
    """Deleting a project cascades cleanly to all child records."""
    with session_factory() as session:
        project = Project(name="Cascade Project")
        session.add(project)
        session.flush()

        req_row = ClientRequest(project_id=project.id, original_text="Build a portal.", version=1)
        session.add(req_row)
        session.flush()

        requirement = Requirement(
            request_id=req_row.id,
            description="Build a portal",
            classification=RequirementClassification.UNCLEAR,
        )
        issue = Issue(
            project_id=project.id,
            request_id=req_row.id,
            issue_type=IssueType.ASSUMPTION,
            description="Web-only assumed",
        )
        brief = Brief(project_id=project.id, content={"overview": "Portal"}, version=1)
        session.add_all([requirement, issue, brief])
        session.flush()

        evidence = Evidence(requirement_id=requirement.id, source_quote="Build a portal.")
        question = Question(
            request_id=req_row.id,
            requirement_id=requirement.id,
            issue_id=issue.id,
            question_text="Should it support mobile?",
        )
        revision = Revision(brief_id=brief.id, content_snapshot=brief.content)
        session.add_all([evidence, question, revision])
        session.commit()

        session.delete(project)
        session.commit()

    with session_factory() as session:
        for model in (Project, ClientRequest, Requirement, Evidence, Issue, Question, Brief, Revision):
            rows = session.scalars(select(model)).all()
            assert rows == [], f"Expected {model.__tablename__} to be empty after cascade delete"


def test_delete_requirement_sets_question_link_null(session_factory) -> None:
    """Deleting a requirement cascades to evidence and nulls questions.requirement_id."""
    with session_factory() as session:
        project = Project(name="SetNull Project")
        session.add(project)
        session.flush()

        client_req = ClientRequest(project_id=project.id, original_text="Need auth.", version=1)
        session.add(client_req)
        session.flush()

        requirement = Requirement(
            request_id=client_req.id,
            description="Authentication",
            classification=RequirementClassification.UNCLEAR,
        )
        session.add(requirement)
        session.flush()

        evidence = Evidence(requirement_id=requirement.id, source_quote="Need auth.")
        question = Question(
            request_id=client_req.id,
            requirement_id=requirement.id,
            question_text="What auth method is required?",
        )
        session.add_all([evidence, question])
        session.commit()

        requirement_id = requirement.id
        question_id = question.id

    with session_factory() as session:
        target = session.get(Requirement, requirement_id)
        assert target is not None
        session.delete(target)
        session.commit()

    with session_factory() as session:
        remaining_ev = session.scalars(select(Evidence)).all()
        remaining_q = session.get(Question, question_id)
        assert remaining_ev == []
        assert remaining_q is not None
        assert remaining_q.requirement_id is None


def test_persistence_across_engine_restart(db_path: Path) -> None:
    """Data written before disposing the engine persists in a brand-new engine."""
    engine_1 = build_engine(f"sqlite:///{db_path}")
    init_db(engine_1)
    factory_1 = sessionmaker(bind=engine_1, autocommit=False, autoflush=False)
    with factory_1() as session:
        project = Project(name="Persistent Project", description="Survives restart")
        session.add(project)
        session.flush()
        session.add(
            ClientRequest(
                project_id=project.id,
                original_text="Exact original text preserved verbatim.\nLine 2.",
                version=1,
            )
        )
        session.commit()
        project_id = project.id
    engine_1.dispose()

    engine_2 = build_engine(f"sqlite:///{db_path}")
    factory_2 = sessionmaker(bind=engine_2, autocommit=False, autoflush=False)
    try:
        with factory_2() as session:
            loaded = session.get(Project, project_id)
            assert loaded is not None
            assert loaded.name == "Persistent Project"
            assert loaded.description == "Survives restart"
            assert len(loaded.requests) == 1
            assert loaded.requests[0].original_text == "Exact original text preserved verbatim.\nLine 2."
    finally:
        engine_2.dispose()


def test_normalize_database_url_and_vercel_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    """Postgres URLs normalize to psycopg v3 and Vercel env defaults apply cleanly."""
    assert (
        normalize_database_url("postgres://user:pass@host/db?sslmode=require")
        == "postgresql+psycopg://user:pass@host/db?sslmode=require"
    )
    assert (
        normalize_database_url("postgresql://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert (
        normalize_database_url("postgresql+psycopg://user:pass@host/db")
        == "postgresql+psycopg://user:pass@host/db"
    )
    assert normalize_database_url("sqlite:///./briefgenix.db") == "sqlite:///./briefgenix.db"

    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("VERCEL_URL", "briefgenix-demo.vercel.app")
    for key in (
        "DATABASE_URL",
        "APP_ENV",
        "DEBUG",
        "AUTH_COOKIE_SECURE",
        "FRONTEND_BASE_URL",
    ):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setenv("POSTGRES_URL", "postgres://neon:secret@ep-demo.aws.neon.tech/neondb")

    vercel_settings = Settings(_env_file=None)
    assert vercel_settings.database_url == "postgres://neon:secret@ep-demo.aws.neon.tech/neondb"
    assert vercel_settings.auth_cookie_secure is True
    assert vercel_settings.app_env == "production"
    assert vercel_settings.debug is False
    assert "https://briefgenix-demo.vercel.app" in vercel_settings.cors_origins_list
    assert vercel_settings.frontend_base_url == "https://briefgenix-demo.vercel.app"
