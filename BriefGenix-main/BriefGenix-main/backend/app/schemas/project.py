"""Pydantic v2 request and response schemas for projects."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProjectCreate(BaseModel):
    """Payload to create a new project."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str = Field(..., min_length=1, max_length=200, description="Project display name.")
    description: str | None = Field(
        default=None,
        max_length=2000,
        description="Optional short summary of the project.",
    )

    @field_validator("description")
    @classmethod
    def empty_description_to_none(cls, value: str | None) -> str | None:
        if value is None or value == "":
            return None
        return value


class ProjectUpdate(BaseModel):
    """Payload to update an existing project."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = Field(default=None, max_length=2000)


class ProjectResponse(BaseModel):
    """Serialized project returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime


class ProjectListResponse(BaseModel):
    """Paginated/counted list of projects."""

    items: list[ProjectResponse]
    total: int = Field(..., ge=0)
