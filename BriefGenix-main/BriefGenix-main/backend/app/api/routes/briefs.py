"""Structured project brief generation, retrieval, and editing endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_brief_owner, require_project_owner
from app.db.session import get_db
from app.models.entities import User
from app.schemas.brief import (
    BriefGenerateRequest,
    BriefResponse,
    BriefUpdateRequest,
    RevisionResponse,
)
from app.schemas.common import ErrorResponse
from app.services.brief_service import (
    generate_project_brief,
    get_project_brief,
    list_brief_revisions,
    update_project_brief,
)
from app.services.pdf_service import render_brief_pdf

router = APIRouter(prefix="/briefs", tags=["briefs"])


@router.post(
    "/generate",
    response_model=BriefResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Generate project brief",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def post_generate_brief(
    payload: BriefGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BriefResponse:
    """Generate a structured project brief from persisted reviewed analysis."""
    require_project_owner(db, project_id=str(payload.project_id), user_id=current_user.id)
    return generate_project_brief(db, payload=payload)


@router.get(
    "/{brief_id}",
    response_model=BriefResponse,
    summary="Retrieve project brief",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_brief(
    brief_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BriefResponse:
    """Retrieve a saved project brief by its UUID."""
    require_brief_owner(db, brief_id=str(brief_id), user_id=current_user.id)
    return get_project_brief(db, brief_id=str(brief_id))


@router.patch(
    "/{brief_id}",
    response_model=BriefResponse,
    summary="Edit project brief",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def patch_brief(
    brief_id: UUID,
    payload: BriefUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BriefResponse:
    """Edit a saved project brief and store a revision snapshot."""
    require_brief_owner(db, brief_id=str(brief_id), user_id=current_user.id)
    return update_project_brief(db, brief_id=str(brief_id), payload=payload)


@router.get(
    "/{brief_id}/revisions",
    response_model=list[RevisionResponse],
    summary="List project brief revisions",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_brief_revisions(
    brief_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[RevisionResponse]:
    """Retrieve immutable revision history for an owned project brief."""
    require_brief_owner(db, brief_id=str(brief_id), user_id=current_user.id)
    return list_brief_revisions(db, brief_id=str(brief_id))


@router.get(
    "/{brief_id}/export",
    summary="Export project brief as PDF",
    responses={
        200: {"content": {"application/pdf": {}}},
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        500: {"model": ErrorResponse},
    },
)
def export_brief_pdf(
    brief_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Export the currently saved project brief as an in-memory PDF document."""
    require_brief_owner(db, brief_id=str(brief_id), user_id=current_user.id)
    brief = get_project_brief(db, brief_id=str(brief_id))
    pdf_bytes, filename = render_brief_pdf(brief)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
