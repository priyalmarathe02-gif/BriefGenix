"""Service-layer business logic for human review, state transitions, and audit logs."""

from datetime import datetime, timezone
from typing import Any

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import AppError, NotFoundError
from app.models.entities import Issue, Question, Requirement, ReviewLog
from app.models.enums import (
    IssueStatus,
    QuestionStatus,
    RequirementClassification,
    ReviewStatus,
)
from app.schemas.analysis import (
    ClientConfirmationRequest,
    EvidenceResponse,
    IssueResponse,
    IssueUpdate,
    QuestionResponse,
    QuestionUpdate,
    RequirementResponse,
    RequirementUpdate,
)

# Explicit state-transition matrices — no silent or arbitrary jumps allowed.
ALLOWED_REVIEW_STATUS_TRANSITIONS: dict[ReviewStatus, set[ReviewStatus]] = {
    ReviewStatus.AI_SUGGESTED: {
        ReviewStatus.NEEDS_CLARIFICATION,
        ReviewStatus.DEVELOPER_APPROVED,
        ReviewStatus.DEVELOPER_REJECTED,
        ReviewStatus.CLIENT_CONFIRMED,
    },
    ReviewStatus.NEEDS_CLARIFICATION: {
        ReviewStatus.DEVELOPER_APPROVED,
        ReviewStatus.DEVELOPER_REJECTED,
        ReviewStatus.CLIENT_CONFIRMED,
    },
    ReviewStatus.DEVELOPER_APPROVED: {
        ReviewStatus.NEEDS_CLARIFICATION,
        ReviewStatus.DEVELOPER_REJECTED,
        ReviewStatus.CLIENT_CONFIRMED,
        ReviewStatus.RESOLVED,
    },
    ReviewStatus.DEVELOPER_REJECTED: {
        ReviewStatus.AI_SUGGESTED,
        ReviewStatus.NEEDS_CLARIFICATION,
        ReviewStatus.DEVELOPER_APPROVED,
    },
    ReviewStatus.CLIENT_CONFIRMED: {
        ReviewStatus.RESOLVED,
        ReviewStatus.NEEDS_CLARIFICATION,
    },
    ReviewStatus.RESOLVED: {
        ReviewStatus.NEEDS_CLARIFICATION,
    },
}

ALLOWED_ISSUE_STATUS_TRANSITIONS: dict[IssueStatus, set[IssueStatus]] = {
    IssueStatus.OPEN: {
        IssueStatus.IN_REVIEW,
        IssueStatus.RESOLVED,
        IssueStatus.DISMISSED,
    },
    IssueStatus.IN_REVIEW: {
        IssueStatus.OPEN,
        IssueStatus.RESOLVED,
        IssueStatus.DISMISSED,
    },
    IssueStatus.RESOLVED: {
        IssueStatus.OPEN,
        IssueStatus.IN_REVIEW,
    },
    IssueStatus.DISMISSED: {
        IssueStatus.OPEN,
        IssueStatus.IN_REVIEW,
    },
}

ALLOWED_QUESTION_STATUS_TRANSITIONS: dict[QuestionStatus, set[QuestionStatus]] = {
    QuestionStatus.OPEN: {
        QuestionStatus.ASKED,
        QuestionStatus.ANSWERED,
        QuestionStatus.DISMISSED,
    },
    QuestionStatus.ASKED: {
        QuestionStatus.OPEN,
        QuestionStatus.ANSWERED,
        QuestionStatus.DISMISSED,
    },
    QuestionStatus.ANSWERED: {
        QuestionStatus.OPEN,
        QuestionStatus.ASKED,
    },
    QuestionStatus.DISMISSED: {
        QuestionStatus.OPEN,
    },
}


def _as_utc(dt: datetime) -> datetime:
    """Attach UTC timezone when SQLite returns naive datetime values."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _require_non_empty_patch(updates: dict[str, Any]) -> None:
    if not updates:
        raise AppError(
            "At least one updatable field must be provided.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="validation_error",
        )


def _record_audit_log(
    db: Session,
    *,
    entity_type: str,
    entity_id: str,
    action: str,
    previous_value: dict[str, Any],
    new_value: dict[str, Any],
    actor_type: str = "developer",
) -> None:
    db.add(
        ReviewLog(
            entity_type=entity_type,
            entity_id=entity_id,
            action=action,
            previous_value=previous_value,
            new_value=new_value,
            actor_type=actor_type,
        )
    )


def _serialize_requirement(req: Requirement) -> RequirementResponse:
    return RequirementResponse(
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


def _serialize_issue(issue: Issue) -> IssueResponse:
    return IssueResponse(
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


def _serialize_question(question: Question) -> QuestionResponse:
    return QuestionResponse(
        id=question.id,
        request_id=question.request_id,
        requirement_id=question.requirement_id,
        issue_id=question.issue_id,
        question_text=question.question_text,
        priority=question.priority,
        status=question.status,
        created_at=_as_utc(question.created_at),
        updated_at=_as_utc(question.updated_at),
    )


def update_requirement_review(
    db: Session,
    *,
    requirement_id: str,
    payload: RequirementUpdate,
) -> RequirementResponse:
    """Apply an explicit, audited review update to a requirement.

    Never alters original client requests or evidence quotations.
    Developer approval never automatically implies client confirmation.
    """
    updates = payload.model_dump(exclude_unset=True)
    _require_non_empty_patch(updates)

    stmt = (
        select(Requirement)
        .where(Requirement.id == requirement_id)
        .options(selectinload(Requirement.evidence_items))
    )
    req = db.scalars(stmt).first()
    if req is None:
        raise NotFoundError(f"Requirement '{requirement_id}' was not found.")

    previous_value: dict[str, Any] = {}
    new_value: dict[str, Any] = {}
    actor_type = "developer"

    if "description" in updates:
        desc = updates["description"]
        if desc is None or not desc.strip():
            raise AppError(
                "Requirement description cannot be empty.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if desc != req.description:
            previous_value["description"] = req.description
            new_value["description"] = desc
            req.description = desc

    if "classification" in updates:
        target_cls = updates["classification"]
        if target_cls is None:
            raise AppError(
                "Requirement classification cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if target_cls == RequirementClassification.CONFIRMED and not req.evidence_items:
            raise AppError(
                "Cannot mark a requirement as Confirmed without supporting client evidence.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="evidence_required_for_confirmation",
            )
        if target_cls != req.classification:
            previous_value["classification"] = req.classification.value
            new_value["classification"] = target_cls.value
            req.classification = target_cls

    if "review_status" in updates:
        target_status = updates["review_status"]
        if target_status is None:
            raise AppError(
                "Requirement review_status cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if target_status == ReviewStatus.CLIENT_CONFIRMED:
            raise AppError(
                "client_confirmed cannot be set through PATCH /api/requirements/{requirement_id}. "
                "Use POST /api/requirements/{requirement_id}/client-confirmation with confirmation source and note.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="client_confirmation_requires_explicit_endpoint",
            )
        if target_status != req.review_status:
            allowed = ALLOWED_REVIEW_STATUS_TRANSITIONS.get(req.review_status, set())
            if target_status not in allowed:
                raise AppError(
                    f"Invalid review_status transition from '{req.review_status.value}' to '{target_status.value}'.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="invalid_status_transition",
                )
            previous_value["review_status"] = req.review_status.value
            new_value["review_status"] = target_status.value
            req.review_status = target_status

    if new_value:
        try:
            _record_audit_log(
                db,
                entity_type="requirement",
                entity_id=req.id,
                action="review_update",
                previous_value=previous_value,
                new_value=new_value,
                actor_type=actor_type,
            )
            db.commit()
            db.refresh(req)
        except Exception:
            db.rollback()
            raise

    return _serialize_requirement(req)


def record_client_confirmation(
    db: Session,
    *,
    requirement_id: str,
    payload: ClientConfirmationRequest,
) -> RequirementResponse:
    """Explicitly record client confirmation for a requirement as a separate audit event.

    In this no-login MVP, this endpoint records the declared confirmation source
    and note separately from developer review; it does not verify client identity.
    """
    stmt = (
        select(Requirement)
        .where(Requirement.id == requirement_id)
        .options(selectinload(Requirement.evidence_items))
    )
    req = db.scalars(stmt).first()
    if req is None:
        raise NotFoundError(f"Requirement '{requirement_id}' was not found.")

    if not req.evidence_items:
        raise AppError(
            "Cannot record client confirmation for a requirement without supporting evidence.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="evidence_required_for_confirmation",
        )

    allowed = ALLOWED_REVIEW_STATUS_TRANSITIONS.get(req.review_status, set())
    if ReviewStatus.CLIENT_CONFIRMED not in allowed:
        raise AppError(
            f"Invalid transition to 'client_confirmed' from '{req.review_status.value}'.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="invalid_status_transition",
        )

    previous_status = req.review_status.value
    req.review_status = ReviewStatus.CLIENT_CONFIRMED

    try:
        _record_audit_log(
            db,
            entity_type="requirement",
            entity_id=req.id,
            action="client_confirmation",
            previous_value={"review_status": previous_status},
            new_value={
                "review_status": ReviewStatus.CLIENT_CONFIRMED.value,
                "confirmation_source": payload.confirmation_source,
                "confirmation_note": payload.confirmation_note,
            },
            actor_type="client_confirmation_recorded",
        )
        db.commit()
        db.refresh(req)
    except Exception:
        db.rollback()
        raise

    return _serialize_requirement(req)


def update_issue_review(
    db: Session,
    *,
    issue_id: str,
    payload: IssueUpdate,
) -> IssueResponse:
    """Apply an explicit, audited review update to an issue."""
    updates = payload.model_dump(exclude_unset=True)
    _require_non_empty_patch(updates)

    issue = db.get(Issue, issue_id)
    if issue is None:
        raise NotFoundError(f"Issue '{issue_id}' was not found.")

    previous_value: dict[str, Any] = {}
    new_value: dict[str, Any] = {}

    if "description" in updates:
        desc = updates["description"]
        if desc is None or not desc.strip():
            raise AppError(
                "Issue description cannot be empty.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if desc != issue.description:
            previous_value["description"] = issue.description
            new_value["description"] = desc
            issue.description = desc

    if "severity" in updates:
        severity = updates["severity"]
        if severity is None:
            raise AppError(
                "Issue severity cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if severity != issue.severity:
            previous_value["severity"] = issue.severity.value
            new_value["severity"] = severity.value
            issue.severity = severity

    if "status" in updates:
        target_status = updates["status"]
        if target_status is None:
            raise AppError(
                "Issue status cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if target_status != issue.status:
            allowed = ALLOWED_ISSUE_STATUS_TRANSITIONS.get(issue.status, set())
            if target_status not in allowed:
                raise AppError(
                    f"Invalid issue status transition from '{issue.status.value}' to '{target_status.value}'.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="invalid_status_transition",
                )
            previous_value["status"] = issue.status.value
            new_value["status"] = target_status.value
            issue.status = target_status

    if new_value:
        try:
            _record_audit_log(
                db,
                entity_type="issue",
                entity_id=issue.id,
                action="review_update",
                previous_value=previous_value,
                new_value=new_value,
                actor_type="developer",
            )
            db.commit()
            db.refresh(issue)
        except Exception:
            db.rollback()
            raise

    return _serialize_issue(issue)


def update_question_review(
    db: Session,
    *,
    question_id: str,
    payload: QuestionUpdate,
) -> QuestionResponse:
    """Apply an explicit, audited review update to a clarification question."""
    updates = payload.model_dump(exclude_unset=True)
    _require_non_empty_patch(updates)

    question = db.get(Question, question_id)
    if question is None:
        raise NotFoundError(f"Question '{question_id}' was not found.")

    previous_value: dict[str, Any] = {}
    new_value: dict[str, Any] = {}

    if "question_text" in updates:
        text_val = updates["question_text"]
        if text_val is None or not text_val.strip():
            raise AppError(
                "Question text cannot be empty.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if text_val != question.question_text:
            previous_value["question_text"] = question.question_text
            new_value["question_text"] = text_val
            question.question_text = text_val

    if "priority" in updates:
        priority = updates["priority"]
        if priority is None:
            raise AppError(
                "Question priority cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if priority != question.priority:
            previous_value["priority"] = question.priority.value
            new_value["priority"] = priority.value
            question.priority = priority

    if "status" in updates:
        target_status = updates["status"]
        if target_status is None:
            raise AppError(
                "Question status cannot be null.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="validation_error",
            )
        if target_status != question.status:
            allowed = ALLOWED_QUESTION_STATUS_TRANSITIONS.get(question.status, set())
            if target_status not in allowed:
                raise AppError(
                    f"Invalid question status transition from '{question.status.value}' to '{target_status.value}'.",
                    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                    code="invalid_status_transition",
                )
            previous_value["status"] = question.status.value
            new_value["status"] = target_status.value
            question.status = target_status

    if new_value:
        try:
            _record_audit_log(
                db,
                entity_type="question",
                entity_id=question.id,
                action="review_update",
                previous_value=previous_value,
                new_value=new_value,
                actor_type="developer",
            )
            db.commit()
            db.refresh(question)
        except Exception:
            db.rollback()
            raise

    return _serialize_question(question)
