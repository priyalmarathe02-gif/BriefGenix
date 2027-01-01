"""SQLAlchemy engine, session factory, and database initialization utilities."""

from collections.abc import Generator
import threading
from typing import Any

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.base import Base
from app.db.migrations import run_sqlite_migrations


def normalize_database_url(database_url: str) -> str:
    """Normalize postgres:// or postgresql:// URLs to use psycopg v3 when no driver is specified."""
    cleaned = database_url.strip()
    if cleaned.startswith("postgres://"):
        return "postgresql+psycopg://" + cleaned[len("postgres://"):]
    if cleaned.startswith("postgresql://"):
        return "postgresql+psycopg://" + cleaned[len("postgresql://"):]
    return cleaned


def _configure_sqlite_pragmas(dbapi_connection: Any, _connection_record: Any) -> None:
    """Enable foreign-key enforcement and sensible defaults on SQLite connections."""
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.execute("PRAGMA busy_timeout=5000")
    cursor.close()


def build_engine(database_url: str) -> Engine:
    """Create a SQLAlchemy engine configured for SQLite or PostgreSQL."""
    normalized_url = normalize_database_url(database_url)
    is_sqlite = normalized_url.startswith("sqlite")
    connect_args: dict[str, Any] = {"check_same_thread": False} if is_sqlite else {}
    engine_kwargs: dict[str, Any] = {
        "connect_args": connect_args,
        "future": True,
    }
    if not is_sqlite:
        engine_kwargs["pool_pre_ping"] = True
        engine_kwargs["pool_recycle"] = 300
    engine = create_engine(normalized_url, **engine_kwargs)
    if is_sqlite:
        event.listen(engine, "connect", _configure_sqlite_pragmas)
    return engine


settings = get_settings()
engine = build_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
_default_db_initialized = False
_default_db_lock = threading.Lock()


def init_db(target_engine: Engine | None = None) -> None:
    """Create missing ORM tables and apply pending versioned SQLite migrations."""
    # Import models to guarantee metadata registration before create_all.
    global _default_db_initialized
    import app.models  # noqa: F401

    active_engine = target_engine or engine
    Base.metadata.create_all(bind=active_engine)
    run_sqlite_migrations(active_engine)
    if active_engine is engine:
        _default_db_initialized = True


def _ensure_default_db_initialized() -> None:
    global _default_db_initialized
    if _default_db_initialized:
        return
    with _default_db_lock:
        if not _default_db_initialized:
            init_db(target_engine=engine)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a database session and closing it safely."""
    _ensure_default_db_initialized()
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
