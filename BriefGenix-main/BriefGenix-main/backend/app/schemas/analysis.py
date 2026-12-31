"""Pydantic v2 schemas for analysis, requirements, evidence, issues, and questions."""

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import (
    EvidenceType,
    IssueStatus,
    IssueType,
    PriorityLevel,
    QuestionStatus,
    RequirementClassification,
    ReviewStatus,
)


class EvidenceCreate(BaseModel):
    """Evidence quotation linked to a requirement."""

    model_config = ConfigDict(extra="forbid")

    source_quote: str = Field(..., min_length=1)
    source_reference: str | None = Field(default=None, max_length=255)
    evidence_type: EvidenceType = EvidenceType.DIRECT_QUOTE


class EvidenceResponse(BaseModel):
    """Serialized supporting evidence record."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    requirement_id: str
    source_quote: str
    source_reference: str | None
    evidence_type: EvidenceType
    created_at: datetime


class RequirementCreate(BaseModel):
    """Extracted requirement item produced during analysis."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    description: str = Field(..., min_length=1)
    classification: RequirementClassification
    review_status: ReviewStatus = ReviewStatus.AI_SUGGESTED
    evidence: list[EvidenceCreate] = Field(default_factory=list)


class RequirementUpdate(BaseModel):
    """Payload to review or update an extracted requirement.

    Developer review updates cannot set `review_status` to `client_confirmed`;
    use `POST /api/requirements/{requirement_id}/client-confirmation` instead.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    description: str | None = Field(default=None, min_length=1)
    classification: RequirementClassification | None = None
    review_status: ReviewStatus | None = None


class ClientConfirmationRequest(BaseModel):
    """Explicit record of a client confirmation event (no-login MVP).

    Records the stated source and confirmation note without claiming
    authenticated client identity.
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    confirmation_source: str = Field(
        ...,
        min_length=1,
        max_length=200,
        description="Where the client confirmation was received (e.g. 'email thread 2026-12-29').",
    )
    confirmation_note: str = Field(
        ...,
        min_length=1,
        max_length=2000,
        description="Summary of what the client explicitly confirmed.",
    )


class RequirementResponse(BaseModel):
    """Serialized requirement with linked evidence."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    request_id: str
    description: str
    classification: RequirementClassification
    review_status: ReviewStatus
    evidence: list[EvidenceResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class IssueCreate(BaseModel):
    """Issue identified during request analysis."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    issue_type: IssueType
    description: str = Field(..., min_length=1)
    severity: PriorityLevel = PriorityLevel.MEDIUM
    status: IssueStatus = IssueStatus.OPEN


class IssueUpdate(BaseModel):
    """Payload to update an issue's status, severity, or description."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    description: str | None = Field(default=None, min_length=1)
    severity: PriorityLevel | None = None
    status: IssueStatus | None = None


class IssueResponse(BaseModel):
    """Serialized issue record."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    project_id: str
    request_id: str
    issue_type: IssueType
    description: str
    severity: PriorityLevel
    status: IssueStatus
    created_at: datetime
    updated_at: datetime


class QuestionCreate(BaseModel):
    """Clarification question produced during request analysis."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    question_text: str = Field(..., min_length=1)
    priority: PriorityLevel = PriorityLevel.MEDIUM
    status: QuestionStatus = QuestionStatus.OPEN
    requirement_id: str | None = None
    issue_id: str | None = None


class QuestionUpdate(BaseModel):
    """Payload to update a clarification question."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    question_text: str | None = Field(default=None, min_length=1)
    priority: PriorityLevel | None = None
    status: QuestionStatus | None = None


class QuestionResponse(BaseModel):
    """Serialized clarification question."""

    model_config = ConfigDict(from_attributes=True)

    id: str
    request_id: str
    requirement_id: str | None
    issue_id: str | None
    question_text: str
    priority: PriorityLevel
    status: QuestionStatus
    created_at: datetime
    updated_at: datetime


# ---------------------------------------------------------------------------
# Strict AI provider output contract (validated before persistence)
# ---------------------------------------------------------------------------


class AIEvidenceItem(BaseModel):
    """Single evidence quotation returned by an AI provider adapter.

    `source_quote` is intentionally NOT whitespace-stripped so substring
    verification against the original client request stays exact.
    """

    model_config = ConfigDict(extra="forbid")

    source_quote: str = Field(..., min_length=1)
    source_reference: str | None = Field(default=None, max_length=255)
    evidence_type: EvidenceType = EvidenceType.DIRECT_QUOTE


class AIRequirementItem(BaseModel):
    """Single requirement returned by an AI provider adapter."""

    model_config = ConfigDict(extra="forbid")

    ref_id: str | None = Field(default=None, min_length=1, max_length=64)
    description: str = Field(..., min_length=1)
    classification: RequirementClassification
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    metadata: dict[str, Any] = Field(default_factory=dict)
    evidence: list[AIEvidenceItem] = Field(default_factory=list)


class AIIssueItem(BaseModel):
    """Single ambiguity, conflict, or assumption returned by an AI provider."""

    model_config = ConfigDict(extra="forbid")

    ref_id: str | None = Field(default=None, min_length=1, max_length=64)
    issue_type: IssueType
    description: str = Field(..., min_length=1)
    severity: PriorityLevel = PriorityLevel.MEDIUM
    requirement_ref_id: str | None = Field(default=None, min_length=1, max_length=64)


class AIQuestionItem(BaseModel):
    """Single clarification question returned by an AI provider."""

    model_config = ConfigDict(extra="forbid")

    question_text: str = Field(..., min_length=1)
    priority: PriorityLevel = PriorityLevel.MEDIUM
    status: QuestionStatus = QuestionStatus.OPEN
    requirement_ref_id: str | None = Field(default=None, min_length=1, max_length=64)
    issue_ref_id: str | None = Field(default=None, min_length=1, max_length=64)


class AIAnalysisPayload(BaseModel):
    """Validated structured payload returned by any `AIProvider` implementation."""

    model_config = ConfigDict(extra="forbid")

    requirements: list[AIRequirementItem] = Field(default_factory=list)
    issues: list[AIIssueItem] = Field(default_factory=list)
    questions: list[AIQuestionItem] = Field(default_factory=list)


# ---------------------------------------------------------------------------
# Analysis endpoint request & response schemas
# ---------------------------------------------------------------------------


class AnalysisRequest(BaseModel):
    """Payload for POST /api/analyze targeting an existing saved client request."""

    model_config = ConfigDict(extra="forbid")

    request_id: UUID = Field(..., description="UUID of an existing saved client request.")


class AnalysisResponse(BaseModel):
    """Full structured analysis result returned for an analysis run."""

    model_config = ConfigDict(extra="forbid")

    analysis_id: str = Field(..., description="UUID of the persisted analysis run.")
    request_id: str | None = Field(default=None, description="UUID of the analyzed client request.")
    project_id: str
    request_version: int
    provider: str | None = None
    original_text: str
    status: Literal["pending", "completed", "partial", "failed"] = "completed"
    requirements: list[RequirementResponse] = Field(default_factory=list)
    issues: list[IssueResponse] = Field(default_factory=list)
    questions: list[QuestionResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime | None = None
