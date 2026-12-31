"""Lightweight, versioned, idempotent SQLite schema migrations."""

from datetime import datetime, timezone

from sqlalchemy import Connection, Engine, text


def _ensure_migrations_table(conn: Connection) -> None:
    conn.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS schema_migrations (
                version INTEGER PRIMARY KEY,
                name VARCHAR(128) NOT NULL,
                applied_at VARCHAR(64) NOT NULL
            )
            """
        )
    )


def _applied_versions(conn: Connection) -> set[int]:
    rows = conn.execute(text("SELECT version FROM schema_migrations")).fetchall()
    return {int(row[0]) for row in rows}


def _table_columns(conn: Connection, table_name: str) -> set[str]:
    rows = conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
    return {str(row[1]) for row in rows}


def _migration_001_stage4_analysis_links(conn: Connection) -> None:
    """Add nullable analysis_id FK column and index to Stage 3 tables if missing.

    SQLAlchemy's `create_all()` creates the new `analysis_runs` table automatically,
    but does not alter existing tables. This migration preserves all Stage 3 rows
    in place without dropping or recreating tables.
    """
    target_tables = ("requirements", "issues", "questions")
    for table_name in target_tables:
        columns = _table_columns(conn, table_name)
        if not columns:
            continue
        if "analysis_id" not in columns:
            conn.execute(
                text(
                    f"ALTER TABLE {table_name} "
                    "ADD COLUMN analysis_id VARCHAR(36) "
                    "REFERENCES analysis_runs(id) ON DELETE CASCADE"
                )
            )
        conn.execute(
            text(
                f"CREATE INDEX IF NOT EXISTS ix_{table_name}_analysis_id "
                f"ON {table_name} (analysis_id)"
            )
        )


def _migration_002_stage5_review_logs(conn: Connection) -> None:
    """Create immutable review_logs audit table for human review tracking."""
    conn.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS review_logs (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                entity_type VARCHAR(32) NOT NULL,
                entity_id VARCHAR(36) NOT NULL,
                action VARCHAR(64) NOT NULL,
                previous_value JSON NOT NULL,
                new_value JSON NOT NULL,
                actor_type VARCHAR(32) NOT NULL,
                created_at DATETIME NOT NULL
            )
            """
        )
    )
    conn.execute(
        text("CREATE INDEX IF NOT EXISTS ix_review_logs_entity_type ON review_logs (entity_type)")
    )
    conn.execute(
        text("CREATE INDEX IF NOT EXISTS ix_review_logs_entity_id ON review_logs (entity_id)")
    )
    conn.execute(
        text(
            "CREATE INDEX IF NOT EXISTS ix_review_logs_entity_created_at "
            "ON review_logs (entity_type, entity_id, created_at)"
        )
    )


def _migration_003_auth_and_project_ownership(conn: Connection) -> None:
    """Create auth tables and add nullable owner_id column on projects."""
    conn.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS users (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                full_name VARCHAR(120) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password_hash VARCHAR(255) NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT 1,
                created_at DATETIME NOT NULL,
                updated_at DATETIME NOT NULL
            )
            """
        )
    )
    conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users (email)"))

    conn.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS user_sessions (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash VARCHAR(64) NOT NULL UNIQUE,
                expires_at DATETIME NOT NULL,
                revoked_at DATETIME,
                created_at DATETIME NOT NULL
            )
            """
        )
    )
    conn.execute(
        text("CREATE INDEX IF NOT EXISTS ix_user_sessions_user_id ON user_sessions (user_id)")
    )
    conn.execute(
        text("CREATE UNIQUE INDEX IF NOT EXISTS ix_user_sessions_token_hash ON user_sessions (token_hash)")
    )
    conn.execute(
        text(
            "CREATE INDEX IF NOT EXISTS ix_user_sessions_user_expires "
            "ON user_sessions (user_id, expires_at)"
        )
    )

    conn.execute(
        text(
            """
            CREATE TABLE IF NOT EXISTS password_reset_tokens (
                id VARCHAR(36) NOT NULL PRIMARY KEY,
                user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                token_hash VARCHAR(64) NOT NULL UNIQUE,
                expires_at DATETIME NOT NULL,
                used_at DATETIME,
                created_at DATETIME NOT NULL
            )
            """
        )
    )
    conn.execute(
        text(
            "CREATE INDEX IF NOT EXISTS ix_password_reset_tokens_user_id "
            "ON password_reset_tokens (user_id)"
        )
    )
    conn.execute(
        text(
            "CREATE UNIQUE INDEX IF NOT EXISTS ix_password_reset_tokens_token_hash "
            "ON password_reset_tokens (token_hash)"
        )
    )

    project_columns = _table_columns(conn, "projects")
    if project_columns and "owner_id" not in project_columns:
        conn.execute(
            text(
                "ALTER TABLE projects "
                "ADD COLUMN owner_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE"
            )
        )
    if project_columns:
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_projects_owner_id ON projects (owner_id)"))


MIGRATIONS = [
    (1, "stage4_analysis_runs_and_analysis_id", _migration_001_stage4_analysis_links),
    (2, "stage5_review_logs", _migration_002_stage5_review_logs),
    (3, "auth_users_sessions_reset_tokens_and_project_owner", _migration_003_auth_and_project_ownership),
]


def run_sqlite_migrations(target_engine: Engine) -> list[int]:
    """Apply pending versioned SQLite migrations idempotently and return applied versions."""
    if not str(target_engine.url).startswith("sqlite"):
        return []

    newly_applied: list[int] = []
    with target_engine.begin() as conn:
        _ensure_migrations_table(conn)
        applied = _applied_versions(conn)
        for version, name, migration_fn in MIGRATIONS:
            if version in applied:
                continue
            migration_fn(conn)
            conn.execute(
                text(
                    "INSERT INTO schema_migrations (version, name, applied_at) "
                    "VALUES (:version, :name, :applied_at)"
                ),
                {
                    "version": version,
                    "name": name,
                    "applied_at": datetime.now(timezone.utc).isoformat(),
                },
            )
            newly_applied.append(version)
    return newly_applied
