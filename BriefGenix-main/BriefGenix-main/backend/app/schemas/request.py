"""Pydantic v2 schemas for original client requests."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ClientRequestBody(BaseModel):
    """Payload to submit an original client request under a project path parameter."""

    model_config = ConfigDict(extra="forbid")

    original_text: str = Field(
        ...,
        min_length=1,
        description="Verbatim client request text. Preserved without modification.",
    )

    @field_validator("original_text")
    @classmethod
    def reject_blank_request(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Client request text cannot be empty or whitespace only.")
        return value


class ClientRequestCreate(ClientRequestBody):
    """Payload to submit an original client request including project_id."""

    project_id: str = Field(..., min_length=1, max_length=36)


class ClientRequestResponse(BaseModel):
    """Serialized original client request."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    original_text: str
    version: int = Field(..., ge=1)
    created_at: datetime


class ClientRequestListResponse(BaseModel):
    """List of client requests belonging to a project."""

    items: list[ClientRequestResponse]
    total: int = Field(..., ge=0)
