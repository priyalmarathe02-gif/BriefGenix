"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { reviewService } from "@/lib/api/review";
import type { RequirementResponse } from "@/types/analysis";

interface ClientConfirmationModalProps {
  requirement: RequirementResponse | null;
  onClose: () => void;
  onConfirmed: (updated: RequirementResponse) => void;
}

export function ClientConfirmationModal({
  requirement,
  onClose,
  onConfirmed,
}: ClientConfirmationModalProps) {
  const [source, setSource] = useState("");
  const [note, setNote] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!requirement) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requirement, submitting, onClose]);

  const handleClose = () => {
    if (submitting) return;
    setSource("");
    setNote("");
    setFieldError(null);
    setApiError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requirement) return;

    setFieldError(null);
    setApiError(null);

    if (source.trim().length < 2) {
      setFieldError(
        "Enter the confirmation source (e.g. 'Client email on Dec 31, 2026').",
      );
      return;
    }
    if (source.trim().length > 200) {
      setFieldError("Confirmation source cannot exceed 200 characters.");
      return;
    }
    if (note.trim().length < 2) {
      setFieldError("Enter a concise summary of what the client confirmed.");
      return;
    }
    if (note.trim().length > 2000) {
      setFieldError("Confirmation note cannot exceed 2,000 characters.");
      return;
    }

    setSubmitting(true);
    const res = await reviewService.recordClientConfirmation(requirement.id, {
      confirmation_source: source,
      confirmation_note: note,
    });
    setSubmitting(false);

    if (res.ok) {
      setSource("");
      setNote("");
      onConfirmed(res.data);
      return;
    }

    setApiError(res.error.message);
  };

  return (
    <AnimatePresence>
      {requirement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="client-confirmation-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/75 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="glass-panel relative z-10 w-full max-w-lg overflow-hidden rounded-xl shadow-[0_24px_90px_rgba(0,0,0,0.85)]"
          >
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-[#22d3ee]/70 via-[#8b5cf6]/60 to-[#e839a8]/60"
            />

            <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-400/[0.09] text-cyan-300">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
                <div>
                  <h2
                    id="client-confirmation-title"
                    className="font-[family-name:var(--font-display)] text-[14.5px] font-medium text-[#f4f4f8]"
                  >
                    Record Explicit Client Confirmation
                  </h2>
                  <p className="text-[11.5px] text-[#83869b]">
                    Audited separately from developer review approval.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close confirmation dialog"
                className="rounded-md p-1.5 text-[#83869b] hover:bg-white/[0.05] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5">
              <div className="rounded-lg border border-white/[0.07] bg-[#040409] p-3 text-[12.5px] leading-[1.55] text-[#d3d5e2]">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-cyan-300 mb-1">
                  Target Requirement ({requirement.evidence.length} evidence{" "}
                  {requirement.evidence.length === 1 ? "quote" : "quotes"})
                </p>
                <p>{requirement.description}</p>
              </div>

              {apiError && (
                <div
                  role="alert"
                  className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] p-3 text-[12px] text-fuchsia-100 flex items-start gap-2"
                >
                  <AlertCircle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-fuchsia-300" />
                  <span>{apiError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="confirmation-source"
                  className="block text-[12px] font-medium text-[#c7c9d8]"
                >
                  Confirmation source
                </label>
                <input
                  id="confirmation-source"
                  name="confirmation_source"
                  type="text"
                  maxLength={200}
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  disabled={submitting}
                  placeholder="e.g. Client email reply 2026-12-31"
                  className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-[#06060b] px-3 py-2 text-[13px] text-[#f4f4f8] placeholder-[#525566] outline-none focus:border-cyan-400/55"
                />
              </div>

              <div>
                <label
                  htmlFor="confirmation-note"
                  className="block text-[12px] font-medium text-[#c7c9d8]"
                >
                  Confirmation note
                </label>
                <textarea
                  id="confirmation-note"
                  name="confirmation_note"
                  rows={3}
                  maxLength={2000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  disabled={submitting}
                  placeholder="Summarize what the client explicitly confirmed..."
                  className="mt-1.5 w-full resize-none rounded-lg border border-white/[0.09] bg-[#06060b] px-3 py-2 text-[13px] text-[#f4f4f8] placeholder-[#525566] outline-none focus:border-cyan-400/55"
                />
              </div>

              {fieldError && (
                <p
                  role="alert"
                  className="rounded-lg border border-fuchsia-400/25 bg-fuchsia-500/[0.08] px-3 py-2 text-[12px] text-fuchsia-200"
                >
                  {fieldError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 border-t border-white/[0.06] pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClose}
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
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                  )}
                  <span>
                    {submitting
                      ? "Recording..."
                      : "Confirm Client Sign-Off"}
                  </span>
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
