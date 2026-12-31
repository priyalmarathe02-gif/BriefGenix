"use client";

import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AuthField } from "@/components/auth/AuthField";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthStatusBanner } from "@/components/auth/AuthStatusBanner";
import { Button } from "@/components/ui/Button";
import { authService } from "@/lib/api/auth";
import { API_CONFIG } from "@/lib/api/config";
import { validateEmailAddress } from "@/lib/validation/auth";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [submitting, setSubmitting] = useState(false);
  const [sentSuccess, setSentSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<{
    tone: "error" | "warning";
    title: string;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);
    setSentSuccess(null);
    setTouched(true);

    const validationErr = validateEmailAddress(email);
    setEmailError(validationErr);
    if (validationErr) return;

    setSubmitting(true);
    const result = await authService.forgotPassword({ email });
    setSubmitting(false);

    if (result.ok) {
      setSentSuccess(
        result.data?.message ??
          `If an account matches ${email.trim()}, password recovery instructions have been dispatched.`,
      );
      return;
    }

    const isUnavailable =
      result.error.code === "BACKEND_UNCONFIGURED" ||
      result.error.code === "NETWORK_ERROR" ||
      result.error.code === "ENDPOINT_NOT_FOUND" ||
      result.error.status === 503;

    setBannerError({
      tone: isUnavailable ? "warning" : "error",
      title: isUnavailable
        ? "Email recovery unavailable"
        : "Unable to send reset link",
      message: isUnavailable
        ? result.error.message ||
          `Could not reach ${API_CONFIG.baseUrl}${API_CONFIG.endpoints.forgotPassword}.`
        : result.error.message,
    });
  };

  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Reset your password"
      subtitleNode={
        <>
          Remembered your credentials?{" "}
          <Link
            href="/login"
            className="font-medium text-[#e4e5ef] underline decoration-white/25 underline-offset-3 transition-colors hover:text-cyan-300"
          >
            Back to Login
          </Link>
        </>
      }
    >
      {sentSuccess ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/[0.06] p-4">
            <div className="flex items-start gap-3">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <div>
                <p className="text-[13px] font-medium text-cyan-100">
                  Reset instructions sent
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.6] text-[#b4b7c7]">
                  {sentSuccess}
                </p>
              </div>
            </div>
          </div>

          <p className="text-[12px] leading-[1.6] text-[#83869b]">
            Check your inbox and spam folder. Links expire automatically after a
            short security window.
          </p>

          <div className="flex items-center justify-between border-t border-white/[0.06] pt-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#e4e5ef] transition-colors hover:text-cyan-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Login</span>
            </Link>
            <button
              type="button"
              onClick={() => setSentSuccess(null)}
              className="text-[12px] text-[#8b8e9f] hover:text-white cursor-pointer"
            >
              Use another email
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {bannerError && (
            <AuthStatusBanner
              tone={bannerError.tone}
              title={bannerError.title}
              message={bannerError.message}
            />
          )}

          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-[12px] leading-[1.55] text-[#8b8e9f]">
            Enter the email address associated with your workspace and we will
            send a single-use password reset link.
          </div>

          <AuthField
            id="recovery-email"
            name="email"
            label="Email Address"
            type="email"
            value={email}
            onChange={(val) => {
              setEmail(val);
              if (touched) setEmailError(validateEmailAddress(val));
            }}
            onBlur={() => {
              setTouched(true);
              setEmailError(validateEmailAddress(email));
            }}
            placeholder="you@company.com"
            autoComplete="email"
            maxLength={254}
            error={emailError}
            disabled={submitting}
          />

          <Button
            type="submit"
            variant="primary"
            size="md"
            shape="pill"
            disabled={submitting}
            className="w-full"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{submitting ? "Sending link..." : "Send reset link"}</span>
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
