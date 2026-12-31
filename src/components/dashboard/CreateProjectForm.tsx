"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { API_CONFIG } from "@/lib/api/config";
import { projectsService } from "@/lib/api/projects";
import type { BackendProject } from "@/types/project";

interface CreateProjectFormProps {
  onSuccess: (project: BackendProject) => void;
  onCancel: () => void;
}

interface FormFieldErrors {
  name?: string;
  description?: string;
}

export function CreateProjectForm({
  onSuccess,
  onCancel,
}: CreateProjectFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = (): FormFieldErrors => {
    const errors: FormFieldErrors = {};
    const trimmedName = name.trim();
    if (trimmedName.length < 1) {
      errors.name = "Project name is required.";
    } else if (trimmedName.length > 200) {
      errors.name = "Project name cannot exceed 200 characters.";
    }

    if (description.trim().length > 2000) {
      errors.description = "Project description cannot exceed 2,000 characters.";
    }
    return errors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);

    const validation = validate();
    setFieldErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    const result = await projectsService.createProject({
      name,
      description: description.trim() || null,
    });
    setSubmitting(false);

    if (result.ok) {
      onSuccess(result.data);
      return;
    }

    if (result.error.fieldErrors) {
      setFieldErrors((prev) => ({
        ...prev,
        ...result.error.fieldErrors,
      }));
    }

    setApiError(
      result.error.code === "NETWORK_ERROR" ||
        result.error.code === "TIMEOUT" ||
        result.error.code === "BACKEND_UNCONFIGURED"
        ? `Unable to reach POST ${API_CONFIG.baseUrl}${API_CONFIG.endpoints.projects}. Verify the BriefGenix FastAPI server is running.`
        : result.error.message,
    );
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      {apiError && (
        <div
          role="alert"
          className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] p-3 text-[12px] leading-[1.55] text-fuchsia-100"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 w-4 h-4 shrink-0 text-fuchsia-300" />
            <div>
              <p className="font-medium">Could not create project</p>
              <p className="mt-0.5 text-white/75">{apiError}</p>
            </div>
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="create-project-name"
          className="block text-[12px] font-medium text-[#c7c9d8]"
        >
          Project name
        </label>
        <input
          id="create-project-name"
          name="name"
          type="text"
          maxLength={200}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (fieldErrors.name) {
              setFieldErrors((prev) => ({ ...prev, name: undefined }));
            }
          }}
          placeholder="e.g. Clinic Booking MVP"
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.name)}
          aria-describedby={
            fieldErrors.name ? "create-project-name-error" : undefined
          }
          className={`mt-1.5 w-full rounded-lg border bg-[#06060b] px-3 py-2 text-[13px] text-[#f4f4f8] placeholder-[#55586b] outline-none transition-colors disabled:opacity-50 ${
            fieldErrors.name
              ? "border-fuchsia-400/60 focus:border-fuchsia-400"
              : "border-white/[0.09] focus:border-violet-400/55"
          }`}
        />
        {fieldErrors.name && (
          <p
            id="create-project-name-error"
            role="alert"
            className="mt-1.5 text-[11.5px] text-fuchsia-300"
          >
            {fieldErrors.name}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="create-project-description"
          className="block text-[12px] font-medium text-[#c7c9d8]"
        >
          Project description{" "}
          <span className="font-normal text-[#66697d]">(optional)</span>
        </label>
        <textarea
          id="create-project-description"
          name="description"
          rows={3}
          maxLength={2000}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            if (fieldErrors.description) {
              setFieldErrors((prev) => ({ ...prev, description: undefined }));
            }
          }}
          placeholder="Brief scope summary, target deliverable, or engagement context..."
          disabled={submitting}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={
            fieldErrors.description
              ? "create-project-description-error"
              : undefined
          }
          className={`mt-1.5 w-full resize-none rounded-lg border bg-[#06060b] px-3 py-2 text-[13px] text-[#f4f4f8] placeholder-[#55586b] outline-none transition-colors disabled:opacity-50 ${
            fieldErrors.description
              ? "border-fuchsia-400/60 focus:border-fuchsia-400"
              : "border-white/[0.09] focus:border-violet-400/55"
          }`}
        />
        {fieldErrors.description && (
          <p
            id="create-project-description-error"
            role="alert"
            className="mt-1.5 text-[11.5px] text-fuchsia-300"
          >
            {fieldErrors.description}
          </p>
        )}
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={submitting}
        >
          {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>{submitting ? "Creating..." : "Create Project"}</span>
        </Button>
      </div>
    </form>
  );
}
