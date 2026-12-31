export interface ApiSuccessResponse<T> {
  ok: true;
  data: T;
  status: number;
}

export interface ApiFailureDetail {
  message: string;
  status: number;
  backendCode?: string;
  code:
    | "BACKEND_UNCONFIGURED"
    | "NETWORK_ERROR"
    | "ENDPOINT_NOT_FOUND"
    | "UNAUTHORIZED"
    | "VALIDATION_ERROR"
    | "CONFLICT"
    | "SERVICE_UNAVAILABLE"
    | "GATEWAY_ERROR"
    | "TIMEOUT"
    | "SERVER_ERROR"
    | "UNKNOWN_ERROR";
  fieldErrors?: Record<string, string>;
}

export interface ApiErrorResponse {
  ok: false;
  error: ApiFailureDetail;
}

export type ApiResult<T> = ApiSuccessResponse<T> | ApiErrorResponse;
