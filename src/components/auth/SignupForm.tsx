"use client";

import { Check, Loader2 } from "lucide-react";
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
  evaluatePasswordCriteria,
  sanitizeInternalNextPath,
  validateConfirmPassword,
  validateEmailAddress,
  validatePersonName,
  validateStrongPassword,
} from "@/lib/validation/auth";

interface FormErrors {
  firstName?: string;
  lastName?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
}

type FieldKey = keyof FormErrors;

export function SignupForm() {
  const router = useRouter();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [showTermsNote, setShowTermsNote] = useState(false);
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

  const criteria = evaluatePasswordCriteria(password);

  const validateSingle = (
    field: FieldKey,
    overrides?: Partial<{
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      confirmPassword: string;
      acceptTerms: boolean;
    }>,
  ): string | undefined => {
    const fn = overrides?.firstName ?? firstName;
    const ln = overrides?.lastName ?? lastName;
    const em = overrides?.email ?? email;
    const pw = overrides?.password ?? password;
    const cpw = overrides?.confirmPassword ?? confirmPassword;
    const terms = overrides?.acceptTerms ?? acceptTerms;

    switch (field) {
      case "firstName":
        return validatePersonName(fn, "First name");
      case "lastName":
        return validatePersonName(ln, "Last name");
      case "email":
        return validateEmailAddress(em);
      case "password":
        return validateStrongPassword(pw);
      case "confirmPassword":
        return validateConfirmPassword(pw, cpw);
      case "terms":
        return terms
          ? undefined
          : "You must accept the Terms & Conditions to continue.";
    }
  };

  const handleBlur = (field: FieldKey) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateSingle(field);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);

    const allTouched: Record<FieldKey, boolean> = {
      firstName: true,
      lastName: true,
      email: true,
      password: true,
      confirmPassword: true,
      terms: true,
    };
    setTouched(allTouched);

    const nextErrors: FormErrors = {
      firstName: validateSingle("firstName"),
      lastName: validateSingle("lastName"),
      email: validateSingle("email"),
      password: validateSingle("password"),
      confirmPassword: validateSingle("confirmPassword"),
      terms: validateSingle("terms"),
    };

    Object.keys(nextErrors).forEach((key) => {
      const k = key as FieldKey;
      if (!nextErrors[k]) delete nextErrors[k];
    });

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const combinedName = `${firstName.trim()} ${lastName.trim()}`;

    setSubmitting(true);
    const result = await authService.signup({
      fullName: combinedName,
      email,
      password,
      acceptTerms,
    });
    setSubmitting(false);

    if (result.ok) {
      setBanner({
        tone: "success",
        title: "Account created",
        message:
          result.data?.message ??
          "Your BriefGenix account is active. Redirecting to your workspace...",
      });
      if (result.data?.accessToken) {
        const nextParam =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search).get("next")
            : null;
        router.push(sanitizeInternalNextPath(nextParam));
      }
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
      title: isUnavailable
        ? "Unable to reach authentication server"
        : "Unable to create account",
      message: isUnavailable
        ? `Could not reach ${API_CONFIG.baseUrl}${API_CONFIG.endpoints.signup}. Verify the BriefGenix backend is running.`
        : result.error.message,
    });
  };

  return (
    <AuthShell
      eyebrow="Account Setup"
      title="Create an Account"
      subtitleNode={
        <>
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-medium text-[#e4e5ef] underline decoration-white/25 underline-offset-3 transition-colors hover:text-cyan-300"
          >
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {banner && (
          <AuthStatusBanner
            tone={banner.tone}
            title={banner.title}
            message={banner.message}
          />
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AuthField
            id="signup-first-name"
            name="givenName"
            label="First Name"
            type="text"
            value={firstName}
            onChange={(val) => {
              setFirstName(val);
              if (touched.firstName) {
                setErrors((p) => ({
                  ...p,
                  firstName: validateSingle("firstName", { firstName: val }),
                }));
              }
            }}
            onBlur={() => handleBlur("firstName")}
            placeholder="Priya"
            autoComplete="given-name"
            maxLength={50}
            error={errors.firstName}
            disabled={submitting}
          />

          <AuthField
            id="signup-last-name"
            name="familyName"
            label="Last Name"
            type="text"
            value={lastName}
            onChange={(val) => {
              setLastName(val);
              if (touched.lastName) {
                setErrors((p) => ({
                  ...p,
                  lastName: validateSingle("lastName", { lastName: val }),
                }));
              }
            }}
            onBlur={() => handleBlur("lastName")}
            placeholder="Nair"
            autoComplete="family-name"
            maxLength={50}
            error={errors.lastName}
            disabled={submitting}
          />
        </div>

        <AuthField
          id="signup-email"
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

        <div className="space-y-2">
          <AuthField
            id="signup-password"
            name="newPassword"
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
              if (touched.confirmPassword) {
                setErrors((p) => ({
                  ...p,
                  confirmPassword: validateConfirmPassword(val, confirmPassword),
                }));
              }
            }}
            onBlur={() => handleBlur("password")}
            placeholder="Minimum 8 chars with symbol"
            autoComplete="new-password"
            maxLength={128}
            error={errors.password}
            disabled={submitting}
          />

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[10.5px] font-mono">
            {[
              { ok: criteria.minLength, label: "8+ chars" },
              { ok: criteria.hasUppercase, label: "A-Z" },
              { ok: criteria.hasLowercase, label: "a-z" },
              { ok: criteria.hasNumber, label: "0-9" },
              { ok: criteria.hasSpecial, label: "symbol" },
              { ok: criteria.noSpaces, label: "no spaces" },
            ].map((rule) => (
              <span
                key={rule.label}
                className={`inline-flex items-center gap-1 transition-colors ${
                  rule.ok ? "text-cyan-300" : "text-[#5e6175]"
                }`}
              >
                <Check className="w-2.5 h-2.5" />
                <span>{rule.label}</span>
              </span>
            ))}
          </div>
        </div>

        <AuthField
          id="signup-confirm-password"
          name="confirmPassword"
          label="Confirm Password"
          type="password"
          value={confirmPassword}
          onChange={(val) => {
            setConfirmPassword(val);
            if (touched.confirmPassword) {
              setErrors((p) => ({
                ...p,
                confirmPassword: validateConfirmPassword(password, val),
              }));
            }
          }}
          onBlur={() => handleBlur("confirmPassword")}
          placeholder="Re-enter your password"
          autoComplete="new-password"
          maxLength={128}
          error={errors.confirmPassword}
          disabled={submitting}
        />

        <div className="pt-1">
          <Button
            type="submit"
            variant="primary"
            size="md"
            shape="pill"
            disabled={submitting}
            className="w-full"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{submitting ? "Creating Account..." : "Create Account"}</span>
          </Button>
        </div>

        <div className="pt-1">
          <label className="flex items-start gap-2.5 px-1 text-[12px] leading-[1.5] text-[#989bae] cursor-pointer select-none">
            <input
              id="signup-terms"
              name="acceptTerms"
              type="checkbox"
              checked={acceptTerms}
              onChange={(e) => {
                const checked = e.target.checked;
                setAcceptTerms(checked);
                setTouched((p) => ({ ...p, terms: true }));
                setErrors((p) => ({
                  ...p,
                  terms: validateSingle("terms", { acceptTerms: checked }),
                }));
              }}
              disabled={submitting}
              className="mt-0.5 h-3.5 w-3.5 rounded border border-white/25 bg-[#040409] accent-violet-500 cursor-pointer"
            />
            <span>
              I agree to the{" "}
              <button
                type="button"
                onClick={() => setShowTermsNote((prev) => !prev)}
                className="font-medium text-[#e4e5ef] underline decoration-white/25 underline-offset-3 hover:text-cyan-300 cursor-pointer"
              >
                Terms & Conditions
              </button>
            </span>
          </label>

          {showTermsNote && (
            <p className="mt-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5 text-[11.5px] leading-[1.55] text-[#8b8e9f]">
              BriefGenix processes uploaded client notes strictly within your
              authenticated workspace to generate requirement briefs and does
              not publish project specifications publicly.
            </p>
          )}

          {errors.terms && (
            <p
              role="alert"
              className="mt-1.5 px-1 text-[11px] text-fuchsia-300"
            >
              {errors.terms}
            </p>
          )}
        </div>
      </form>
    </AuthShell>
  );
}
