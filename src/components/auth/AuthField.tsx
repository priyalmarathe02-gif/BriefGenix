"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";

interface AuthFieldProps {
  id: string;
  name: string;
  label: string;
  type?: "text" | "email" | "password";
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  autoComplete?: string;
  error?: string;
  disabled?: boolean;
  maxLength?: number;
  rightLabelSlot?: React.ReactNode;
}

export function AuthField({
  id,
  name,
  label,
  type = "text",
  value,
  onChange,
  onBlur,
  placeholder,
  autoComplete,
  error,
  disabled = false,
  maxLength,
  rightLabelSlot,
}: AuthFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const resolvedType = isPassword ? (showPassword ? "text" : "password") : type;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 px-1">
        <label
          htmlFor={id}
          className="block text-[11.5px] font-medium text-[#b8bbd0]"
        >
          {label}
        </label>
        {rightLabelSlot}
      </div>

      <div className="relative mt-1.5">
        <input
          id={id}
          name={name}
          type={resolvedType}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          disabled={disabled}
          maxLength={maxLength}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-full border bg-[#040409] px-4 py-2.5 text-[13px] text-[#f4f4f8] placeholder-[#525566] outline-none transition-all duration-200 disabled:opacity-50 ${
            isPassword ? "pr-10" : ""
          } ${
            error
              ? "border-fuchsia-400/60 focus:border-fuchsia-400"
              : "border-white/[0.1] focus:border-violet-400/65 focus:bg-[#080811]"
          }`}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[#7a7e93] transition-colors hover:text-[#e4e5ef] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60 cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="w-3.5 h-3.5" />
            ) : (
              <Eye className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="mt-1.5 px-1 text-[11px] text-fuchsia-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
