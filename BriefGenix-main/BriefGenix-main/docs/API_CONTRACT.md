# BriefGenix — API Contract

**Base URL (local development):** `http://localhost:8000`
**API Prefix:** `/api`
**Interactive OpenAPI / Swagger UI:** `http://localhost:8000/docs`

This document is the shared backend/frontend contract between **Shreyal (Backend)** and **Priyal (Frontend & AI Integration)**.

---

## Global Conventions

- **Content-Type:** `application/json` (except PDF export, which returns `application/pdf`).
- **ID Format:** UUID4 string (lowercase canonical format, e.g. `"550e8400-e29b-41d4-a716-446655440000"`).
  - Invalid UUID path parameters return `422 Unprocessable Content`.
- **Timestamps:** ISO-8601 UTC strings (e.g. `"2026-12-29T10:30:00.123456Z"` or `+00:00`).
- **Original Client Request:** Stored verbatim in `requests.original_text` and never overwritten by AI or human edits.
- **No extra unknown fields:** Request payloads reject unknown fields (`extra="forbid"`).

### Enum Values

| Enum | Allowed Values |
|---|---|
| `RequirementClassification` | `"Confirmed"`, `"Unclear"`, `"Missing"` |
| `ReviewStatus` | `"ai_suggested"`, `"needs_clarification"`, `"developer_approved"`, `"developer_rejected"`, `"client_confirmed"`, `"resolved"` |
| `EvidenceType` | `"direct_quote"`, `"partial_quote"`, `"client_clarification"` |
| `IssueType` | `"ambiguity"`, `"conflict"`, `"assumption"` |
| `PriorityLevel` | `"low"`, `"medium"`, `"high"`, `"critical"` |
| `IssueStatus` | `"open"`, `"in_review"`, `"resolved"`, `"dismissed"` |
| `QuestionStatus` | `"open"`, `"asked"`, `"answered"`, `"dismissed"` |

> **Important status rule:** `developer_approved` means a developer reviewed an AI suggestion — it does **not** mean `client_confirmed`.

### Standard Error Response Format

All error responses (`400`, `404`, `405`, `409`, `422`, `500`) follow this envelope:

```json
{
  "error": {
    "code": "not_found",
    "message": "Project '550e8400-e29b-41d4-a716-446655440000' was not found.",
    "details": null
  }
}
```

For `422` validation errors, `details` contains a sanitized list of field issues:

```json
{
  "error": {
    "code": "validation_error",
    "message": "Request validation failed.",
    "details": [
      {
        "loc": ["body", "name"],
        "msg": "String should have at least 1 character",
        "type": "string_too_short"
      }
    ]
  }
}
```

Common error codes: `validation_error` (`422`), `not_found` (`404`), `method_not_allowed` (`405`), `conflict` (`409`), `database_error` (`500`), `internal_server_error` (`500`).

---

## Endpoint Status Overview

| Method | Endpoint | Status | Stage |
|---|---|---|---|
| `GET` | `/api/health` | Implemented | Stage 0 |
| `POST` | `/api/projects` | Implemented | Stage 2 |
| `GET` | `/api/projects` | Implemented | Stage 2 |
| `GET` | `/api/projects/{project_id}` | Implemented | Stage 2 |
| `DELETE` | `/api/projects/{project_id}` | Implemented | Stage 2 |
| `POST` | `/api/projects/{project_id}/requests` | Implemented | Stage 3 |
| `GET` | `/api/projects/{project_id}/requests` | Implemented | Stage 3 |
| `GET` | `/api/requests/{request_id}` | Implemented | Stage 3 |
| `POST` | `/api/analyze` | Implemented (provider adapter pending Priyal's Gemini module) | Stage 4 |
| `GET` | `/api/analysis/{analysis_id}` | Implemented | Stage 4 |
| `PATCH` | `/api/requirements/{requirement_id}` | Implemented | Stage 5 |
| `POST` | `/api/requirements/{requirement_id}/client-confirmation` | Implemented | Stage 5.1 |
| `PATCH` | `/api/issues/{issue_id}` | Implemented | Stage 5 |
| `PATCH` | `/api/questions/{question_id}` | Implemented | Stage 5 |
| `POST` | `/api/briefs/generate` | Implemented | Stage 6 |
| `GET` | `/api/briefs/{brief_id}` | Implemented | Stage 6 |
| `PATCH` | `/api/briefs/{brief_id}` | Implemented | Stage 6 |
| `GET` | `/api/briefs/{brief_id}/export` | Implemented | Stage 7 |

---

## Implemented Endpoints

### `GET /api/health`
Check backend service status.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "service": "BriefGenix API",
  "version": "0.1.0",
  "environment": "development"
}
```

---

### `POST /api/projects`
Create a new project.

**Request body:**
| Field | Type | Required | Rules |
|---|---|---|---|
| `name` | `string` | Yes | 1–200 chars, whitespace trimmed |
| `description` | `string \| null` | No | Max 2000 chars; empty string normalized to `null` |

```json
{
  "name": "Clinic Booking MVP",
  "description": "Online appointment booking for a dental clinic."
}
```

**Response `201 Created`:**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Clinic Booking MVP",
  "description": "Online appointment booking for a dental clinic.",
  "created_at": "2026-12-29T10:30:00.123456Z",
  "updated_at": "2026-12-29T10:30:00.123456Z"
}
```

**Errors:** `422` (missing/empty/invalid fields), `409` (conflict).

---

### `GET /api/projects`
List all projects (newest first).

**Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Clinic Booking MVP",
      "description": "Online appointment booking for a dental clinic.",
      "created_at": "2026-12-29T10:30:00.123456Z",
      "updated_at": "2026-12-29T10:30:00.123456Z"
    }
  ],
  "total": 1
}
```

---

### `GET /api/projects/{project_id}`
Retrieve a single project by UUID.

**Response `200 OK`:** Same schema as `POST /api/projects`.
**Errors:** `404` (project not found), `422` (invalid UUID).

---

### `DELETE /api/projects/{project_id}`
Delete a project and cascade-delete its requests, requirements, evidence, issues, questions, briefs, and revisions.

**Response `204 No Content`:** Empty body.
**Errors:** `404` (project not found), `422` (invalid UUID).

---

### `POST /api/projects/{project_id}/requests`
Submit an original client request under an existing project.

**Path parameter:** `project_id` (`UUID`, required).

**Request body:**
| Field | Type | Required | Rules |
|---|---|---|---|
| `original_text` | `string` | Yes | Non-empty, non-whitespace-only, max `MAX_REQUEST_CHARS` (default `50000` chars). Preserved **verbatim** (leading/trailing whitespace and line breaks are not stripped or normalized). |

```json
{
  "original_text": "We need an appointment-booking website.\nPatients should pick a doctor and time slot."
}
```

**Version behavior:**
- Versions are assigned sequentially per project starting at `1` (`max(version) + 1` for that `project_id`).
- Enforced by `UNIQUE (project_id, version)` and `CHECK (version >= 1)` in SQLite.

**Response `201 Created`:**
```json
{
  "id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab",
  "project_id": "550e8400-e29b-41d4-a716-446655440000",
  "original_text": "We need an appointment-booking website.\nPatients should pick a doctor and time slot.",
  "version": 1,
  "created_at": "2026-12-29T10:35:00.123456Z"
}
```

**Errors:** `404` (project not found), `409` (version conflict), `422` (`validation_error` for empty/whitespace-only/invalid UUID/unknown fields, or `request_too_large` when exceeding `MAX_REQUEST_CHARS`).

---

### `GET /api/projects/{project_id}/requests`
List all original client requests belonging exclusively to the specified project, ordered by `version` ascending.

**Path parameter:** `project_id` (`UUID`, required).

**Response `200 OK`:**
```json
{
  "items": [
    {
      "id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab",
      "project_id": "550e8400-e29b-41d4-a716-446655440000",
      "original_text": "We need an appointment-booking website.\nPatients should pick a doctor and time slot.",
      "version": 1,
      "created_at": "2026-12-29T10:35:00.123456Z"
    }
  ],
  "total": 1
}
```

Projects with no requests return `{"items": [], "total": 0}`.

**Errors:** `404` (project not found), `422` (invalid UUID).

---

### `GET /api/requests/{request_id}`
Retrieve a single saved original client request by its UUID.

**Path parameter:** `request_id` (`UUID`, required).

**Response `200 OK`:** Same schema as `POST /api/projects/{project_id}/requests`.
**Errors:** `404` (request not found), `422` (invalid UUID).

---

### `POST /api/analyze`
Run **synchronous**, evidence-verified analysis against an existing saved client request using the configured `AIProvider`.

> **AI Integration Status:** The provider interface (`backend/app/integrations/base.py`) and validation pipeline are implemented. Priyal's live Gemini adapter is **not yet connected**; calling `POST /api/analyze` without an active adapter returns `503 ai_provider_unavailable` instead of fabricating fake results.

**Request body:**
```json
{
  "request_id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab"
}
```

**Response `201 Created` (`AnalysisResponse`):**
```json
{
  "analysis_id": "2f9e1a3b-4c5d-4e6f-8a9b-0123456789ab",
  "request_id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab",
  "project_id": "550e8400-e29b-41d4-a716-446655440000",
  "request_version": 1,
  "provider": "gemini",
  "original_text": "Patients should be able to book appointments online.",
  "status": "completed",
  "requirements": [
    {
      "id": "req-uuid",
      "request_id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab",
      "description": "Online appointment booking for patients",
      "classification": "Confirmed",
      "review_status": "ai_suggested",
      "evidence": [
        {
          "id": "ev-uuid",
          "requirement_id": "req-uuid",
          "source_quote": "Patients should be able to book appointments online.",
          "source_reference": "chars 0-52",
          "evidence_type": "direct_quote",
          "created_at": "2026-12-29T10:31:00Z"
        }
      ],
      "created_at": "2026-12-29T10:31:00Z",
      "updated_at": "2026-12-29T10:31:00Z"
    }
  ],
  "issues": [],
  "questions": [],
  "created_at": "2026-12-29T10:31:00Z",
  "updated_at": "2026-12-29T10:31:00Z"
}
```

**Evidence-Integrity Rules (enforced before saving anything):**
1. Every `source_quote` must be an exact case-sensitive substring of `requests.original_text`.
2. `Confirmed` requirements must include at least one valid evidence quote.
3. `Missing` requirements must not include any evidence quotes.
4. All `requirement_ref_id` / `issue_ref_id` cross-references must resolve within the same payload.
5. No partial rows are committed if validation fails.

**Errors:** `404` (`not_found`), `422` (`validation_error`, `analysis_validation_error`, `evidence_integrity_error`), `502` (`ai_provider_invalid_response`), `503` (`ai_provider_unavailable`), `504` (`ai_provider_timeout`).

---

### `GET /api/analysis/{analysis_id}`
Retrieve a previously persisted analysis run by its `analysis_id` UUID. Returns `AnalysisResponse`.

**Errors:** `404` (`not_found`), `422` (invalid UUID).

---

### AI Provider Adapter Interface (for Priyal's Gemini Integration)
Implement `AIProvider` from `backend/app/integrations/base.py`:
- `provider_name -> str`
- `analyze(*, original_text: str, timeout_seconds: int) -> dict[str, Any]`

Return a dictionary matching `AIAnalysisPayload` (`requirements`, `issues`, `questions`). Plug the adapter into `build_ai_provider` in `backend/app/integrations/factory.py`.

---

## Implemented Endpoints (Stages 5–7)

### `PATCH /api/requirements/{requirement_id}` *(Implemented — Stage 5)*
Update `description`, `classification`, and/or `review_status`. Rejects empty bodies, unknown fields, and invalid status transitions.

> **Core rule:** `ai_suggested ≠ developer_approved ≠ client_confirmed`.
> - Developer approval (`developer_approved`) never sets `client_confirmed`.
> - **`PATCH /api/requirements/{requirement_id}` cannot set `client_confirmed`** (`422 client_confirmation_requires_explicit_endpoint`). Use the dedicated `POST /api/requirements/{requirement_id}/client-confirmation` endpoint below.
> - A `Missing` requirement (or any requirement with zero evidence rows) cannot be changed to `Confirmed` (`422 evidence_required_for_confirmation`).
> - Editing `description` never modifies `evidence` or `requests.original_text`; previous values are preserved in `review_logs`.

**Allowed `review_status` transitions:**
- `ai_suggested` → `needs_clarification`, `developer_approved`, `developer_rejected` (or `client_confirmed` via dedicated endpoint)
- `needs_clarification` → `developer_approved`, `developer_rejected` (or `client_confirmed` via dedicated endpoint)
- `developer_approved` → `needs_clarification`, `developer_rejected`, `resolved` (or `client_confirmed` via dedicated endpoint)
- `developer_rejected` → `ai_suggested`, `needs_clarification`, `developer_approved`
- `client_confirmed` → `resolved`, `needs_clarification`
- `resolved` → `needs_clarification`

**Example request body:**
```json
{
  "description": "Patients can book appointments online via web portal",
  "review_status": "developer_approved"
}
```
**Response `200 OK`:** `RequirementResponse`.
**Errors:** `404` (`not_found`), `422` (`validation_error`, `invalid_status_transition`, `evidence_required_for_confirmation`, `client_confirmation_requires_explicit_endpoint`).

### `POST /api/requirements/{requirement_id}/client-confirmation` *(Implemented — Stage 5.1)*
Explicitly record client confirmation as a separate audited event (`action="client_confirmation"`, `actor_type="client_confirmation_recorded"`).

> **No-login MVP limitation:** This endpoint records the declared `confirmation_source` and `confirmation_note` separately from developer approval; because the MVP has no authentication, it does **not** cryptographically verify client identity.

**Request body:**
```json
{
  "confirmation_source": "client email 2026-12-29",
  "confirmation_note": "Client confirmed online appointment booking scope."
}
```
**Response `200 OK`:** `RequirementResponse` (with `review_status: "client_confirmed"`).
**Errors:** `404` (`not_found`), `422` (`validation_error`, `invalid_status_transition`, `evidence_required_for_confirmation`).

### `PATCH /api/issues/{issue_id}` *(Implemented — Stage 5)*
Update `description`, `severity`, and/or `status`. Preserves original values in `review_logs`.

**Allowed `status` transitions:**
- `open` → `in_review`, `resolved`, `dismissed`
- `in_review` → `open`, `resolved`, `dismissed`
- `resolved` → `open`, `in_review`
- `dismissed` → `open`, `in_review`

**Response `200 OK`:** `IssueResponse`.
**Errors:** `404` (`not_found`), `422` (`validation_error`, `invalid_status_transition`).

### `PATCH /api/questions/{question_id}` *(Implemented — Stage 5)*
Update `question_text`, `priority`, and/or `status`. Preserves original values in `review_logs`.

**Allowed `status` transitions:**
- `open` → `asked`, `answered`, `dismissed`
- `asked` → `open`, `answered`, `dismissed`
- `answered` → `open`, `asked`
- `dismissed` → `open`

**Response `200 OK`:** `QuestionResponse`.
**Errors:** `404` (`not_found`), `422` (`validation_error`, `invalid_status_transition`).

### `POST /api/briefs/generate` *(Implemented — Stage 6)*
Generate a structured project brief from persisted project, client request, analysis, requirements, evidence, issues, and questions. Never invents missing facts (uses `"Not specified"` / `"To be confirmed"`).

**Request body:**
```json
{
  "project_id": "550e8400-e29b-41d4-a716-446655440000",
  "request_id": "8a1c3f4e-9b2d-4c11-a001-1234567890ab",
  "analysis_id": "2f9e1a3b-4c5d-4e6f-8a9b-0123456789ab"
}
```
(`request_id` and `analysis_id` are optional; if omitted, the latest completed analysis for the project's latest request is used.)

**Response `201 Created`:** `BriefResponse` with sequential `version` per project, initial `Revision` snapshot, and `content` containing:
- `overview`, `problem_statement`, `objective`
- `confirmed_requirements`, `functional_requirements` (with `review_status`, `is_client_confirmed`, and verbatim `evidence`)
- `functional_scope`, `non_functional_requirements`, `deliverables`, `constraints`, `dependencies`
- `unresolved_questions`, `open_questions`, `unresolved_issues`
- `assumptions_requiring_confirmation`, `to_be_confirmed`, `items_requiring_client_confirmation`
- `source_metadata` (`project_id`, `project_name`, `request_id`, `request_version`, `analysis_id`, `provider`, `origin`, `generated_at`)

**Errors:** `404` (`not_found`), `422` (`validation_error`, `invalid_reference`, `request_required`, `analysis_required`, `analysis_not_completed`).

### `GET /api/briefs/{brief_id}` *(Implemented — Stage 6)*
Retrieve a saved project brief (`BriefResponse`).
**Errors:** `404` (`not_found`), `422` (invalid UUID).

### `PATCH /api/briefs/{brief_id}` *(Implemented — Stage 6)*
Edit a saved project brief while preserving `source_metadata` references, setting `source_metadata.origin = "human_edited"`, and saving a new `Revision` snapshot. Never modifies the original request, analysis, or evidence.

**Request body:** `{ "content": <BriefContent>, "change_description": "<string|null>" }`.
**Response `200 OK`:** `BriefResponse`.
**Errors:** `404` (`not_found`), `422` (`validation_error`).

### `GET /api/briefs/{brief_id}/export` *(Implemented — Stage 7)*
Export the currently saved project brief (including human edits) as an in-memory PDF document. Never reruns AI analysis and never modifies the database or revision history.

**Response `200 OK`:**
- `Content-Type: application/pdf`
- `Content-Disposition: attachment; filename="briefgenix-<safe-project-name>-<short-id>.pdf"`
- Body: Valid PDF bytes with cover banner, sections 1–13, status distinctions (`AI Suggested`, `Developer Approved (Not Client Confirmed)`, `Client Confirmed`), verbatim evidence quotes, `"Not specified"` / `"To be confirmed"` markers, running headers, and page numbers.

**Errors:** `404` (`not_found`), `422` (`validation_error` for invalid UUID), `500` (`pdf_generation_error`).

---

## Resource Relationships

- One **Project** has many **ClientRequests** (`requests.project_id`).
- One **ClientRequest** (`analysis_id`) has many **Requirements**, **Issues**, and **Questions**.
- One **Requirement** has many **Evidence** quotes (never fabricated for `Missing` requirements).
- One **Question** belongs to a **ClientRequest** and may optionally link to a **Requirement** and/or **Issue**.
- One **Project** has many **Briefs**, each with optional **Revisions** snapshots.
