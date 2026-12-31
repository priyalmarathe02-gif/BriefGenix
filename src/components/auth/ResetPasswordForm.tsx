"use client";

import { ArrowLeft, Check, CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthField } from "@/components/auth/AuthField";
import { AuthShell } from "@/components/auth/AuthShell";
import { AuthStatusBanner } from "@/components/auth/AuthStatusBanner";
import { Button } from "@/components/ui/Button";
import { authService } from "@/lib/api/auth";
import {
  evaluatePasswordCriteria,
  validateConfirmPassword,
  validateStrongPassword,
} from "@/lib/validation/auth";

export function ResetPasswordForm() {
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [touched, setTouched] = useState<{
    newPassword?: boolean;
    confirmPassword?: boolean;
  }>({});
  const [errors, setErrors] = useState<{
    token?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    tone: "error" | "warning";
    title: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paramToken = params.get("token")?.trim() ?? "";
    if (!paramToken) return;
    const timer = setTimeout(() => {
      setToken(paramToken);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const criteria = evaluatePasswordCriteria(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setTouched({ newPassword: true, confirmPassword: true });

    const tokenErr =
      token.trim().length < 16
        ? "Reset link token is missing or malformed. Open the full link from your email."
        : undefined;
    const pwErr = validateStrongPassword(newPassword);
    const cpwErr = validateConfirmPassword(newPassword, confirmPassword);

    const nextErrors = {
      ...(tokenErr ? { token: tokenErr } : {}),
      ...(pwErr ? { newPassword: pwErr } : {}),
      ...(cpwErr ? { confirmPassword: cpwErr } : {}),
    };
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    const res = await authService.resetPassword({
      token,
      newPassword,
    });
    setSubmitting(false);

    if (res.ok) {
      setDoneMessage(
        res.data.message ??
          "Your password has been updated. Sign in with your new credentials.",
      );
      return;
    }

    setBanner({
      tone: res.error.code === "NETWORK_ERROR" ? "warning" : "error",
      title: "Unable to reset password",
      message: res.error.message,
    });
  };

  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Set a new password"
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
      {doneMessage ? (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-400/25 bg-cyan-400/[0.06] p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300" />
              <div>
                <p className="text-[13px] font-medium text-cyan-100">
                  Password updated
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.6] text-[#b4b7c7]">
                  {doneMessage}
                </p>
              </div>
            </div>
          </div>

          <Button href="/login" variant="primary" size="md" shape="pill" className="w-full">
            <span>Continue to Login</span>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {banner && (
            <AuthStatusBanner
              tone={banner.tone}
              title={banner.title}
              message={banner.message}
            />
          )}

          {errors.token && (
            <AuthStatusBanner
              tone="error"
              title="Invalid recovery link"
              message={errors.token}
            />
          )}

          <AuthField
            id="reset-new-password"
            name="newPassword"
            label="New Password"
            type="password"
            value={newPassword}
            onChange={(val) => {
              setNewPassword(val);
              if (touched.newPassword) {
                setErrors((p) => ({
                  ...p,
                  newPassword: validateStrongPassword(val),
                }));
              }
            }}
            onBlur={() => {
              setTouched((p) => ({ ...p, newPassword: true }));
              setErrors((p) => ({
                ...p,
                newPassword: validateStrongPassword(newPassword),
              }));
            }}
            placeholder="Create a strong password"
            autoComplete="new-password"
            maxLength={128}
            error={errors.newPassword}
            disabled={submitting}
          />

          <div className="grid grid-cols-2 gap-x-3 gap-y-1 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px]">
            {[
              { ok: criteria.minLength, label: "8+ characters" },
              { ok: criteria.hasUppercase, label: "Uppercase letter" },
              { ok: criteria.hasLowercase, label: "Lowercase letter" },
              { ok: criteria.hasNumber, label: "Numeric digit" },
              { ok: criteria.hasSpecial, label: "Special symbol" },
              { ok: criteria.noSpaces, label: "No spaces" },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-1.5 ${
                  item.ok ? "text-cyan-300" : "text-[#6f7287]"
                }`}
              >
                <Check className="h-3 w-3 shrink-0" />
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <AuthField
            id="reset-confirm-password"
            name="confirmPassword"
            label="Confirm New Password"
            type="password"
            value={confirmPassword}
            onChange={(val) => {
              setConfirmPassword(val);
              if (touched.confirmPassword) {
                setErrors((p) => ({
                  ...p,
                  confirmPassword: validateConfirmPassword(newPassword, val),
                }));
              }
            }}
            onBlur={() => {
              setTouched((p) => ({ ...p, confirmPassword: true }));
              setErrors((p) => ({
                ...p,
                confirmPassword: validateConfirmPassword(
                  newPassword,
                  confirmPassword,
                ),
              }));
            }}
            placeholder="Re-enter your new password"
            autoComplete="new-password"
            maxLength={128}
            error={errors.confirmPassword}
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
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{submitting ? "Updating password..." : "Reset Password"}</span>
          </Button>

          <div className="border-t border-white/[0.06] pt-3">
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-1.5 text-[12px] text-[#8b8e9f] hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Request another reset link</span>
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
