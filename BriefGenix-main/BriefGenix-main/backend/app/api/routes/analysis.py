"""AI request analysis endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_analysis_owner, require_request_owner
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.integrations.base import AIProvider
from app.integrations.factory import get_ai_provider_dependency
from app.models.entities import User
from app.schemas.analysis import AnalysisRequest, AnalysisResponse
from app.schemas.common import ErrorResponse
from app.services.analysis_service import get_analysis_run, run_request_analysis

router = APIRouter(tags=["analysis"])


@router.post(
    "/analyze",
    response_model=AnalysisResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Analyze a saved client request",
    responses={
        401: {"model": ErrorResponse},
        403: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
        502: {"model": ErrorResponse},
        503: {"model": ErrorResponse},
        504: {"model": ErrorResponse},
    },
)
def analyze_request(
    payload: AnalysisRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    provider: AIProvider = Depends(get_ai_provider_dependency),
    current_user: User = Depends(get_current_user),
) -> AnalysisResponse:
    """Run synchronous, evidence-verified analysis on an owned saved client request."""
    require_request_owner(db, request_id=str(payload.request_id), user_id=current_user.id)
    return run_request_analysis(
        db,
        request_id=str(payload.request_id),
        provider=provider,
        timeout_seconds=settings.ai_timeout_seconds,
    )


@router.get(
    "/analysis/{analysis_id}",
    response_model=AnalysisResponse,
    summary="Retrieve analysis run",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def retrieve_analysis(
    analysis_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AnalysisResponse:
    """Retrieve a previously persisted analysis run belonging to an owned project."""
    require_analysis_owner(db, analysis_id=str(analysis_id), user_id=current_user.id)
    return get_analysis_run(db, analysis_id=str(analysis_id))
