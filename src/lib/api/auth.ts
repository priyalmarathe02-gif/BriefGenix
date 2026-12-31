import { apiRequest, clearStoredToken, setStoredToken } from "@/lib/api/client";
import { API_CONFIG } from "@/lib/api/config";
import type { ApiResult } from "@/types/api";
import type {
  AuthSessionResponse,
  BackendUserPayload,
  ForgotPasswordPayload,
  ForgotPasswordResponse,
  LoginPayload,
  ResetPasswordPayload,
  SignupPayload,
  UserProfile,
} from "@/types/auth";

interface RawAuthSessionPayload {
  user: BackendUserPayload;
  access_token?: string;
  expires_at?: string;
  message?: string;
}

export function normalizeUserProfile(raw: BackendUserPayload): UserProfile {
  return {
    id: raw.id,
    fullName: raw.full_name,
    email: raw.email,
    createdAt: raw.created_at,
  };
}

export const authService = {
  async login(payload: LoginPayload): Promise<ApiResult<AuthSessionResponse>> {
    const result = await apiRequest<RawAuthSessionPayload>(
      API_CONFIG.endpoints.login,
      {
        method: "POST",
        requireAuthToken: false,
        body: {
          email: payload.email.trim(),
          password: payload.password,
          remember_me: payload.rememberMe,
        },
      },
    );

    if (!result.ok) return result;

    const accessToken = result.data.access_token;
    if (accessToken) {
      setStoredToken(accessToken, payload.rememberMe);
    }

    return {
      ok: true,
      status: result.status,
      data: {
        user: normalizeUserProfile(result.data.user),
        accessToken,
        expiresAt: result.data.expires_at,
        message: result.data.message,
      },
    };
  },

  async signup(payload: SignupPayload): Promise<ApiResult<AuthSessionResponse>> {
    const result = await apiRequest<RawAuthSessionPayload>(
      API_CONFIG.endpoints.signup,
      {
        method: "POST",
        requireAuthToken: false,
        body: {
          full_name: payload.fullName.trim(),
          email: payload.email.trim(),
          password: payload.password,
          accepted_terms: payload.acceptTerms,
        },
      },
    );

    if (!result.ok) return result;

    const accessToken = result.data.access_token;
    if (accessToken) {
      setStoredToken(accessToken, true);
    }

    return {
      ok: true,
      status: result.status,
      data: {
        user: normalizeUserProfile(result.data.user),
        accessToken,
        expiresAt: result.data.expires_at,
        message: result.data.message,
      },
    };
  },

  async getMe(): Promise<ApiResult<UserProfile>> {
    const result = await apiRequest<BackendUserPayload>(
      API_CONFIG.endpoints.me,
      {
        method: "GET",
      },
    );

    if (!result.ok) return result;

    return {
      ok: true,
      status: result.status,
      data: normalizeUserProfile(result.data),
    };
  },

  async logout(): Promise<ApiResult<{ message: string }>> {
    const result = await apiRequest<{ message: string }>(
      API_CONFIG.endpoints.logout,
      {
        method: "POST",
      },
    );
    clearStoredToken();
    return result;
  },

  async forgotPassword(
    payload: ForgotPasswordPayload,
  ): Promise<ApiResult<ForgotPasswordResponse>> {
    return apiRequest<ForgotPasswordResponse>(
      API_CONFIG.endpoints.forgotPassword,
      {
        method: "POST",
        requireAuthToken: false,
        body: {
          email: payload.email.trim(),
        },
      },
    );
  },

  async resetPassword(
    payload: ResetPasswordPayload,
  ): Promise<ApiResult<ForgotPasswordResponse>> {
    const result = await apiRequest<ForgotPasswordResponse>(
      API_CONFIG.endpoints.resetPassword,
      {
        method: "POST",
        requireAuthToken: false,
        body: {
          token: payload.token.trim(),
          new_password: payload.newPassword,
        },
      },
    );
    if (result.ok) {
      clearStoredToken();
    }
    return result;
  },
};
