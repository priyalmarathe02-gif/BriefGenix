"""Authentication and session management API endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import extract_raw_token, get_current_user
from app.core.config import Settings, get_settings
from app.db.session import get_db
from app.models.entities import User
from app.schemas.auth import (
    ActionMessageResponse,
    AuthSessionResponse,
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
    UserResponse,
)
from app.schemas.common import ErrorResponse
from app.services.auth_service import (
    login_user,
    logout_session,
    register_user,
    request_password_reset,
    reset_password,
)
from app.services.email_service import EmailSender, get_email_sender_dependency

router = APIRouter(prefix="/auth", tags=["auth"])


def _set_session_cookie(
    response: Response,
    *,
    raw_token: str,
    settings: Settings,
    remember_me: bool,
) -> None:
    kwargs: dict[str, object] = {
        "key": settings.auth_session_cookie_name,
        "value": raw_token,
        "httponly": True,
        "samesite": "lax",
        "path": "/",
        "secure": settings.auth_cookie_secure,
    }
    if remember_me:
        kwargs["max_age"] = max(1, settings.auth_remember_me_days) * 86400
    response.set_cookie(**kwargs)  # type: ignore[arg-type]


def _clear_session_cookie(response: Response, *, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.auth_session_cookie_name,
        path="/",
        samesite="lax",
    )


@router.post(
    "/signup",
    response_model=AuthSessionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new user account",
    responses={409: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def post_signup(
    payload: SignupRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Create a user account with strong password hashing and start an authenticated session."""
    user, raw_token, expires_at = register_user(db, payload=payload, settings=settings)
    _set_session_cookie(response, raw_token=raw_token, settings=settings, remember_me=True)
    return AuthSessionResponse(
        user=UserResponse.model_validate(user),
        access_token=raw_token,
        expires_at=expires_at,
        message="Account created successfully.",
    )


@router.post(
    "/login",
    response_model=AuthSessionResponse,
    summary="Authenticate user credentials",
    responses={401: {"model": ErrorResponse}, 403: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def post_login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> AuthSessionResponse:
    """Verify credentials and issue an HttpOnly cookie + bearer session token."""
    user, raw_token, expires_at = login_user(db, payload=payload, settings=settings)
    _set_session_cookie(
        response,
        raw_token=raw_token,
        settings=settings,
        remember_me=payload.remember_me,
    )
    return AuthSessionResponse(
        user=UserResponse.model_validate(user),
        access_token=raw_token,
        expires_at=expires_at,
        message="Signed in successfully.",
    )


@router.post(
    "/logout",
    response_model=ActionMessageResponse,
    summary="Sign out and revoke current session",
)
def post_logout(
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ActionMessageResponse:
    """Revoke server-side session token and clear the HttpOnly session cookie."""
    raw_token = extract_raw_token(request, settings)
    logout_session(db, raw_token=raw_token)
    _clear_session_cookie(response, settings=settings)
    return ActionMessageResponse(message="Signed out successfully.")


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get current authenticated user",
    responses={401: {"model": ErrorResponse}},
)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return the authenticated user's profile."""
    return UserResponse.model_validate(current_user)


@router.post(
    "/forgot-password",
    response_model=ActionMessageResponse,
    summary="Request a password reset email",
    responses={422: {"model": ErrorResponse}, 503: {"model": ErrorResponse}},
)
def post_forgot_password(
    payload: ForgotPasswordRequest,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
    email_sender: EmailSender = Depends(get_email_sender_dependency),
) -> ActionMessageResponse:
    """Dispatch single-use password reset instructions via configured outbound mail."""
    message = request_password_reset(
        db,
        payload=payload,
        settings=settings,
        email_sender=email_sender,
    )
    return ActionMessageResponse(message=message)


@router.post(
    "/reset-password",
    response_model=ActionMessageResponse,
    summary="Complete password reset with single-use token",
    responses={400: {"model": ErrorResponse}, 422: {"model": ErrorResponse}},
)
def post_reset_password(
    payload: ResetPasswordRequest,
    response: Response,
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> ActionMessageResponse:
    """Validate reset token, update password hash, and invalidate existing sessions."""
    message = reset_password(db, payload=payload)
    _clear_session_cookie(response, settings=settings)
    return ActionMessageResponse(message=message)
