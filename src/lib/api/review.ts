import { apiRequest } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type {
  ClientConfirmationPayload,
  IssueResponse,
  IssueUpdatePayload,
  QuestionResponse,
  QuestionUpdatePayload,
  RequirementResponse,
  RequirementUpdatePayload,
} from "@/types/analysis";

export const reviewService = {
  async updateRequirement(
    requirementId: string,
    payload: RequirementUpdatePayload,
  ): Promise<ApiResult<RequirementResponse>> {
    return apiRequest<RequirementResponse>(
      API_CONFIG.endpoints.requirementById(requirementId),
      {
        method: "PATCH",
        body: payload,
      },
    );
  },

  async recordClientConfirmation(
    requirementId: string,
    payload: ClientConfirmationPayload,
  ): Promise<ApiResult<RequirementResponse>> {
    return apiRequest<RequirementResponse>(
      API_CONFIG.endpoints.requirementClientConfirmation(requirementId),
      {
        method: "POST",
        body: {
          confirmation_source: payload.confirmation_source.trim(),
          confirmation_note: payload.confirmation_note.trim(),
        },
      },
    );
  },

  async updateIssue(
    issueId: string,
    payload: IssueUpdatePayload,
  ): Promise<ApiResult<IssueResponse>> {
    return apiRequest<IssueResponse>(API_CONFIG.endpoints.issueById(issueId), {
      method: "PATCH",
      body: payload,
    });
  },

  async updateQuestion(
    questionId: string,
    payload: QuestionUpdatePayload,
  ): Promise<ApiResult<QuestionResponse>> {
    return apiRequest<QuestionResponse>(
      API_CONFIG.endpoints.questionById(questionId),
      {
        method: "PATCH",
        body: payload,
      },
    );
  },
};
