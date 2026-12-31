import { apiRequest, getStoredToken } from "@/lib/api/client";
import { API_CONFIG, isBackendConfigured } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type {
  BriefContent,
  BriefListResponse,
  BriefResponse,
  GenerateBriefInput,
  RevisionResponse,
  UpdateBriefInput,
} from "@/types/brief";

export function normalizeBriefContent(
  raw: Partial<BriefContent> | Record<string, unknown> | undefined,
): BriefContent {
  const c = (raw ?? {}) as Partial<BriefContent>;
  return {
    overview: typeof c.overview === "string" ? c.overview : "",
    problem_statement:
      typeof c.problem_statement === "string"
        ? c.problem_statement
        : "Not specified",
    objective: typeof c.objective === "string" ? c.objective : "Not specified",
    confirmed_requirements: Array.isArray(c.confirmed_requirements)
      ? c.confirmed_requirements
      : [],
    functional_requirements: Array.isArray(c.functional_requirements)
      ? c.functional_requirements
      : [],
    functional_scope: Array.isArray(c.functional_scope)
      ? c.functional_scope
      : [],
    non_functional_requirements: Array.isArray(c.non_functional_requirements)
      ? c.non_functional_requirements
      : [],
    user_roles: Array.isArray(c.user_roles) ? c.user_roles : [],
    workflows: Array.isArray(c.workflows) ? c.workflows : [],
    technical_requirements: Array.isArray(c.technical_requirements)
      ? c.technical_requirements
      : [],
    acceptance_criteria: Array.isArray(c.acceptance_criteria)
      ? c.acceptance_criteria
      : [],
    deliverables: Array.isArray(c.deliverables) ? c.deliverables : [],
    constraints: Array.isArray(c.constraints) ? c.constraints : [],
    dependencies: Array.isArray(c.dependencies) ? c.dependencies : [],
    unresolved_questions: Array.isArray(c.unresolved_questions)
      ? c.unresolved_questions
      : [],
    open_questions: Array.isArray(c.open_questions) ? c.open_questions : [],
    unresolved_issues: Array.isArray(c.unresolved_issues)
      ? c.unresolved_issues
      : [],
    assumptions_requiring_confirmation: Array.isArray(
      c.assumptions_requiring_confirmation,
    )
      ? c.assumptions_requiring_confirmation
      : [],
    to_be_confirmed: Array.isArray(c.to_be_confirmed)
      ? c.to_be_confirmed
      : [],
    items_requiring_client_confirmation: Array.isArray(
      c.items_requiring_client_confirmation,
    )
      ? c.items_requiring_client_confirmation
      : [],
    source_metadata:
      c.source_metadata && typeof c.source_metadata === "object"
        ? c.source_metadata
        : {},
  };
}

function normalizeBriefResponse(raw: BriefResponse): BriefResponse {
  return {
    ...raw,
    content: normalizeBriefContent(raw.content),
  };
}

export const briefsService = {
  async generateBrief(
    input: GenerateBriefInput,
  ): Promise<ApiResult<BriefResponse>> {
    const body: Record<string, string> = { project_id: input.projectId };
    if (input.requestId) body.request_id = input.requestId;
    if (input.analysisId) body.analysis_id = input.analysisId;

    const res = await apiRequest<BriefResponse>(
      API_CONFIG.endpoints.briefsGenerate,
      {
        method: "POST",
        body,
      },
    );
    if (!res.ok) return res;
    return { ...res, data: normalizeBriefResponse(res.data) };
  },

  async listProjectBriefs(
    projectId: string,
  ): Promise<ApiResult<BriefListResponse>> {
    const res = await apiRequest<BriefListResponse>(
      API_CONFIG.endpoints.projectBriefs(projectId),
      { method: "GET" },
    );
    if (!res.ok) return res;
    return {
      ...res,
      data: {
        items: res.data.items.map(normalizeBriefResponse),
        total: res.data.total,
      },
    };
  },

  async getBrief(briefId: string): Promise<ApiResult<BriefResponse>> {
    const res = await apiRequest<BriefResponse>(
      API_CONFIG.endpoints.briefById(briefId),
      { method: "GET" },
    );
    if (!res.ok) return res;
    return { ...res, data: normalizeBriefResponse(res.data) };
  },

  async updateBrief(
    briefId: string,
    input: UpdateBriefInput,
  ): Promise<ApiResult<BriefResponse>> {
    const trimmedDesc = input.changeDescription?.trim() ?? "";
    const res = await apiRequest<BriefResponse>(
      API_CONFIG.endpoints.briefById(briefId),
      {
        method: "PATCH",
        body: {
          content: input.content,
          change_description: trimmedDesc.length > 0 ? trimmedDesc : null,
        },
      },
    );
    if (!res.ok) return res;
    return { ...res, data: normalizeBriefResponse(res.data) };
  },

  async listRevisions(briefId: string): Promise<ApiResult<RevisionResponse[]>> {
    return apiRequest<RevisionResponse[]>(
      API_CONFIG.endpoints.briefRevisions(briefId),
      { method: "GET" },
    );
  },

  async exportBriefPdf(
    briefId: string,
  ): Promise<ApiResult<{ blob: Blob; filename: string }>> {
    if (!isBackendConfigured()) {
      return {
        ok: false,
        error: {
          status: 0,
          code: "BACKEND_UNCONFIGURED",
          message: "Backend API URL is not configured.",
        },
      };
    }

    const headers = new Headers();
    headers.set("Accept", "application/pdf, application/json");
    const token = getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);

    try {
      const url = `${API_CONFIG.baseUrl}${API_CONFIG.endpoints.briefExport(briefId)}`;
      const response = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers,
        signal: controller.signal,
      });

      if (!response.ok) {
        const parsed = await response.json().catch(() => null);
        const msg =
          parsed?.error?.message ??
          parsed?.detail ??
          `PDF export failed with status ${response.status}.`;
        return {
          ok: false,
          error: {
            status: response.status,
            code: response.status === 401 || response.status === 403 ? "UNAUTHORIZED" : "SERVER_ERROR",
            backendCode: parsed?.error?.code,
            message: String(msg),
          },
        };
      }

      const blob = await response.blob();
      const disposition = response.headers.get("content-disposition") ?? "";
      const match = /filename="?([^";\n]+)"?/i.exec(disposition);
      const filename = match?.[1]?.trim() || `briefgenix-${briefId.slice(0, 8)}.pdf`;

      return {
        ok: true,
        status: response.status,
        data: { blob, filename },
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return {
          ok: false,
          error: {
            status: 408,
            code: "TIMEOUT",
            message: "Timed out while exporting PDF from backend.",
          },
        };
      }
      return {
        ok: false,
        error: {
          status: 0,
          code: "NETWORK_ERROR",
          message: "Unable to reach the backend server while exporting PDF.",
        },
      };
    } finally {
      clearTimeout(timer);
    }
  },
};
