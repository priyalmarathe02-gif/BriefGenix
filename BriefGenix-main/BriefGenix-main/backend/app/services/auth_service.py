"""Authentication, session management, and secure password reset service."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import status
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.exceptions import AppError, ConflictError
from app.core.security import (
    as_utc,
    dummy_verify_password,
    generate_opaque_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.models.entities import PasswordResetToken, User, UserSession
from app.schemas.auth import (
    ForgotPasswordRequest,
    LoginRequest,
    ResetPasswordRequest,
    SignupRequest,
)
from app.services.email_service import EmailSender


def _session_expiry(settings: Settings, *, remember_me: bool) -> datetime:
    now = datetime.now(timezone.utc)
    if remember_me:
        return now + timedelta(days=max(1, settings.auth_remember_me_days))
    return now + timedelta(hours=max(1, settings.auth_session_ttl_hours))


def register_user(
    db: Session,
    *,
    payload: SignupRequest,
    settings: Settings,
) -> tuple[User, str, datetime]:
    """Create a new user account with salted scrypt password hashing and start a session."""
    existing = db.scalars(select(User).where(User.email == payload.email)).first()
    if existing is not None:
        raise ConflictError("An account with this email address already exists.")

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        is_active=True,
    )
    raw_token = generate_opaque_token()
    expires_at = _session_expiry(settings, remember_me=True)

    try:
        db.add(user)
        db.flush()

        session_row = UserSession(
            user_id=user.id,
            token_hash=hash_token(raw_token),
            expires_at=expires_at,
        )
        db.add(session_row)
        db.commit()
        db.refresh(user)
        return user, raw_token, expires_at
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("An account with this email address already exists.") from exc
    except Exception:
        db.rollback()
        raise


def login_user(
    db: Session,
    *,
    payload: LoginRequest,
    settings: Settings,
) -> tuple[User, str, datetime]:
    """Authenticate an existing user and create a revocable server session."""
    user = db.scalars(select(User).where(User.email == payload.email)).first()
    if user is None:
        dummy_verify_password(payload.password)
        raise AppError(
            "Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="invalid_credentials",
        )

    if not verify_password(payload.password, user.password_hash):
        raise AppError(
            "Invalid email or password.",
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="invalid_credentials",
        )

    if not user.is_active:
        raise AppError(
            "This user account is inactive.",
            status_code=status.HTTP_403_FORBIDDEN,
            code="account_inactive",
        )

    raw_token = generate_opaque_token()
    expires_at = _session_expiry(settings, remember_me=payload.remember_me)
    session_row = UserSession(
        user_id=user.id,
        token_hash=hash_token(raw_token),
        expires_at=expires_at,
    )

    try:
        db.add(session_row)
        db.commit()
        db.refresh(user)
        return user, raw_token, expires_at
    except Exception:
        db.rollback()
        raise


def resolve_session_user(db: Session, *, raw_token: str | None) -> User | None:
    """Resolve an active, unrevoked, unexpired user from a raw bearer/cookie token."""
    if not raw_token or not raw_token.strip():
        return None

    token_digest = hash_token(raw_token.strip())
    session_row = db.scalars(
        select(UserSession).where(UserSession.token_hash == token_digest)
    ).first()
    if session_row is None:
        return None

    now = datetime.now(timezone.utc)
    if session_row.revoked_at is not None:
        return None
    if as_utc(session_row.expires_at) <= now:
        return None

    user = db.get(User, session_row.user_id)
    if user is None or not user.is_active:
        return None
    return user


def logout_session(db: Session, *, raw_token: str | None) -> None:
    """Revoke the current session token if present."""
    if not raw_token or not raw_token.strip():
        return

    token_digest = hash_token(raw_token.strip())
    session_row = db.scalars(
        select(UserSession).where(UserSession.token_hash == token_digest)
    ).first()
    if session_row is None or session_row.revoked_at is not None:
        return

    try:
        session_row.revoked_at = datetime.now(timezone.utc)
        db.commit()
    except Exception:
        db.rollback()
        raise


def request_password_reset(
    db: Session,
    *,
    payload: ForgotPasswordRequest,
    settings: Settings,
    email_sender: EmailSender,
) -> str:
    """Create a single-use hashed reset token and dispatch email without leaking existence."""
    email_sender.ensure_configured()

    user = db.scalars(select(User).where(User.email == payload.email)).first()
    if user is not None and user.is_active:
        now = datetime.now(timezone.utc)
        expires_minutes = max(5, settings.auth_reset_token_ttl_minutes)
        expires_at = now + timedelta(minutes=expires_minutes)
        raw_reset_token = generate_opaque_token()

        try:
            # Invalidate prior unused reset tokens for this account.
            db.execute(
                update(PasswordResetToken)
                .where(
                    PasswordResetToken.user_id == user.id,
                    PasswordResetToken.used_at.is_(None),
                )
                .values(used_at=now)
            )
            reset_row = PasswordResetToken(
                user_id=user.id,
                token_hash=hash_token(raw_reset_token),
                expires_at=expires_at,
            )
            db.add(reset_row)
            db.commit()
        except Exception:
            db.rollback()
            raise

        base_url = settings.frontend_base_url.rstrip("/")
        reset_url = f"{base_url}/reset-password?token={raw_reset_token}"
        email_sender.send_password_reset_email(
            to_email=user.email,
            full_name=user.full_name,
            reset_url=reset_url,
            expires_minutes=expires_minutes,
        )

    return "If an account exists for that email address, password reset instructions have been sent."


def reset_password(
    db: Session,
    *,
    payload: ResetPasswordRequest,
) -> str:
    """Verify single-use reset token, update password hash, and revoke active sessions."""
    now = datetime.now(timezone.utc)
    token_digest = hash_token(payload.token)
    reset_row = db.scalars(
        select(PasswordResetToken).where(PasswordResetToken.token_hash == token_digest)
    ).first()

    if (
        reset_row is None
        or reset_row.used_at is not None
        or as_utc(reset_row.expires_at) <= now
    ):
        raise AppError(
            "This password reset link is invalid or has expired.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="invalid_reset_token",
        )

    user = db.get(User, reset_row.user_id)
    if user is None or not user.is_active:
        raise AppError(
            "This password reset link is invalid or has expired.",
            status_code=status.HTTP_400_BAD_REQUEST,
            code="invalid_reset_token",
        )

    try:
        user.password_hash = hash_password(payload.new_password)
        reset_row.used_at = now
        # Revoke all existing sessions after password change.
        db.execute(
            update(UserSession)
            .where(
                UserSession.user_id == user.id,
                UserSession.revoked_at.is_(None),
            )
            .values(revoked_at=now)
        )
        db.commit()
    except Exception:
        db.rollback()
        raise

    return "Your password has been updated. Please sign in with your new credentials."
