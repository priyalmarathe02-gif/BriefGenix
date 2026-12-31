"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthField } from "@/components/auth/AuthField";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthStatusBanner } from "@/components/auth/AuthStatusBanner";
import { Button } from "@/components/ui/Button";
import { authService } from "@/lib/api/auth";
import { API_CONFIG } from "@/lib/api/config";
import {
  sanitizeInternalNextPath,
  validateEmailAddress,
  validateLoginPassword,
} from "@/lib/validation/auth";

interface FormErrors {
  email?: string;
  password?: string;
}

type FieldKey = keyof FormErrors;

export function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>(
    {},
  );
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{
    tone: "error" | "warning" | "success";
    title: string;
    message: string;
  } | null>(null);

  const validateSingle = (
    field: FieldKey,
    overrides?: Partial<{ email: string; password: string }>,
  ): string | undefined => {
    if (field === "email") {
      return validateEmailAddress(overrides?.email ?? email);
    }
    return validateLoginPassword(overrides?.password ?? password);
  };

  const handleBlur = (field: FieldKey) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setErrors((prev) => ({ ...prev, [field]: validateSingle(field) }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    setTouched({ email: true, password: true });
    const nextErrors: FormErrors = {
      email: validateSingle("email"),
      password: validateSingle("password"),
    };
    if (!nextErrors.email) delete nextErrors.email;
    if (!nextErrors.password) delete nextErrors.password;

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const result = await authService.login({
      email,
      password,
      rememberMe,
    });
    setSubmitting(false);

    if (result.ok) {
      setBanner({
        tone: "success",
        title: "Signed in",
        message: "Authenticated successfully. Opening your BriefGenix workspace...",
      });
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null;
      router.push(sanitizeInternalNextPath(nextParam));
      return;
    }

    if (result.error.fieldErrors) {
      setErrors((prev) => ({
        ...prev,
        ...result.error.fieldErrors,
      }));
    }

    const isUnavailable =
      result.error.code === "BACKEND_UNCONFIGURED" ||
      result.error.code === "NETWORK_ERROR" ||
      result.error.code === "ENDPOINT_NOT_FOUND";

    setBanner({
      tone: isUnavailable ? "warning" : "error",
      title: isUnavailable ? "Unable to reach authentication server" : "Sign in failed",
      message: isUnavailable
        ? `Could not reach ${API_CONFIG.baseUrl}${API_CONFIG.endpoints.login}. Verify the BriefGenix backend is running.`
        : result.error.message,
    });
  };

  return (
    <AuthShell
      eyebrow="Workspace Access"
      title="Sign in to BriefGenix"
      subtitleNode={
        <>
          New to BriefGenix?{" "}
          <Link
            href="/signup"
            className="font-medium text-[#e4e5ef] underline decoration-white/25 underline-offset-3 transition-colors hover:text-cyan-300"
          >
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {banner && (
          <AuthStatusBanner
            tone={banner.tone}
            title={banner.title}
            message={banner.message}
          />
        )}

        <AuthField
          id="login-email"
          name="email"
          label="Email Address"
          type="email"
          value={email}
          onChange={(val) => {
            setEmail(val);
            if (touched.email) {
              setErrors((p) => ({
                ...p,
                email: validateSingle("email", { email: val }),
              }));
            }
          }}
          onBlur={() => handleBlur("email")}
          placeholder="you@company.com"
          autoComplete="email"
          maxLength={254}
          error={errors.email}
          disabled={submitting}
        />

        <AuthField
          id="login-password"
          name="password"
          label="Password"
          type="password"
          value={password}
          onChange={(val) => {
            setPassword(val);
            if (touched.password) {
              setErrors((p) => ({
                ...p,
                password: validateSingle("password", { password: val }),
              }));
            }
          }}
          onBlur={() => handleBlur("password")}
          placeholder="Enter your password"
          autoComplete="current-password"
          maxLength={128}
          error={errors.password}
          disabled={submitting}
          rightLabelSlot={
            <Link
              href="/forgot-password"
              className="text-[11.5px] text-[#8b8e9f] transition-colors hover:text-cyan-300"
            >
              Forgot password?
            </Link>
          }
        />

        <label className="flex items-center gap-2 px-1 text-[12px] text-[#989bae] cursor-pointer select-none">
          <input
            id="login-remember"
            name="rememberMe"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            disabled={submitting}
            className="h-3.5 w-3.5 rounded border border-white/25 bg-[#040409] accent-violet-500 cursor-pointer"
          />
          <span>Remember me on this device</span>
        </label>

        <Button
          type="submit"
          variant="primary"
          size="md"
          shape="pill"
          disabled={submitting}
          className="w-full"
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{submitting ? "Signing in..." : "Login"}</span>
        </Button>
      </form>
    </AuthShell>
  );
}
