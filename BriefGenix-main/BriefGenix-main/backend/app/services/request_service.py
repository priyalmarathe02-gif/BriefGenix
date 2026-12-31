"""Service-layer business logic for managing original client requests."""

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError, NotFoundError
from app.models.entities import ClientRequest, Project


def _ensure_project_exists(db: Session, project_id: str) -> Project:
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError(f"Project '{project_id}' was not found.")
    return project


def create_client_request(
    db: Session,
    *,
    project_id: str,
    original_text: str,
    max_request_chars: int,
) -> ClientRequest:
    """Persist an immutable original client request under the given project.

    The submitted `original_text` is stored verbatim without stripping,
    normalizing, or modifying whitespace or line breaks.
    """
    _ensure_project_exists(db, project_id)

    if not original_text or not original_text.strip():
        raise AppError(
            "Client request text cannot be empty or whitespace only.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="validation_error",
        )

    if len(original_text) > max_request_chars:
        raise AppError(
            f"Client request text exceeds the maximum allowed length of {max_request_chars} characters.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="request_too_large",
            details={"max_chars": max_request_chars, "received_chars": len(original_text)},
        )

    current_max_version = db.scalar(
        select(func.max(ClientRequest.version)).where(ClientRequest.project_id == project_id)
    )
    next_version = (current_max_version or 0) + 1

    client_request = ClientRequest(
        project_id=project_id,
        original_text=original_text,
        version=next_version,
    )

    try:
        db.add(client_request)
        db.commit()
        db.refresh(client_request)
        return client_request
    except Exception:
        db.rollback()
        raise


def list_project_requests(db: Session, *, project_id: str) -> list[ClientRequest]:
    """Return all client requests belonging exclusively to the given project."""
    _ensure_project_exists(db, project_id)
    stmt = (
        select(ClientRequest)
        .where(ClientRequest.project_id == project_id)
        .order_by(ClientRequest.version.asc())
    )
    return list(db.scalars(stmt).all())


def get_client_request(db: Session, *, request_id: str) -> ClientRequest:
    """Retrieve a single client request by its UUID."""
    client_request = db.get(ClientRequest, request_id)
    if client_request is None:
        raise NotFoundError(f"Request '{request_id}' was not found.")
    return client_request
