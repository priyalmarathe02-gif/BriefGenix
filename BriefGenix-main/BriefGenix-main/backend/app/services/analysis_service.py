"""Service-layer orchestration for AI-backed request analysis and evidence validation."""

from datetime import datetime, timezone

from fastapi import status
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import AppError, NotFoundError
from app.integrations.base import AIProvider, AIProviderError
from app.models.entities import (
    AnalysisRun,
    ClientRequest,
    Evidence,
    Issue,
    Question,
    Requirement,
)
from app.models.enums import (
    AnalysisStatus,
    RequirementClassification,
    ReviewStatus,
)
from app.schemas.analysis import (
    AIAnalysisPayload,
    AnalysisResponse,
    EvidenceResponse,
    IssueResponse,
    QuestionResponse,
    RequirementResponse,
)


def _validate_evidence_and_references(
    payload: AIAnalysisPayload,
    *,
    original_text: str,
) -> tuple[dict[str, int], dict[str, int]]:
    """Validate evidence integrity, classifications, and internal cross-references.

    Returns `(req_ref_to_index, issue_ref_to_index)` maps for persistence.
    Raises `AppError(status_code=422, code="analysis_validation_error")` on violations.
    """
    req_ref_map: dict[str, int] = {}
    issue_ref_map: dict[str, int] = {}

    for idx, req_item in enumerate(payload.requirements):
        if not req_item.description.strip():
            raise AppError(
                f"Requirement at index {idx} has an empty description.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )

        if req_item.ref_id is not None:
            if req_item.ref_id in req_ref_map:
                raise AppError(
                    f"Duplicate requirement ref_id '{req_item.ref_id}' in AI analysis output.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="analysis_validation_error",
                )
            req_ref_map[req_item.ref_id] = idx

        # Classification vs. evidence consistency rules
        if req_item.classification == RequirementClassification.CONFIRMED and not req_item.evidence:
            raise AppError(
                f"Confirmed requirement at index {idx} must include at least one exact evidence quote.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )

        if req_item.classification == RequirementClassification.MISSING and req_item.evidence:
            raise AppError(
                f"Missing requirement at index {idx} must not contain fabricated evidence.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )

        # Exact verbatim substring verification for every evidence quote
        for ev_idx, ev_item in enumerate(req_item.evidence):
            if not ev_item.source_quote.strip():
                raise AppError(
                    f"Evidence quote at requirement {idx}, item {ev_idx} is blank.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="analysis_validation_error",
                )
            if ev_item.source_quote not in original_text:
                raise AppError(
                    f"Evidence quote at requirement {idx}, item {ev_idx} does not match an exact substring of the original client request.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="evidence_integrity_error",
                )

    for idx, issue_item in enumerate(payload.issues):
        if not issue_item.description.strip():
            raise AppError(
                f"Issue at index {idx} has an empty description.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )
        if issue_item.ref_id is not None:
            if issue_item.ref_id in issue_ref_map:
                raise AppError(
                    f"Duplicate issue ref_id '{issue_item.ref_id}' in AI analysis output.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="analysis_validation_error",
                )
            issue_ref_map[issue_item.ref_id] = idx
        if issue_item.requirement_ref_id is not None and issue_item.requirement_ref_id not in req_ref_map:
            raise AppError(
                f"Issue at index {idx} references unknown requirement ref_id '{issue_item.requirement_ref_id}'.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )

    for idx, q_item in enumerate(payload.questions):
        if not q_item.question_text.strip():
            raise AppError(
                f"Question at index {idx} has empty text.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )
        if q_item.requirement_ref_id is not None and q_item.requirement_ref_id not in req_ref_map:
            raise AppError(
                f"Question at index {idx} references unknown requirement ref_id '{q_item.requirement_ref_id}'.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )
        if q_item.issue_ref_id is not None and q_item.issue_ref_id not in issue_ref_map:
            raise AppError(
                f"Question at index {idx} references unknown issue ref_id '{q_item.issue_ref_id}'.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_validation_error",
            )

    return req_ref_map, issue_ref_map


def _as_utc(dt: datetime) -> datetime:
    """Attach UTC timezone when SQLite returns naive datetime values."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _serialize_analysis(run: AnalysisRun) -> AnalysisResponse:
    """Build an `AnalysisResponse` from a fully loaded `AnalysisRun`."""
    client_req = run.request
    requirement_responses = [
        RequirementResponse(
            id=req.id,
            request_id=req.request_id,
            description=req.description,
            classification=req.classification,
            review_status=req.review_status,
            evidence=[
                EvidenceResponse(
                    id=ev.id,
                    requirement_id=ev.requirement_id,
                    source_quote=ev.source_quote,
                    source_reference=ev.source_reference,
                    evidence_type=ev.evidence_type,
                    created_at=_as_utc(ev.created_at),
                )
                for ev in req.evidence_items
            ],
            created_at=_as_utc(req.created_at),
            updated_at=_as_utc(req.updated_at),
        )
        for req in run.requirements
    ]
    return AnalysisResponse(
        analysis_id=run.id,
        request_id=run.request_id,
        project_id=client_req.project_id,
        request_version=client_req.version,
        provider=run.provider,
        original_text=client_req.original_text,
        status=run.status.value,  # type: ignore[arg-type]
        requirements=requirement_responses,
        issues=[
            IssueResponse(
                id=issue.id,
                project_id=issue.project_id,
                request_id=issue.request_id,
                issue_type=issue.issue_type,
                description=issue.description,
                severity=issue.severity,
                status=issue.status,
                created_at=_as_utc(issue.created_at),
                updated_at=_as_utc(issue.updated_at),
            )
            for issue in run.issues
        ],
        questions=[
            QuestionResponse(
                id=q.id,
                request_id=q.request_id,
                requirement_id=q.requirement_id,
                issue_id=q.issue_id,
                question_text=q.question_text,
                priority=q.priority,
                status=q.status,
                created_at=_as_utc(q.created_at),
                updated_at=_as_utc(q.updated_at),
            )
            for q in run.questions
        ],
        created_at=_as_utc(run.created_at),
        updated_at=_as_utc(run.updated_at),
    )


def run_request_analysis(
    db: Session,
    *,
    request_id: str,
    provider: AIProvider,
    timeout_seconds: int,
) -> AnalysisResponse:
    """Execute synchronous, evidence-verified analysis for a saved client request."""
    client_request = db.get(ClientRequest, request_id)
    if client_request is None:
        raise NotFoundError(f"Request '{request_id}' was not found.")

    original_text = client_request.original_text
    if not original_text or not original_text.strip():
        raise AppError(
            "Saved client request text is empty and cannot be analyzed.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="validation_error",
        )

    try:
        raw_output = provider.analyze(
            original_text=original_text,
            timeout_seconds=timeout_seconds,
        )
    except AIProviderError as exc:
        raise AppError(
            exc.message,
            status_code=exc.status_code,
            code=exc.code,
        ) from exc

    if not isinstance(raw_output, dict):
        raise AppError(
            "AI analysis provider returned an invalid response structure.",
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="ai_provider_invalid_response",
        )

    try:
        validated = AIAnalysisPayload.model_validate(raw_output)
    except ValidationError as exc:
        sanitized = [
            {
                "loc": [str(part) for part in err.get("loc", ())],
                "msg": str(err.get("msg", "Invalid value")),
                "type": str(err.get("type", "validation_error")),
            }
            for err in exc.errors()
        ]
        raise AppError(
            "AI analysis provider output failed schema validation.",
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="ai_provider_invalid_response",
            details=sanitized,
        ) from exc

    req_ref_map, issue_ref_map = _validate_evidence_and_references(
        validated,
        original_text=original_text,
    )

    try:
        run = AnalysisRun(
            request_id=client_request.id,
            provider=provider.provider_name,
            status=AnalysisStatus.COMPLETED,
        )
        db.add(run)
        db.flush()

        persisted_requirements: list[Requirement] = []
        for req_item in validated.requirements:
            req_row = Requirement(
                request_id=client_request.id,
                analysis_id=run.id,
                description=req_item.description,
                classification=req_item.classification,
                review_status=ReviewStatus.AI_SUGGESTED,
            )
            db.add(req_row)
            db.flush()
            persisted_requirements.append(req_row)

            for ev_item in req_item.evidence:
                source_ref = ev_item.source_reference
                if source_ref is None:
                    start = original_text.find(ev_item.source_quote)
                    source_ref = f"chars {start}-{start + len(ev_item.source_quote)}"
                db.add(
                    Evidence(
                        requirement_id=req_row.id,
                        source_quote=ev_item.source_quote,
                        source_reference=source_ref,
                        evidence_type=ev_item.evidence_type,
                    )
                )

        persisted_issues: list[Issue] = []
        for issue_item in validated.issues:
            issue_row = Issue(
                project_id=client_request.project_id,
                request_id=client_request.id,
                analysis_id=run.id,
                issue_type=issue_item.issue_type,
                description=issue_item.description,
                severity=issue_item.severity,
            )
            db.add(issue_row)
            db.flush()
            persisted_issues.append(issue_row)

        for q_item in validated.questions:
            linked_req_id = (
                persisted_requirements[req_ref_map[q_item.requirement_ref_id]].id
                if q_item.requirement_ref_id is not None
                else None
            )
            linked_issue_id = (
                persisted_issues[issue_ref_map[q_item.issue_ref_id]].id
                if q_item.issue_ref_id is not None
                else None
            )
            db.add(
                Question(
                    request_id=client_request.id,
                    analysis_id=run.id,
                    requirement_id=linked_req_id,
                    issue_id=linked_issue_id,
                    question_text=q_item.question_text,
                    priority=q_item.priority,
                    status=q_item.status,
                )
            )

        db.commit()
    except Exception:
        db.rollback()
        raise

    return get_analysis_run(db, analysis_id=run.id)


def get_analysis_run(db: Session, *, analysis_id: str) -> AnalysisResponse:
    """Retrieve a persisted analysis run with its requirements, evidence, issues, and questions."""
    stmt = (
        select(AnalysisRun)
        .where(AnalysisRun.id == analysis_id)
        .options(
            selectinload(AnalysisRun.request),
            selectinload(AnalysisRun.requirements).selectinload(Requirement.evidence_items),
            selectinload(AnalysisRun.issues),
            selectinload(AnalysisRun.questions),
        )
    )
    run = db.scalars(stmt).first()
    if run is None:
        raise NotFoundError(f"Analysis '{analysis_id}' was not found.")
    return _serialize_analysis(run)


def list_project_analyses(db: Session, *, project_id: str) -> list[AnalysisResponse]:
    """List persisted analysis runs belonging to a project ordered newest first."""
    stmt = (
        select(AnalysisRun)
        .join(ClientRequest, AnalysisRun.request_id == ClientRequest.id)
        .where(ClientRequest.project_id == project_id)
        .order_by(AnalysisRun.created_at.desc())
        .options(
            selectinload(AnalysisRun.request),
            selectinload(AnalysisRun.requirements).selectinload(Requirement.evidence_items),
            selectinload(AnalysisRun.issues),
            selectinload(AnalysisRun.questions),
        )
    )
    runs = list(db.scalars(stmt).all())
    return [_serialize_analysis(run) for run in runs]
