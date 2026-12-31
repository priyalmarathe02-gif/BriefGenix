/** Exact enums mirroring BriefGenix-main/backend/app/models/enums.py */

export type BackendClassification = "Confirmed" | "Unclear" | "Missing";

export type ReviewStatus =
  | "ai_suggested"
  | "needs_clarification"
  | "developer_approved"
  | "developer_rejected"
  | "client_confirmed"
  | "resolved";

export type EvidenceType =
  | "direct_quote"
  | "partial_quote"
  | "client_clarification";

export type IssueType = "ambiguity" | "conflict" | "assumption";

export type PriorityLevel = "low" | "medium" | "high" | "critical";

export type IssueStatus = "open" | "in_review" | "resolved" | "dismissed";

export type QuestionStatus = "open" | "asked" | "answered" | "dismissed";

export type AnalysisRunStatus = "pending" | "completed" | "partial" | "failed";

export interface EvidenceResponse {
  id: string;
  requirement_id: string;
  source_quote: string;
  source_reference: string | null;
  evidence_type: EvidenceType;
  created_at: string;
}

export interface RequirementResponse {
  id: string;
  request_id: string;
  description: string;
  classification: BackendClassification;
  review_status: ReviewStatus;
  evidence: EvidenceResponse[];
  created_at: string;
  updated_at: string;
}

export interface IssueResponse {
  id: string;
  project_id: string;
  request_id: string;
  issue_type: IssueType;
  description: string;
  severity: PriorityLevel;
  status: IssueStatus;
  created_at: string;
  updated_at: string;
}

export interface QuestionResponse {
  id: string;
  request_id: string;
  requirement_id: string | null;
  issue_id: string | null;
  question_text: string;
  priority: PriorityLevel;
  status: QuestionStatus;
  created_at: string;
  updated_at: string;
}

export interface AnalysisResponse {
  analysis_id: string;
  request_id: string | null;
  project_id: string;
  request_version: number;
  provider: string | null;
  original_text: string;
  status: AnalysisRunStatus;
  requirements: RequirementResponse[];
  issues: IssueResponse[];
  questions: QuestionResponse[];
  created_at: string;
  updated_at: string | null;
}

export interface RequirementUpdatePayload {
  description?: string;
  classification?: BackendClassification;
  review_status?: Exclude<ReviewStatus, "client_confirmed">;
}

export interface ClientConfirmationPayload {
  confirmation_source: string;
  confirmation_note: string;
}

export interface IssueUpdatePayload {
  description?: string;
  severity?: PriorityLevel;
  status?: IssueStatus;
}

export interface QuestionUpdatePayload {
  question_text?: string;
  priority?: PriorityLevel;
  status?: QuestionStatus;
}

/** Exact transition maps matching backend/app/services/review_service.py */
export const ALLOWED_REVIEW_STATUS_TRANSITIONS: Record<
  ReviewStatus,
  Array<Exclude<ReviewStatus, "client_confirmed">>
> = {
  ai_suggested: [
    "needs_clarification",
    "developer_approved",
    "developer_rejected",
  ],
  needs_clarification: ["developer_approved", "developer_rejected"],
  developer_approved: [
    "needs_clarification",
    "developer_rejected",
    "resolved",
  ],
  developer_rejected: [
    "ai_suggested",
    "needs_clarification",
    "developer_approved",
  ],
  client_confirmed: ["resolved", "needs_clarification"],
  resolved: ["needs_clarification"],
};

export const CAN_CLIENT_CONFIRM_FROM: ReadonlySet<ReviewStatus> = new Set([
  "ai_suggested",
  "needs_clarification",
  "developer_approved",
]);

export const ALLOWED_ISSUE_STATUS_TRANSITIONS: Record<
  IssueStatus,
  IssueStatus[]
> = {
  open: ["in_review", "resolved", "dismissed"],
  in_review: ["open", "resolved", "dismissed"],
  resolved: ["open", "in_review"],
  dismissed: ["open", "in_review"],
};

export const ALLOWED_QUESTION_STATUS_TRANSITIONS: Record<
  QuestionStatus,
  QuestionStatus[]
> = {
  open: ["asked", "answered", "dismissed"],
  asked: ["open", "answered", "dismissed"],
  answered: ["open", "asked"],
  dismissed: ["open"],
};
