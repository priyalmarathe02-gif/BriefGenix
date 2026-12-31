"""Service-layer logic for generating, retrieving, and editing structured project briefs."""

from datetime import datetime, timezone
from typing import Any

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.exceptions import AppError, NotFoundError
from app.models.entities import (
    AnalysisRun,
    Brief,
    ClientRequest,
    Project,
    Requirement,
    Revision,
)
from app.models.enums import (
    AnalysisStatus,
    IssueStatus,
    IssueType,
    QuestionStatus,
    RequirementClassification,
    ReviewStatus,
)
from app.schemas.brief import (
    BriefContent,
    BriefGenerateRequest,
    BriefListResponse,
    BriefResponse,
    BriefUpdateRequest,
    RevisionResponse,
)


def _as_utc(dt: datetime) -> datetime:
    """Attach UTC timezone when SQLite returns naive datetime values."""
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _serialize_brief(brief: Brief) -> BriefResponse:
    return BriefResponse(
        id=brief.id,
        project_id=brief.project_id,
        content=brief.content,
        version=brief.version,
        created_at=_as_utc(brief.created_at),
        updated_at=_as_utc(brief.updated_at),
    )


def _resolve_analysis_run(
    db: Session,
    *,
    project_id: str,
    request_id: str | None,
    analysis_id: str | None,
) -> tuple[Project, ClientRequest, AnalysisRun]:
    """Validate project, request, and analysis relationships before building a brief."""
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError(f"Project '{project_id}' was not found.")

    base_opts = (
        selectinload(AnalysisRun.request),
        selectinload(AnalysisRun.requirements).selectinload(Requirement.evidence_items),
        selectinload(AnalysisRun.issues),
        selectinload(AnalysisRun.questions),
    )

    if analysis_id is not None:
        run = db.scalars(select(AnalysisRun).where(AnalysisRun.id == analysis_id).options(*base_opts)).first()
        if run is None:
            raise NotFoundError(f"Analysis '{analysis_id}' was not found.")
        if run.request.project_id != project_id:
            raise AppError(
                "Analysis does not belong to the specified project.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="invalid_reference",
            )
        if request_id is not None and run.request_id != request_id:
            raise AppError(
                "Analysis does not belong to the specified client request.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="invalid_reference",
            )
        if run.status != AnalysisStatus.COMPLETED:
            raise AppError(
                "Brief generation requires a completed analysis run.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="analysis_not_completed",
            )
        return project, run.request, run

    target_request: ClientRequest | None
    if request_id is not None:
        target_request = db.get(ClientRequest, request_id)
        if target_request is None:
            raise NotFoundError(f"Request '{request_id}' was not found.")
        if target_request.project_id != project_id:
            raise AppError(
                "Client request does not belong to the specified project.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="invalid_reference",
            )
    else:
        target_request = db.scalars(
            select(ClientRequest)
            .where(ClientRequest.project_id == project_id)
            .order_by(ClientRequest.version.desc())
        ).first()
        if target_request is None:
            raise AppError(
                "Project has no submitted client requests to generate a brief from.",
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                code="request_required",
            )

    run = db.scalars(
        select(AnalysisRun)
        .where(
            AnalysisRun.request_id == target_request.id,
            AnalysisRun.status == AnalysisStatus.COMPLETED,
        )
        .order_by(AnalysisRun.created_at.desc())
        .options(*base_opts)
    ).first()
    if run is None:
        raise AppError(
            "No completed analysis run exists for the specified request.",
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="analysis_required",
        )
    return project, target_request, run


def _build_brief_content(
    project: Project,
    client_req: ClientRequest,
    run: AnalysisRun,
) -> dict[str, Any]:
    """Build deterministic, evidence-backed brief content without inventing missing facts."""
    confirmed_requirements: list[str] = []
    functional_requirements: list[dict[str, Any]] = []
    functional_scope: list[str] = []
    to_be_confirmed: list[str] = []
    items_requiring_client_confirmation: list[dict[str, Any]] = []

    for req in run.requirements:
        if req.review_status == ReviewStatus.DEVELOPER_REJECTED:
            continue

        evidence_list = [
            {
                "id": ev.id,
                "source_quote": ev.source_quote,
                "source_reference": ev.source_reference,
                "evidence_type": ev.evidence_type.value,
            }
            for ev in req.evidence_items
        ]
        req_entry = {
            "id": req.id,
            "description": req.description,
            "classification": req.classification.value,
            "review_status": req.review_status.value,
            "is_client_confirmed": req.review_status == ReviewStatus.CLIENT_CONFIRMED,
            "evidence": evidence_list,
        }
        functional_requirements.append(req_entry)

        if req.classification == RequirementClassification.CONFIRMED and req.evidence_items:
            confirmed_requirements.append(req.description)
            functional_scope.append(req.description)
        else:
            to_be_confirmed.append(f"[{req.classification.value}] {req.description}")

        if req.review_status != ReviewStatus.CLIENT_CONFIRMED:
            items_requiring_client_confirmation.append(
                {
                    "requirement_id": req.id,
                    "description": req.description,
                    "classification": req.classification.value,
                    "review_status": req.review_status.value,
                }
            )

    unresolved_issues: list[dict[str, Any]] = []
    assumptions: list[str] = []

    for issue in run.issues:
        if issue.status == IssueStatus.DISMISSED:
            continue
        if issue.issue_type == IssueType.ASSUMPTION:
            label = f"[Assumption - {issue.status.value}] {issue.description}"
            assumptions.append(label)
            if issue.status != IssueStatus.RESOLVED:
                to_be_confirmed.append(label)
        elif issue.status != IssueStatus.RESOLVED:
            unresolved_issues.append(
                {
                    "id": issue.id,
                    "issue_type": issue.issue_type.value,
                    "description": issue.description,
                    "severity": issue.severity.value,
                    "status": issue.status.value,
                }
            )
            to_be_confirmed.append(f"[{issue.issue_type.value}] {issue.description}")

    unresolved_questions: list[str] = []
    open_questions: list[dict[str, Any]] = []

    for q in run.questions:
        if q.status in {QuestionStatus.ANSWERED, QuestionStatus.DISMISSED}:
            continue
        unresolved_questions.append(q.question_text)
        open_questions.append(
            {
                "id": q.id,
                "question_text": q.question_text,
                "priority": q.priority.value,
                "status": q.status.value,
                "requirement_id": q.requirement_id,
                "issue_id": q.issue_id,
            }
        )

    overview = project.description.strip() if project.description and project.description.strip() else "Not specified"

    content = BriefContent(
        overview=overview,
        problem_statement="Not specified",
        objective="Not specified",
        confirmed_requirements=confirmed_requirements,
        functional_requirements=functional_requirements,
        functional_scope=functional_scope,
        non_functional_requirements=[],
        user_roles=[],
        workflows=[],
        technical_requirements=[],
        acceptance_criteria=[],
        deliverables=[],
        constraints=[],
        dependencies=[],
        unresolved_questions=unresolved_questions,
        open_questions=open_questions,
        unresolved_issues=unresolved_issues,
        assumptions_requiring_confirmation=assumptions,
        to_be_confirmed=to_be_confirmed,
        items_requiring_client_confirmation=items_requiring_client_confirmation,
        source_metadata={
            "project_id": project.id,
            "project_name": project.name,
            "request_id": client_req.id,
            "request_version": client_req.version,
            "original_request_text": client_req.original_text,
            "analysis_id": run.id,
            "provider": run.provider,
            "origin": "generated",
            "generated_at": datetime.now(timezone.utc).isoformat(),
        },
    )
    return content.model_dump()


def generate_project_brief(
    db: Session,
    *,
    payload: BriefGenerateRequest,
) -> BriefResponse:
    """Generate and persist a structured project brief with an initial revision snapshot."""
    project, client_req, run = _resolve_analysis_run(
        db,
        project_id=str(payload.project_id),
        request_id=str(payload.request_id) if payload.request_id is not None else None,
        analysis_id=str(payload.analysis_id) if payload.analysis_id is not None else None,
    )

    content = _build_brief_content(project, client_req, run)
    current_max_version = db.scalar(
        select(func.max(Brief.version)).where(Brief.project_id == project.id)
    )
    next_version = (current_max_version or 0) + 1

    try:
        brief = Brief(
            project_id=project.id,
            content=content,
            version=next_version,
        )
        db.add(brief)
        db.flush()

        revision = Revision(
            brief_id=brief.id,
            content_snapshot=content,
            change_description="Initial generated brief",
        )
        db.add(revision)
        db.commit()
        db.refresh(brief)
    except Exception:
        db.rollback()
        raise

    return _serialize_brief(brief)


def list_project_briefs(db: Session, *, project_id: str) -> BriefListResponse:
    """List all saved brief versions for a project ordered newest version first."""
    project = db.get(Project, project_id)
    if project is None:
        raise NotFoundError(f"Project '{project_id}' was not found.")
    rows = list(
        db.scalars(
            select(Brief)
            .where(Brief.project_id == project_id)
            .order_by(Brief.version.desc(), Brief.created_at.desc())
        ).all()
    )
    items = [_serialize_brief(row) for row in rows]
    return BriefListResponse(items=items, total=len(items))


def list_brief_revisions(db: Session, *, brief_id: str) -> list[RevisionResponse]:
    """List revision snapshots for a saved project brief ordered newest first."""
    brief = db.get(Brief, brief_id)
    if brief is None:
        raise NotFoundError(f"Brief '{brief_id}' was not found.")
    rows = list(
        db.scalars(
            select(Revision)
            .where(Revision.brief_id == brief_id)
            .order_by(Revision.created_at.desc())
        ).all()
    )
    return [RevisionResponse.model_validate(row) for row in rows]


def get_project_brief(db: Session, *, brief_id: str) -> BriefResponse:
    """Retrieve a persisted project brief by its UUID."""
    brief = db.get(Brief, brief_id)
    if brief is None:
        raise NotFoundError(f"Brief '{brief_id}' was not found.")
    return _serialize_brief(brief)


def update_project_brief(
    db: Session,
    *,
    brief_id: str,
    payload: BriefUpdateRequest,
) -> BriefResponse:
    """Edit a saved project brief while recording a Revision snapshot.

    Never modifies original requests, analysis runs, requirements, or evidence.
    """
    brief = db.get(Brief, brief_id)
    if brief is None:
        raise NotFoundError(f"Brief '{brief_id}' was not found.")

    previous_meta = dict(brief.content.get("source_metadata", {})) if isinstance(brief.content, dict) else {}
    updated_content = payload.content.model_dump()
    updated_meta = dict(updated_content.get("source_metadata", {}))
    # Preserve authoritative source references and mark content explicitly as human-edited.
    for key in (
        "project_id",
        "project_name",
        "request_id",
        "request_version",
        "original_request_text",
        "analysis_id",
        "provider",
        "generated_at",
    ):
        if key in previous_meta:
            updated_meta[key] = previous_meta[key]
    updated_meta["origin"] = "human_edited"
    updated_meta["edited_at"] = datetime.now(timezone.utc).isoformat()
    updated_content["source_metadata"] = updated_meta

    try:
        brief.content = updated_content
        revision = Revision(
            brief_id=brief.id,
            content_snapshot=updated_content,
            change_description=payload.change_description or "Human brief edit",
        )
        db.add(revision)
        db.commit()
        db.refresh(brief)
    except Exception:
        db.rollback()
        raise

    return _serialize_brief(brief)
