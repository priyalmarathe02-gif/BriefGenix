"""Shared Pydantic v2 schema primitives and validators."""

from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ErrorDetail(BaseModel):
    """Structured error object returned by all error responses."""

    model_config = ConfigDict(extra="forbid")

    code: str
    message: str
    details: Any = None


class ErrorResponse(BaseModel):
    """Standardized API error envelope."""

    model_config = ConfigDict(extra="forbid")

    error: ErrorDetail


class MessageResponse(BaseModel):
    """Simple confirmation message response."""

    model_config = ConfigDict(extra="forbid")

    message: str


def validate_uuid_str(value: str) -> str:
    """Validate that a string is a well-formed UUID and return canonical lowercase form."""
    parsed = UUID(value)
    return str(parsed)
