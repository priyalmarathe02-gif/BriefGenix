export type RequirementConfidence = "confirmed" | "unclear" | "missing";

/** Exact ProjectResponse shape returned by BriefGenix FastAPI backend. */
export interface BackendProject {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

/** Exact ProjectListResponse shape returned by GET /api/projects. */
export interface BackendProjectListResponse {
  items: BackendProject[];
  total: number;
}

/** Exact ClientRequestResponse shape returned by GET /api/projects/{id}/requests. */
export interface BackendClientRequest {
  id: string;
  project_id: string;
  original_text: string;
  version: number;
  created_at: string;
}

/** Exact ClientRequestListResponse shape returned by GET /api/projects/{id}/requests. */
export interface BackendClientRequestListResponse {
  items: BackendClientRequest[];
  total: number;
}

/** Exact ProjectCreate payload accepted by POST /api/projects (extra="forbid"). */
export interface CreateProjectInput {
  name: string;
  description: string | null;
}

export interface ProjectWorkspaceData {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  requests: BackendClientRequest[];
  requestsTotal: number;
}
