"""Project CRUD foundation endpoints."""

from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_project_owner
from app.db.session import get_db
from app.models.entities import Project, User
from app.schemas.analysis import AnalysisResponse
from app.schemas.brief import BriefListResponse
from app.schemas.common import ErrorResponse
from app.schemas.project import ProjectCreate, ProjectListResponse, ProjectResponse
from app.services.analysis_service import list_project_analyses
from app.services.brief_service import list_project_briefs

router = APIRouter(prefix="/projects", tags=["projects"])


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create project",
    responses={401: {"model": ErrorResponse}, 422: {"model": ErrorResponse}, 409: {"model": ErrorResponse}},
)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    """Create and persist a new BriefGenix project owned by the current user."""
    project = Project(
        owner_id=current_user.id,
        name=payload.name,
        description=payload.description,
    )
    db.add(project)
    db.commit()
    db.refresh(project)
    return project


@router.get(
    "",
    response_model=ProjectListResponse,
    summary="List projects",
    responses={401: {"model": ErrorResponse}},
)
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectListResponse:
    """Return all projects belonging to the authenticated user ordered newest first."""
    projects = list(
        db.scalars(
            select(Project)
            .where(Project.owner_id == current_user.id)
            .order_by(Project.created_at.desc())
        ).all()
    )
    return ProjectListResponse(
        items=[ProjectResponse.model_validate(project) for project in projects],
        total=len(projects),
    )


@router.get(
    "/{project_id}",
    response_model=ProjectResponse,
    summary="Retrieve project",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    """Retrieve a single project owned by the current user."""
    return require_project_owner(db, project_id=str(project_id), user_id=current_user.id)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete project",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def delete_project(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Delete an owned project and cascade-delete all associated records."""
    project = require_project_owner(db, project_id=str(project_id), user_id=current_user.id)
    db.delete(project)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/{project_id}/analyses",
    response_model=list[AnalysisResponse],
    summary="List project analysis runs",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_project_analyses(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[AnalysisResponse]:
    """List all persisted analyses belonging to an owned project."""
    require_project_owner(db, project_id=str(project_id), user_id=current_user.id)
    return list_project_analyses(db, project_id=str(project_id))


@router.get(
    "/{project_id}/briefs",
    response_model=BriefListResponse,
    summary="List project briefs",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 404: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def get_project_briefs(
    project_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BriefListResponse:
    """List all saved brief versions belonging to an owned project."""
    require_project_owner(db, project_id=str(project_id), user_id=current_user.id)
    return list_project_briefs(db, project_id=str(project_id))
