const rawApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
const projectsBasePath =
  process.env.NEXT_PUBLIC_PROJECTS_PATH?.trim() || "/api/projects";

export const API_CONFIG = {
  baseUrl: (rawApiUrl || "http://localhost:8000").replace(/\/+$/, ""),
  timeoutMs: 35_000,
  endpoints: {
    health: "/api/health",
    projects: projectsBasePath,
    projectById: (projectId: string) =>
      `${projectsBasePath}/${encodeURIComponent(projectId)}`,
    projectRequests: (projectId: string) =>
      `${projectsBasePath}/${encodeURIComponent(projectId)}/requests`,
    requestById: (requestId: string) =>
      `/api/requests/${encodeURIComponent(requestId)}`,
    analyze: "/api/analyze",
    analysisById: (analysisId: string) =>
      `/api/analysis/${encodeURIComponent(analysisId)}`,
    requirementById: (requirementId: string) =>
      `/api/requirements/${encodeURIComponent(requirementId)}`,
    requirementClientConfirmation: (requirementId: string) =>
      `/api/requirements/${encodeURIComponent(requirementId)}/client-confirmation`,
    issueById: (issueId: string) => `/api/issues/${encodeURIComponent(issueId)}`,
    questionById: (questionId: string) =>
      `/api/questions/${encodeURIComponent(questionId)}`,
    projectAnalyses: (projectId: string) =>
      `${projectsBasePath}/${encodeURIComponent(projectId)}/analyses`,
    projectBriefs: (projectId: string) =>
      `${projectsBasePath}/${encodeURIComponent(projectId)}/briefs`,
    briefsGenerate: "/api/briefs/generate",
    briefById: (briefId: string) => `/api/briefs/${encodeURIComponent(briefId)}`,
    briefRevisions: (briefId: string) =>
      `/api/briefs/${encodeURIComponent(briefId)}/revisions`,
    briefExport: (briefId: string) =>
      `/api/briefs/${encodeURIComponent(briefId)}/export`,
    login:
      process.env.NEXT_PUBLIC_AUTH_LOGIN_PATH?.trim() || "/api/auth/login",
    signup:
      process.env.NEXT_PUBLIC_AUTH_SIGNUP_PATH?.trim() || "/api/auth/signup",
    logout: "/api/auth/logout",
    me: "/api/auth/me",
    forgotPassword:
      process.env.NEXT_PUBLIC_AUTH_FORGOT_PASSWORD_PATH?.trim() ||
      "/api/auth/forgot-password",
    resetPassword: "/api/auth/reset-password",
  },
} as const;

export function isBackendConfigured(): boolean {
  return API_CONFIG.baseUrl.length > 0;
}
