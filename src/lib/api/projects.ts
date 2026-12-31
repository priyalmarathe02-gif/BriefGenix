import { apiRequest } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type {
  BackendClientRequestListResponse,
  BackendProject,
  BackendProjectListResponse,
  CreateProjectInput,
  ProjectWorkspaceData,
} from "@/types/project";

export const projectsService = {
  async checkHealth(): Promise<
    ApiResult<{
      status: string;
      service: string;
      version: string;
      environment: string;
    }>
  > {
    return apiRequest(API_CONFIG.endpoints.health, {
      method: "GET",
      requireAuthToken: false,
    });
  },

  async listProjects(): Promise<ApiResult<BackendProjectListResponse>> {
    return apiRequest<BackendProjectListResponse>(
      API_CONFIG.endpoints.projects,
      {
        method: "GET",
      },
    );
  },

  async getProject(
    projectId: string,
  ): Promise<ApiResult<ProjectWorkspaceData>> {
    const projectUrl = API_CONFIG.endpoints.projectById(projectId);
    const requestsUrl = `${projectUrl}/requests`;

    const [projectRes, requestsRes] = await Promise.all([
      apiRequest<BackendProject>(projectUrl, { method: "GET" }),
      apiRequest<BackendClientRequestListResponse>(requestsUrl, {
        method: "GET",
      }),
    ]);

    if (!projectRes.ok) return projectRes;

    const requests = requestsRes.ok ? requestsRes.data.items : [];
    const requestsTotal = requestsRes.ok
      ? requestsRes.data.total
      : requests.length;

    return {
      ok: true,
      status: projectRes.status,
      data: {
        id: projectRes.data.id,
        name: projectRes.data.name,
        description: projectRes.data.description,
        createdAt: projectRes.data.created_at,
        updatedAt: projectRes.data.updated_at,
        requests,
        requestsTotal,
      },
    };
  },

  async createProject(
    payload: CreateProjectInput,
  ): Promise<ApiResult<BackendProject>> {
    const trimmedDesc = payload.description?.trim() ?? "";
    return apiRequest<BackendProject>(API_CONFIG.endpoints.projects, {
      method: "POST",
      body: {
        name: payload.name.trim(),
        description: trimmedDesc.length > 0 ? trimmedDesc : null,
      },
    });
  },

  async deleteProject(projectId: string): Promise<ApiResult<null>> {
    const result = await apiRequest<unknown>(
      API_CONFIG.endpoints.projectById(projectId),
      { method: "DELETE" },
    );

    if (!result.ok) return result;

    return {
      ok: true,
      status: result.status,
      data: null,
    };
  },
};
