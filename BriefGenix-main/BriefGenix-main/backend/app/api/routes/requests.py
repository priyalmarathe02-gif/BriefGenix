"""Client request management endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_owner, require_request_owner
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.entities import User
from app.schemas.common import ErrorResponse
from app.schemas.request import (
    ClientRequestBody,
    ClientRequestListResponse,
    ClientRequestResponse,
)
from app.services.request_service import (
    create_client_request,
    list_project_requests,
)

router = APIRouter(tags=["requests"])


@router.post(
    "/projects/{project_id}/requests",
    response_model=ClientRequestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit client request",
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        409: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
def submit_project_request(
    project_id: UUID,
    payload: ClientRequestBody,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    current_user: User = Depends(get_current_user),
) -> ClientRequestResponse:
    """Save an original client request verbatim under the specified owned project."""
    require_project_owner(db, project_id=str(project_id), user_id=current_user.id)
    record = create_client_request(
        db,
        project_id=str(project_id),
        original_text=payload.original_text,
        max_request_chars=settings.max_request_chars,
    )
    return ClientRequestResponse.model_validate(record)


@router.get(
    "/projects/{project_id}/requests",
    response_model=ClientRequestListResponse,
    summary="List project requests",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_project_requests(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ClientRequestListResponse:
    """List all original client requests belonging to the specified owned project."""
    require_project_owner(db, project_id=str(project_id), user_id=current_user.id)
    records = list_project_requests(db, project_id=str(project_id))
    return ClientRequestListResponse(
        items=[ClientRequestResponse.model_validate(record) for record in records],
        total=len(records),
    )


@router.get(
    "/requests/{request_id}",
    response_model=ClientRequestResponse,
    summary="Retrieve client request",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def retrieve_request(
    request_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ClientRequestResponse:
    """Retrieve a single saved client request belonging to an owned project."""
    record = require_request_owner(db, request_id=str(request_id), user_id=current_user.id)
    return ClientRequestResponse.model_validate(record)
