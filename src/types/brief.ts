import type {
  BackendClassification,
  EvidenceType,
  IssueType,
  PriorityLevel,
  QuestionStatus,
  ReviewStatus,
} from "@/types/analysis";

export interface BriefEvidenceItem {
  id: string;
  source_quote: string;
  source_reference: string | null;
  evidence_type: EvidenceType;
}

export interface BriefFunctionalRequirement {
  id: string;
  description: string;
  classification: BackendClassification;
  review_status: ReviewStatus;
  is_client_confirmed: boolean;
  evidence: BriefEvidenceItem[];
}

export interface BriefOpenQuestion {
  id: string;
  question_text: string;
  priority: PriorityLevel;
  status: QuestionStatus;
  requirement_id?: string | null;
  issue_id?: string | null;
}

export interface BriefUnresolvedIssue {
  id: string;
  issue_type: IssueType;
  description: string;
  severity: PriorityLevel;
  status: string;
}

export interface BriefConfirmRequirementItem {
  requirement_id: string;
  description: string;
  classification: BackendClassification;
  review_status: ReviewStatus;
}

export interface BriefSourceMetadata {
  project_id?: string;
  project_name?: string;
  request_id?: string;
  request_version?: number;
  original_request_text?: string;
  analysis_id?: string;
  provider?: string;
  origin?: "generated" | "human_edited" | string;
  generated_at?: string;
  edited_at?: string;
}

export interface BriefContent {
  overview: string;
  problem_statement: string;
  objective: string;
  confirmed_requirements: string[];
  functional_requirements: BriefFunctionalRequirement[];
  functional_scope: string[];
  non_functional_requirements: string[];
  user_roles: string[];
  workflows: string[];
  technical_requirements: string[];
  acceptance_criteria: string[];
  deliverables: string[];
  constraints: string[];
  dependencies: string[];
  unresolved_questions: string[];
  open_questions: BriefOpenQuestion[];
  unresolved_issues: BriefUnresolvedIssue[];
  assumptions_requiring_confirmation: string[];
  to_be_confirmed: string[];
  items_requiring_client_confirmation: BriefConfirmRequirementItem[];
  source_metadata: BriefSourceMetadata;
}

export interface BriefResponse {
  id: string;
  project_id: string;
  content: BriefContent;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface BriefListResponse {
  items: BriefResponse[];
  total: number;
}

export interface RevisionResponse {
  id: string;
  brief_id: string;
  content_snapshot: BriefContent;
  change_description: string | null;
  created_at: string;
}

export interface GenerateBriefInput {
  projectId: string;
  requestId?: string;
  analysisId?: string;
}

export interface UpdateBriefInput {
  content: BriefContent;
  changeDescription?: string | null;
}
