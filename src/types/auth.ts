export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  createdAt?: string;
}

export interface BackendUserPayload {
  id: string;
  full_name: string;
  email: string;
  created_at?: string;
}

export interface LoginPayload {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface SignupPayload {
  fullName: string;
  email: string;
  password: string;
  acceptTerms: boolean;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface AuthSessionResponse {
  user: UserProfile;
  accessToken?: string;
  expiresAt?: string;
  message?: string;
}

export interface ForgotPasswordResponse {
  message: string;
}
