import { apiRequest } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type {
  BackendClientRequest,
  BackendClientRequestListResponse,
} from "@/types/project";

export const requestsService = {
  /**
   * Submit an original client request verbatim (no trimming or normalization).
   */
  async submitProjectRequest(
    projectId: string,
    originalText: string,
  ): Promise<ApiResult<BackendClientRequest>> {
    return apiRequest<BackendClientRequest>(
      API_CONFIG.endpoints.projectRequests(projectId),
      {
        method: "POST",
        body: {
          original_text: originalText,
        },
      },
    );
  },

  async listProjectRequests(
    projectId: string,
  ): Promise<ApiResult<BackendClientRequestListResponse>> {
    return apiRequest<BackendClientRequestListResponse>(
      API_CONFIG.endpoints.projectRequests(projectId),
      {
        method: "GET",
      },
    );
  },

  async getRequest(requestId: string): Promise<ApiResult<BackendClientRequest>> {
    return apiRequest<BackendClientRequest>(
      API_CONFIG.endpoints.requestById(requestId),
      {
        method: "GET",
      },
    );
  },
};
