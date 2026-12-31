"""Authentication and strict resource ownership FastAPI dependencies."""

from __future__ import annotations

from fastapi import Depends, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError, NotFoundError
from app.db.session import get_db
from app.models.entities import (
    AnalysisRun,
    Brief,
    ClientRequest,
    Issue,
    Project,
    Question,
    Requirement,
    User,
)
from app.services.auth_service import resolve_session_user


def extract_raw_token(request: Request, settings: Settings) -> str | None:
    """Extract bearer token from Authorization header or HttpOnly session cookie."""
    auth_header = request.headers.get("Authorization", "").strip()
    if auth_header:
        scheme, _, token = auth_header.partition(" ")
        if scheme.lower() == "bearer" and token.strip():
            return token.strip()

    cookie_token = request.cookies.get(settings.auth_session_cookie_name)
    if cookie_token and cookie_token.strip():
        return cookie_token.strip()
    return None


def get_current_user(
    request: Request,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> User:
    """Require an authenticated user session for protected endpoints."""
    raw_token = extract_raw_token(request, settings)
    user = resolve_session_user(db, raw_token=raw_token)
    if user is None:
        raise AppError(
            "Authentication required. Please sign in to access this resource.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="unauthorized",
        )
    return user


def _assert_project_access(project: Project | None, *, project_id: str, user_id: str) -> Project:
    if project is None:
        raise NotFoundError(f"Project '{project_id}' was not found.")
    if project.owner_id != user_id:
        raise AppError(
            "You do not have permission to access this project.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="forbidden",
        )
    return project


def require_project_owner(db: Session, *, project_id: str, user_id: str) -> Project:
    """Fetch a project and enforce ownership."""
    project = db.get(Project, project_id)
    return _assert_project_access(project, project_id=project_id, user_id=user_id)


def require_request_owner(db: Session, *, request_id: str, user_id: str) -> ClientRequest:
    """Fetch a client request and enforce owning project ownership."""
    stmt = (
        select(ClientRequest)
        .where(ClientRequest.id == request_id)
        .options(selectinload(ClientRequest.project))
    )
    req = db.scalars(stmt).first()
    if req is None:
        raise NotFoundError(f"Request '{request_id}' was not found.")
    _assert_project_access(req.project, project_id=req.project_id, user_id=user_id)
    return req


def require_analysis_owner(db: Session, *, analysis_id: str, user_id: str) -> AnalysisRun:
    """Fetch an analysis run and enforce owning project ownership."""
    stmt = (
        select(AnalysisRun)
        .where(AnalysisRun.id == analysis_id)
        .options(selectinload(AnalysisRun.request).selectinload(ClientRequest.project))
    )
    run = db.scalars(stmt).first()
    if run is None:
        raise NotFoundError(f"Analysis '{analysis_id}' was not found.")
    _assert_project_access(
        run.request.project if run.request else None,
        project_id=run.request.project_id if run.request else "",
        user_id=user_id,
    )
    return run


def require_requirement_owner(db: Session, *, requirement_id: str, user_id: str) -> Requirement:
    """Fetch a requirement and enforce owning project ownership."""
    stmt = (
        select(Requirement)
        .where(Requirement.id == requirement_id)
        .options(selectinload(Requirement.request).selectinload(ClientRequest.project))
    )
    req = db.scalars(stmt).first()
    if req is None:
        raise NotFoundError(f"Requirement '{requirement_id}' was not found.")
    _assert_project_access(
        req.request.project if req.request else None,
        project_id=req.request.project_id if req.request else "",
        user_id=user_id,
    )
    return req


def require_issue_owner(db: Session, *, issue_id: str, user_id: str) -> Issue:
    """Fetch an issue and enforce owning project ownership."""
    stmt = (
        select(Issue)
        .where(Issue.id == issue_id)
        .options(selectinload(Issue.project))
    )
    issue = db.scalars(stmt).first()
    if issue is None:
        raise NotFoundError(f"Issue '{issue_id}' was not found.")
    _assert_project_access(issue.project, project_id=issue.project_id, user_id=user_id)
    return issue


def require_question_owner(db: Session, *, question_id: str, user_id: str) -> Question:
    """Fetch a clarification question and enforce owning project ownership."""
    stmt = (
        select(Question)
        .where(Question.id == question_id)
        .options(selectinload(Question.request).selectinload(ClientRequest.project))
    )
    question = db.scalars(stmt).first()
    if question is None:
        raise NotFoundError(f"Question '{question_id}' was not found.")
    _assert_project_access(
        question.request.project if question.request else None,
        project_id=question.request.project_id if question.request else "",
        user_id=user_id,
    )
    return question


def require_brief_owner(db: Session, *, brief_id: str, user_id: str) -> Brief:
    """Fetch a project brief and enforce owning project ownership."""
    stmt = (
        select(Brief)
        .where(Brief.id == brief_id)
        .options(selectinload(Brief.project))
    )
    brief = db.scalars(stmt).first()
    if brief is None:
        raise NotFoundError(f"Brief '{brief_id}' was not found.")
    _assert_project_access(brief.project, project_id=brief.project_id, user_id=user_id)
    return brief
