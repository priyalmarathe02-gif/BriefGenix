"""Enumerations for BriefGenix database models."""

from enum import StrEnum


class RequirementClassification(StrEnum):
    """Classification of an extracted requirement against client evidence."""

    CONFIRMED = "Confirmed"
    UNCLEAR = "Unclear"
    MISSING = "Missing"


class ReviewStatus(StrEnum):
    """Explicit review state distinguishing AI output, developer review, and client confirmation."""

    AI_SUGGESTED = "ai_suggested"
    NEEDS_CLARIFICATION = "needs_clarification"
    DEVELOPER_APPROVED = "developer_approved"
    DEVELOPER_REJECTED = "developer_rejected"
    CLIENT_CONFIRMED = "client_confirmed"
    RESOLVED = "resolved"


class EvidenceType(StrEnum):
    """Type of supporting evidence linked to a requirement."""

    DIRECT_QUOTE = "direct_quote"
    PARTIAL_QUOTE = "partial_quote"
    CLIENT_CLARIFICATION = "client_clarification"


class IssueType(StrEnum):
    """Category of issue identified in a client request."""

    AMBIGUITY = "ambiguity"
    CONFLICT = "conflict"
    ASSUMPTION = "assumption"


class PriorityLevel(StrEnum):
    """Priority or severity level for issues and clarification questions."""

    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class IssueStatus(StrEnum):
    """Resolution lifecycle for an identified issue."""

    OPEN = "open"
    IN_REVIEW = "in_review"
    RESOLVED = "resolved"
    DISMISSED = "dismissed"


class QuestionStatus(StrEnum):
    """Lifecycle status for a clarification question."""

    OPEN = "open"
    ASKED = "asked"
    ANSWERED = "answered"
    DISMISSED = "dismissed"


class AnalysisStatus(StrEnum):
    """Execution status of an analysis run."""

    PENDING = "pending"
    COMPLETED = "completed"
    FAILED = "failed"
