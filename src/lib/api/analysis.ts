import { apiRequest } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type { AnalysisResponse } from "@/types/analysis";

export const analysisService = {
  async analyzeRequest(
    requestId: string,
  ): Promise<ApiResult<AnalysisResponse>> {
    return apiRequest<AnalysisResponse>(API_CONFIG.endpoints.analyze, {
      method: "POST",
      body: {
        request_id: requestId,
      },
    });
  },

  async getAnalysis(analysisId: string): Promise<ApiResult<AnalysisResponse>> {
    return apiRequest<AnalysisResponse>(
      API_CONFIG.endpoints.analysisById(analysisId),
      {
        method: "GET",
      },
    );
  },

  async listProjectAnalyses(
    projectId: string,
  ): Promise<ApiResult<AnalysisResponse[]>> {
    return apiRequest<AnalysisResponse[]>(
      API_CONFIG.endpoints.projectAnalyses(projectId),
      {
        method: "GET",
      },
    );
  },
};
