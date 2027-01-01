"""Outbound email transport service for password reset links."""

from __future__ import annotations

import logging
import smtplib
from email.message import EmailMessage
from typing import Protocol

from fastapi import Depends, status

from app.core.config import Settings, get_settings
from app.core.exceptions import AppError

logger = logging.getLogger("briefgenix.email")


class EmailSender(Protocol):
    """Interface for sending transactional authentication emails."""

    def ensure_configured(self) -> None:
        """Raise an explicit service error when email delivery is unavailable."""

    def send_password_reset_email(
        self,
        *,
        to_email: str,
        full_name: str,
        reset_url: str,
        expires_minutes: int,
    ) -> None:
        """Dispatch a password reset link to the target user."""


class SmtpEmailSender:
    """Real SMTP email sender backed by Python's smtplib."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    def ensure_configured(self) -> None:
        # Explicit opt-in guard: credentials alone must never enable delivery.
        if not self._settings.smtp_enabled:
            raise AppError(
                "Password reset email delivery is currently disabled.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                code="email_delivery_unavailable",
            )

        if not self._settings.smtp_host.strip() or not self._settings.smtp_from_email.strip():
            raise AppError(
                "Password recovery email transport is not configured on the backend. "
                "Set SMTP_HOST and SMTP_FROM_EMAIL in backend/.env to enable password reset emails.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                code="email_delivery_unavailable",
            )

    def send_password_reset_email(
        self,
        *,
        to_email: str,
        full_name: str,
        reset_url: str,
        expires_minutes: int,
    ) -> None:
        # This guard runs before any network connection is opened.
        self.ensure_configured()

        msg = EmailMessage()
        msg["Subject"] = "BriefGenix — Password Reset Instructions"
        msg["From"] = self._settings.smtp_from_email.strip()
        msg["To"] = to_email
        msg.set_content(
            f"Hello {full_name},\n\n"
            "We received a request to reset the password for your BriefGenix account.\n"
            f"Use this single-use link within {expires_minutes} minutes to choose a new password:\n\n"
            f"{reset_url}\n\n"
            "If you did not request a password reset, you can safely ignore this message.\n"
        )

        try:
            with smtplib.SMTP(self._settings.smtp_host.strip(), self._settings.smtp_port, timeout=10) as smtp:
                if self._settings.smtp_use_tls:
                    smtp.starttls()
                if self._settings.smtp_user.strip():
                    smtp.login(self._settings.smtp_user.strip(), self._settings.smtp_password)
                smtp.send_message(msg)
        except AppError:
            raise
        except Exception as exc:
            logger.error("SMTP password reset delivery failed: %s", exc.__class__.__name__)
            raise AppError(
                "Unable to dispatch password reset email through the configured SMTP server.",
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                code="email_delivery_failed",
            ) from exc


def get_email_sender_dependency(
    settings: Settings = Depends(get_settings),
) -> EmailSender:
    """FastAPI dependency providing the configured email sender."""
    return SmtpEmailSender(settings)
