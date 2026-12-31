"""Human review and approval PATCH endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import (
    get_current_user,
    require_issue_owner,
    require_question_owner,
    require_requirement_owner,
)
from app.db.session import get_db
from app.models.entities import User
from app.schemas.analysis import (
    ClientConfirmationRequest,
    IssueResponse,
    IssueUpdate,
    QuestionResponse,
    QuestionUpdate,
    RequirementResponse,
    RequirementUpdate,
)
from app.schemas.common import ErrorResponse
from app.services.review_service import (
    record_client_confirmation,
    update_issue_review,
    update_question_review,
    update_requirement_review,
)

router = APIRouter(tags=["review"])


@router.patch(
    "/requirements/{requirement_id}",
    response_model=RequirementResponse,
    summary="Review or update a requirement",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def patch_requirement(
    requirement_id: UUID,
    payload: RequirementUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RequirementResponse:
    """Update requirement description, classification, or explicit review status."""
    require_requirement_owner(db, requirement_id=str(requirement_id), user_id=current_user.id)
    return update_requirement_review(
        db,
        requirement_id=str(requirement_id),
        payload=payload,
    )


@router.post(
    "/requirements/{requirement_id}/client-confirmation",
    response_model=RequirementResponse,
    summary="Record explicit client confirmation",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def post_client_confirmation(
    requirement_id: UUID,
    payload: ClientConfirmationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> RequirementResponse:
    """Explicitly record client confirmation with source and note."""
    require_requirement_owner(db, requirement_id=str(requirement_id), user_id=current_user.id)
    return record_client_confirmation(
        db,
        requirement_id=str(requirement_id),
        payload=payload,
    )


@router.patch(
    "/issues/{issue_id}",
    response_model=IssueResponse,
    summary="Review or update an issue",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def patch_issue(
    issue_id: UUID,
    payload: IssueUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> IssueResponse:
    """Update issue description, severity, or status."""
    require_issue_owner(db, issue_id=str(issue_id), user_id=current_user.id)
    return update_issue_review(
        db,
        issue_id=str(issue_id),
        payload=payload,
    )


@router.patch(
    "/questions/{question_id}",
    response_model=QuestionResponse,
    summary="Review or update a clarification question",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def patch_question(
    question_id: UUID,
    payload: QuestionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> QuestionResponse:
    """Update clarification question text, priority, or status."""
    require_question_owner(db, question_id=str(question_id), user_id=current_user.id)
    return update_question_review(
        db,
        question_id=str(question_id),
        payload=payload,
    )
