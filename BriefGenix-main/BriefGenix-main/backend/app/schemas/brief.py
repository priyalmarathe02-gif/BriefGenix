"""Pydantic v2 schemas for structured project briefs and revisions."""

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class BriefContent(BaseModel):
    """Structured sections of a generated or edited BriefGenix project brief."""

    model_config = ConfigDict(extra="forbid")

    overview: str = ""
    problem_statement: str = "Not specified"
    objective: str = "Not specified"
    confirmed_requirements: list[str] = Field(default_factory=list)
    functional_requirements: list[dict[str, Any]] = Field(default_factory=list)
    functional_scope: list[str] = Field(default_factory=list)
    non_functional_requirements: list[str] = Field(default_factory=list)
    user_roles: list[str] = Field(default_factory=list)
    workflows: list[str] = Field(default_factory=list)
    technical_requirements: list[str] = Field(default_factory=list)
    acceptance_criteria: list[str] = Field(default_factory=list)
    deliverables: list[str] = Field(default_factory=list)
    constraints: list[str] = Field(default_factory=list)
    dependencies: list[str] = Field(default_factory=list)
    unresolved_questions: list[str] = Field(default_factory=list)
    open_questions: list[dict[str, Any]] = Field(default_factory=list)
    unresolved_issues: list[dict[str, Any]] = Field(default_factory=list)
    assumptions_requiring_confirmation: list[str] = Field(default_factory=list)
    to_be_confirmed: list[str] = Field(default_factory=list)
    items_requiring_client_confirmation: list[dict[str, Any]] = Field(default_factory=list)
    source_metadata: dict[str, Any] = Field(default_factory=dict)


class BriefGenerateRequest(BaseModel):
    """Payload to generate a structured project brief from persisted analysis."""

    model_config = ConfigDict(extra="forbid")

    project_id: UUID
    request_id: UUID | None = None
    analysis_id: UUID | None = None


class BriefUpdateRequest(BaseModel):
    """Payload to edit an existing project brief."""

    model_config = ConfigDict(extra="forbid")

    content: BriefContent
    change_description: str | None = Field(default=None, max_length=500)


class BriefResponse(BaseModel):
    """Serialized project brief."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    content: dict[str, Any]
    version: int
    created_at: datetime
    updated_at: datetime


class BriefListResponse(BaseModel):
    """List of saved project brief versions."""

    items: list[BriefResponse]
    total: int


class RevisionResponse(BaseModel):
    """Serialized brief revision snapshot."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    brief_id: str
    content_snapshot: dict[str, Any]
    change_description: str | None
    created_at: datetime
