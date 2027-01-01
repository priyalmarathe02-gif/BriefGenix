"""SMTP configuration and disabled-delivery safety tests."""

from unittest.mock import patch

import pytest
from pydantic import ValidationError

from app.core.config import Settings
from app.services.email_service import SmtpEmailSender


def test_smtp_is_disabled_by_default() -> None:
    settings = Settings(_env_file=None)
    assert settings.smtp_enabled is False
    assert settings.smtp_port == 587
    assert settings.smtp_use_tls is True


def test_smtp_disabled_even_when_server_details_are_present() -> None:
    settings = Settings(
        _env_file=None,
        SMTP_ENABLED=False,
        SMTP_HOST="smtp.example.com",
        SMTP_FROM_EMAIL="noreply@example.com",
    )
    sender = SmtpEmailSender(settings)

    with pytest.raises(Exception) as exc_info:
        sender.ensure_configured()

    assert getattr(exc_info.value, "code", None) == "email_delivery_unavailable"


def test_disabled_sender_never_opens_smtp_connection() -> None:
    settings = Settings(
        _env_file=None,
        SMTP_ENABLED=False,
        SMTP_HOST="smtp.example.com",
        SMTP_FROM_EMAIL="noreply@example.com",
    )
    sender = SmtpEmailSender(settings)

    with patch("app.services.email_service.smtplib.SMTP") as smtp:
        with pytest.raises(Exception):
            sender.send_password_reset_email(
                to_email="person@example.com",
                full_name="Test User",
                reset_url="http://localhost/reset-password?token=test",
                expires_minutes=30,
            )
        smtp.assert_not_called()


def test_enabled_smtp_requires_host_and_from_address() -> None:
    sender = SmtpEmailSender(Settings(_env_file=None, SMTP_ENABLED=True))

    with pytest.raises(Exception) as exc_info:
        sender.ensure_configured()

    assert getattr(exc_info.value, "code", None) == "email_delivery_unavailable"


def test_smtp_port_must_be_valid() -> None:
    with pytest.raises(ValidationError):
        Settings(_env_file=None, SMTP_PORT=70000)
