"""Pydantic v2 schemas for authentication, session state, and password recovery."""

from __future__ import annotations

import re
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

_EMAIL_PATTERN = re.compile(
    r"^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$"
)
_FULL_NAME_PATTERN = re.compile(r"^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ\s'-]{1,119}$")


def _normalize_and_validate_email(value: str) -> str:
    cleaned = value.strip().lower()
    if not cleaned or len(cleaned) > 254 or any(ch.isspace() for ch in cleaned):
        raise ValueError("Enter a valid email address.")
    if not _EMAIL_PATTERN.match(cleaned):
        raise ValueError("Enter a valid email address.")
    domain = cleaned.split("@", 1)[1]
    tld = domain.rsplit(".", 1)[-1]
    if len(tld) < 2:
        raise ValueError("Enter a valid email domain.")
    return cleaned


def _validate_strong_password(value: str) -> str:
    if not value or any(ch.isspace() for ch in value):
        raise ValueError("Password cannot be empty or contain spaces.")
    if len(value) < 8 or len(value) > 128:
        raise ValueError("Password must be between 8 and 128 characters.")
    if not any(ch.isupper() for ch in value):
        raise ValueError("Password must include at least one uppercase letter.")
    if not any(ch.islower() for ch in value):
        raise ValueError("Password must include at least one lowercase letter.")
    if not any(ch.isdigit() for ch in value):
        raise ValueError("Password must include at least one number.")
    if not any(not ch.isalnum() for ch in value):
        raise ValueError("Password must include at least one special character.")
    return value


class SignupRequest(BaseModel):
    """User registration request payload."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=8, max_length=128)
    accepted_terms: bool

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 2 or len(cleaned) > 120 or not _FULL_NAME_PATTERN.match(cleaned):
            raise ValueError("Full name must contain only letters, spaces, hyphens, or apostrophes.")
        return cleaned

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_and_validate_email(v)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        return _validate_strong_password(v)

    @field_validator("accepted_terms")
    @classmethod
    def validate_terms(cls, v: bool) -> bool:
        if v is not True:
            raise ValueError("Terms and conditions must be accepted.")
        return v


class LoginRequest(BaseModel):
    """User login request payload."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., max_length=254)
    password: str = Field(..., min_length=1, max_length=128)
    remember_me: bool = False

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_and_validate_email(v)

    @field_validator("password")
    @classmethod
    def validate_password(cls, v: str) -> str:
        if not v or any(ch.isspace() for ch in v):
            raise ValueError("Password cannot be empty or contain spaces.")
        return v


class ForgotPasswordRequest(BaseModel):
    """Password recovery request payload."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(..., max_length=254)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str) -> str:
        return _normalize_and_validate_email(v)


class ResetPasswordRequest(BaseModel):
    """Password reset completion payload."""

    model_config = ConfigDict(extra="forbid")

    token: str = Field(..., min_length=16, max_length=512)
    new_password: str = Field(..., min_length=8, max_length=128)

    @field_validator("token")
    @classmethod
    def validate_token(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 16:
            raise ValueError("Invalid reset token.")
        return cleaned

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, v: str) -> str:
        return _validate_strong_password(v)


class UserResponse(BaseModel):
    """Public authenticated user profile (never exposes password hashes or tokens)."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str
    created_at: datetime


class AuthSessionResponse(BaseModel):
    """Authenticated session response returned on signup/login."""

    user: UserResponse
    access_token: str
    token_type: str = "bearer"
    expires_at: datetime
    message: str


class ActionMessageResponse(BaseModel):
    """Simple confirmation payload with zero token leakage."""

    message: str
