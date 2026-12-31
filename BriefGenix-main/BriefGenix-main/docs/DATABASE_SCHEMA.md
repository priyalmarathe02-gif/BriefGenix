# BriefGenix — Database Schema

SQLite database managed with **SQLAlchemy 2.x** ORM models (`backend/app/models/entities.py`).

## Connection & Integrity Settings

- **Primary Keys:** UUID4 strings stored as `VARCHAR(36)`.
- **Timestamps:** UTC timezone-aware timestamps (`DateTime(timezone=True)`).
- **SQLite Pragmas** (applied on every connection in `backend/app/db/session.py`):
  - `PRAGMA foreign_keys=ON` (enforces foreign-key constraints and `ON DELETE` cascades).
  - `PRAGMA busy_timeout=5000` (reduces transient lock contention).
- **Thread safety:** `connect_args={"check_same_thread": False}` for FastAPI compatibility.
- **Enums:** Stored as constrained string columns (`native_enum=False`, `validate_strings=True`).

---

## Entity-Relationship Overview

```mermaid
erDiagram
    projects ||--o{ requests : "has"
    projects ||--o{ issues : "tracks"
    projects ||--o{ briefs : "generates"
    requests ||--o{ analysis_runs : "analyzed_by"
    requests ||--o{ requirements : "extracts"
    requests ||--o{ issues : "surfaces"
    requests ||--o{ questions : "raises"
    analysis_runs ||--o{ requirements : "groups (nullable)"
    analysis_runs ||--o{ issues : "groups (nullable)"
    analysis_runs ||--o{ questions : "groups (nullable)"
    requirements ||--o{ evidence : "supported_by"
    requirements ||--o{ questions : "clarified_by (optional)"
    issues ||--o{ questions : "clarified_by (optional)"
    briefs ||--o{ revisions : "snapshots"
```

---

## Tables

### 1. `projects`
Top-level container for a client engagement.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `name` | `VARCHAR(200)` | NOT NULL, INDEX | Project name |
| `description` | `TEXT` | NULL | Optional project description |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

### 2. `requests`
Immutable original client request text submitted for analysis.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `project_id` | `VARCHAR(36)` | FK → `projects.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Owning project |
| `original_text` | `TEXT` | NOT NULL | Preserved verbatim; never overwritten by AI/human edits |
| `version` | `INTEGER` | NOT NULL, CHECK `version >= 1` | Request version per project |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |

- **Unique constraint:** `uq_requests_project_version` (`project_id`, `version`)
- **Index:** `ix_requests_project_created_at` (`project_id`, `created_at`)

### 3. `requirements`
Individual extracted requirements tied to a client request.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `request_id` | `VARCHAR(36)` | FK → `requests.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Source request |
| `description` | `TEXT` | NOT NULL | Requirement description |
| `classification` | `VARCHAR(20)` | NOT NULL, INDEX | `Confirmed` \| `Unclear` \| `Missing` |
| `review_status` | `VARCHAR(30)` | NOT NULL, INDEX | `ai_suggested` \| `needs_clarification` \| `developer_approved` \| `developer_rejected` \| `client_confirmed` \| `resolved` |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

- **Index:** `ix_requirements_request_classification` (`request_id`, `classification`)

### 4. `evidence`
Traceable source quotations supporting requirement classifications.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `requirement_id` | `VARCHAR(36)` | FK → `requirements.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Linked requirement |
| `source_quote` | `TEXT` | NOT NULL | Exact quotation from the original request |
| `source_reference` | `VARCHAR(255)` | NULL | Optional text location / line / offset reference |
| `evidence_type` | `VARCHAR(30)` | NOT NULL | `direct_quote` \| `partial_quote` \| `client_clarification` |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |

### 5. `issues`
Ambiguities, conflicts, or unresolved assumptions detected during analysis.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `project_id` | `VARCHAR(36)` | FK → `projects.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Owning project |
| `request_id` | `VARCHAR(36)` | FK → `requests.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Source request |
| `issue_type` | `VARCHAR(20)` | NOT NULL, INDEX | `ambiguity` \| `conflict` \| `assumption` |
| `description` | `TEXT` | NOT NULL | Issue description |
| `severity` | `VARCHAR(20)` | NOT NULL | `low` \| `medium` \| `high` \| `critical` |
| `status` | `VARCHAR(20)` | NOT NULL, INDEX | `open` \| `in_review` \| `resolved` \| `dismissed` |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

- **Index:** `ix_issues_project_status` (`project_id`, `status`)

### 6. `questions`
Clarification questions raised from a request and optionally linked to a requirement and/or issue.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `request_id` | `VARCHAR(36)` | FK → `requests.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Source request |
| `requirement_id` | `VARCHAR(36)` | FK → `requirements.id` (`ON DELETE SET NULL`), NULL, INDEX | Optional linked requirement |
| `issue_id` | `VARCHAR(36)` | FK → `issues.id` (`ON DELETE SET NULL`), NULL, INDEX | Optional linked issue |
| `question_text` | `TEXT` | NOT NULL | Question text |
| `priority` | `VARCHAR(20)` | NOT NULL | `low` \| `medium` \| `high` \| `critical` |
| `status` | `VARCHAR(20)` | NOT NULL, INDEX | `open` \| `asked` \| `answered` \| `dismissed` |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

- **Index:** `ix_questions_request_status` (`request_id`, `status`)

### 7. `briefs`
Structured project brief JSON generated from reviewed analysis.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `project_id` | `VARCHAR(36)` | FK → `projects.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Owning project |
| `content` | `JSON` | NOT NULL | Structured brief content |
| `version` | `INTEGER` | NOT NULL, CHECK `version >= 1` | Brief version per project |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

- **Unique constraint:** `uq_briefs_project_version` (`project_id`, `version`)
- **Index:** `ix_briefs_project_created_at` (`project_id`, `created_at`)

### 8. `revisions`
Snapshot history of briefs (prepared for future revision features).

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string |
| `brief_id` | `VARCHAR(36)` | FK → `briefs.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Linked brief |
| `content_snapshot` | `JSON` | NOT NULL | Snapshot of brief JSON content |
| `change_description` | `TEXT` | NULL | Optional description of the change |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |

- **Index:** `ix_revisions_brief_created_at` (`brief_id`, `created_at`)

---

### 9. `analysis_runs` *(Added in Stage 4)*
Tracks individual analysis executions against a saved client request so multiple runs never overwrite or mix earlier results.

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `VARCHAR(36)` | PK | UUID4 string (`analysis_id`) |
| `request_id` | `VARCHAR(36)` | FK → `requests.id` (`ON DELETE CASCADE`), NOT NULL, INDEX | Analyzed request |
| `provider` | `VARCHAR(64)` | NOT NULL | Provider adapter identifier (e.g. `gemini`, `mock_test_double`) |
| `status` | `VARCHAR(20)` | NOT NULL, INDEX | `pending` \| `completed` \| `failed` |
| `error_code` | `VARCHAR(64)` | NULL | Optional sanitized failure code |
| `created_at` | `DATETIME` | NOT NULL | UTC creation timestamp |
| `updated_at` | `DATETIME` | NOT NULL | UTC last-updated timestamp |

- **Index:** `ix_analysis_runs_request_created_at` (`request_id`, `created_at`)
- **Non-breaking links:** Nullable `analysis_id` (`FK → analysis_runs.id ON DELETE CASCADE`) added to `requirements`, `issues`, and `questions` so pre-Stage-4 rows remain valid.

---

## Cascade Rules Summary

- Deleting a **Project** cascades to its `requests`, `issues`, and `briefs` (and transitively to `requirements`, `evidence`, `questions`, and `revisions`).
- Deleting a **Request** cascades to its `requirements`, `issues`, and `questions`.
- Deleting a **Requirement** cascades to its `evidence` and sets `questions.requirement_id` to `NULL`.
- Deleting an **Issue** sets `questions.issue_id` to `NULL`.
- Deleting a **Brief** cascades to its `revisions`.

## Status Distinction Note

`requirements.review_status` explicitly separates `ai_suggested`, `developer_approved`, and `client_confirmed` so that developer review of an AI-generated suggestion is never confused with client confirmation.

---

## Schema Upgrades (SQLite Migrations)

Because SQLAlchemy's `Base.metadata.create_all()` creates missing tables but does **not** alter existing tables, `init_db()` runs lightweight, versioned, idempotent SQLite migrations from `backend/app/db/migrations.py`:

- Applied versions are tracked in `schema_migrations` (`version`, `name`, `applied_at`).
- **Migration `1` (`stage4_analysis_runs_and_analysis_id`):**
  - Leaves existing Stage 3 tables and rows intact (no table drops or recreation).
  - Adds nullable `analysis_id VARCHAR(36) REFERENCES analysis_runs(id) ON DELETE CASCADE` to `requirements`, `issues`, and `questions` if absent.
  - Creates `ix_<table>_analysis_id` indexes if absent.
- **Migration `2` (`stage5_review_logs`):**
  - Creates immutable `review_logs` table (`id`, `entity_type`, `entity_id`, `action`, `previous_value` JSON, `new_value` JSON, `actor_type`, `created_at`) and composite index `ix_review_logs_entity_created_at`.
  - Records every requirement, issue, and question review edit without overwriting historical entries.
  - For the no-login MVP, `actor_type` defaults to `"developer"` (or `"client_confirmation_recorded"` when `review_status` is explicitly set to `client_confirmed`).
- Re-running `init_db()` on an already-upgraded database is a safe no-op.
