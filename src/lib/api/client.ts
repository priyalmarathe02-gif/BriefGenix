import { API_CONFIG, isBackendConfigured } from "@/lib/api/config";
import type { ApiFailureDetail, ApiResult } from "@/types/api";

const AUTH_TOKEN_KEY = "briefgenix_access_token";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return (
    window.localStorage.getItem(AUTH_TOKEN_KEY) ??
    window.sessionStorage.getItem(AUTH_TOKEN_KEY)
  );
}

export function setStoredToken(token: string, remember: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
  const storage = remember ? window.localStorage : window.sessionStorage;
  storage.setItem(AUTH_TOKEN_KEY, token);
}

export function clearStoredToken(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.sessionStorage.removeItem(AUTH_TOKEN_KEY);
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  requireAuthToken?: boolean;
}

function mapStatusToCode(status: number): ApiFailureDetail["code"] {
  if (status === 401 || status === 403) return "UNAUTHORIZED";
  if (status === 404) return "ENDPOINT_NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 502) return "GATEWAY_ERROR";
  if (status === 503) return "SERVICE_UNAVAILABLE";
  if (status === 504) return "TIMEOUT";
  if (status >= 500) return "SERVER_ERROR";
  return "UNKNOWN_ERROR";
}

function extractBackendCode(payload: unknown): string | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;
  if (record.error && typeof record.error === "object") {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.code === "string" && nested.code.trim()) {
      return nested.code;
    }
  }
  return undefined;
}

function extractBackendMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== "object") return fallback;
  const record = payload as Record<string, unknown>;
  if (typeof record.detail === "string" && record.detail.trim()) {
    return record.detail;
  }
  if (typeof record.message === "string" && record.message.trim()) {
    return record.message;
  }
  if (typeof record.error === "string" && record.error.trim()) {
    return record.error;
  }
  if (record.error && typeof record.error === "object") {
    const nested = record.error as Record<string, unknown>;
    if (typeof nested.message === "string" && nested.message.trim()) {
      return nested.message;
    }
  }
  return fallback;
}

function mapValidationList(items: unknown[]): Record<string, string> | undefined {
  const mapped: Record<string, string> = {};
  for (const item of items) {
    if (item && typeof item === "object") {
      const entry = item as Record<string, unknown>;
      const loc = Array.isArray(entry.loc) ? entry.loc : [];
      const field = String(loc[loc.length - 1] ?? "form");
      if (typeof entry.msg === "string") {
        mapped[field] = entry.msg;
      }
    }
  }
  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

function extractFieldErrors(
  payload: unknown,
): Record<string, string> | undefined {
  if (!payload || typeof payload !== "object") return undefined;
  const record = payload as Record<string, unknown>;
  if (Array.isArray(record.detail)) {
    return mapValidationList(record.detail);
  }
  if (record.error && typeof record.error === "object") {
    const nested = record.error as Record<string, unknown>;
    if (Array.isArray(nested.details)) {
      return mapValidationList(nested.details);
    }
  }
  return undefined;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  if (!isBackendConfigured()) {
    return {
      ok: false,
      error: {
        status: 0,
        code: "BACKEND_UNCONFIGURED",
        message:
          "Backend API URL is not configured. Set NEXT_PUBLIC_API_URL in .env.local to connect to the BriefGenix backend service.",
      },
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_CONFIG.timeoutMs);

  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
  }

  if (options.requireAuthToken !== false) {
    const token = getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  try {
    const url = `${API_CONFIG.baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const response = await fetch(url, {
      ...options,
      credentials: options.credentials ?? "include",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") ?? "";
    const parsedBody = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok) {
      if (response.status === 401 && options.requireAuthToken !== false) {
        clearStoredToken();
      }
      const code = mapStatusToCode(response.status);
      const defaultMsg =
        code === "ENDPOINT_NOT_FOUND"
          ? `Endpoint (${path}) returned 404. Verify the Python backend route is available.`
          : `Request failed with status ${response.status}.`;

      return {
        ok: false,
        error: {
          status: response.status,
          code,
          backendCode: extractBackendCode(parsedBody),
          message: extractBackendMessage(parsedBody, defaultMsg),
          fieldErrors: extractFieldErrors(parsedBody),
        },
      };
    }

    return {
      ok: true,
      status: response.status,
      data: parsedBody as T,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        error: {
          status: 408,
          code: "TIMEOUT",
          message: "Request timed out while waiting for the BriefGenix backend.",
        },
      };
    }

    return {
      ok: false,
      error: {
        status: 0,
        code: "NETWORK_ERROR",
        message: `Unable to reach the backend server at ${API_CONFIG.baseUrl || "this origin"}. Ensure the API service is running and CORS is enabled.`,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
