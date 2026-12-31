"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Edit3,
  Loader2,
  Quote,
  ShieldCheck,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  BackendClassificationBadge,
  ReviewStatusBadge,
} from "@/components/analysis/AnalysisBadges";
import { Button } from "@/components/ui/Button";
import { reviewService } from "@/lib/api/review";
import { formatDateTime } from "@/lib/utils/date";
import {
  ALLOWED_REVIEW_STATUS_TRANSITIONS,
  CAN_CLIENT_CONFIRM_FROM,
  type BackendClassification,
  type RequirementResponse,
  type ReviewStatus,
} from "@/types/analysis";

const STATUS_ACTION_LABELS: Record<
  Exclude<ReviewStatus, "client_confirmed">,
  string
> = {
  ai_suggested: "Reset to AI Suggested",
  needs_clarification: "Flag Needs Clarification",
  developer_approved: "Developer Approve",
  developer_rejected: "Developer Reject",
  resolved: "Mark Resolved",
};

interface RequirementReviewCardProps {
  requirement: RequirementResponse;
  index: number;
  onUpdated: (updated: RequirementResponse) => void;
  onRequestClientConfirm: (req: RequirementResponse) => void;
}

export function RequirementReviewCard({
  requirement,
  index,
  onUpdated,
  onRequestClientConfirm,
}: RequirementReviewCardProps) {
  const [evidenceOpen, setEvidenceOpen] = useState(index === 0);
  const [editing, setEditing] = useState(false);
  const [draftDescription, setDraftDescription] = useState(
    requirement.description,
  );
  const [draftClassification, setDraftClassification] =
    useState<BackendClassification>(requirement.classification);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasEvidence = requirement.evidence.length > 0;
  const allowedNextStatuses =
    ALLOWED_REVIEW_STATUS_TRANSITIONS[requirement.review_status] ?? [];
  const canClientConfirm =
    hasEvidence && CAN_CLIENT_CONFIRM_FROM.has(requirement.review_status);

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!draftDescription.trim()) {
      setErrorMsg("Requirement description cannot be empty.");
      return;
    }
    if (draftClassification === "Confirmed" && !hasEvidence) {
      setErrorMsg(
        "Cannot classify as Confirmed without at least one supporting source evidence quote.",
      );
      return;
    }

    const payload: {
      description?: string;
      classification?: BackendClassification;
    } = {};

    if (draftDescription.trim() !== requirement.description) {
      payload.description = draftDescription.trim();
    }
    if (draftClassification !== requirement.classification) {
      payload.classification = draftClassification;
    }

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setBusyAction("edit");
    const res = await reviewService.updateRequirement(requirement.id, payload);
    setBusyAction(null);

    if (res.ok) {
      onUpdated(res.data);
      setEditing(false);
      return;
    }

    setErrorMsg(res.error.message);
  };

  const handleStatusChange = async (
    nextStatus: Exclude<ReviewStatus, "client_confirmed">,
  ) => {
    setErrorMsg(null);
    setBusyAction(nextStatus);
    const res = await reviewService.updateRequirement(requirement.id, {
      review_status: nextStatus,
    });
    setBusyAction(null);

    if (res.ok) {
      onUpdated(res.data);
      return;
    }

    setErrorMsg(res.error.message);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.2),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="rounded-xl border border-white/[0.08] bg-[#06060b] transition-colors hover:border-white/[0.13]"
    >
      <div className="p-5 space-y-3.5">
        {/* Top Metadata & Badges */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <BackendClassificationBadge
              classification={requirement.classification}
            />
            <ReviewStatusBadge status={requirement.review_status} />
            {requirement.review_status === "developer_approved" && (
              <span className="font-mono text-[10.5px] text-violet-300/90">
                Developer reviewed · Not client-confirmed
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[10.5px] text-[#66697d]">
              {requirement.id.slice(0, 8)} ·{" "}
              {formatDateTime(requirement.updated_at)}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftDescription(requirement.description);
                setDraftClassification(requirement.classification);
                setErrorMsg(null);
                setEditing((prev) => !prev);
              }}
              disabled={busyAction !== null}
              aria-label="Edit requirement"
              className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[11px] text-[#989bae] transition-colors hover:border-white/[0.16] hover:text-white cursor-pointer"
            >
              <Edit3 className="w-3 h-3" />
              <span>{editing ? "Cancel" : "Edit"}</span>
            </button>
          </div>
        </div>

        {/* Inline Edit Form OR Description */}
        {editing ? (
          <form onSubmit={handleSaveEdit} className="space-y-3 pt-1">
            <div>
              <label
                htmlFor={`req-desc-${requirement.id}`}
                className="block text-[11.5px] font-medium text-[#b8bbd0]"
              >
                Requirement Description
              </label>
              <textarea
                id={`req-desc-${requirement.id}`}
                rows={2}
                value={draftDescription}
                onChange={(e) => setDraftDescription(e.target.value)}
                className="mt-1 w-full resize-y rounded-lg border border-white/[0.1] bg-[#040408] p-2.5 text-[13px] text-[#f4f4f8] outline-none focus:border-violet-400/55"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor={`req-cls-${requirement.id}`}
                  className="text-[11.5px] text-[#8b8e9f]"
                >
                  Classification:
                </label>
                <select
                  id={`req-cls-${requirement.id}`}
                  value={draftClassification}
                  onChange={(e) =>
                    setDraftClassification(
                      e.target.value as BackendClassification,
                    )
                  }
                  className="rounded-lg border border-white/[0.1] bg-[#040408] px-2.5 py-1 text-[12px] text-[#f4f4f8] outline-none focus:border-violet-400/55"
                >
                  <option value="Confirmed" disabled={!hasEvidence}>
                    Confirmed {!hasEvidence ? "(requires evidence)" : ""}
                  </option>
                  <option value="Unclear">Unclear</option>
                  <option value="Missing">Missing</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(false)}
                  disabled={busyAction !== null}
                >
                  <X className="w-3 h-3" />
                  <span>Cancel</span>
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={busyAction !== null}
                >
                  {busyAction === "edit" ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Check className="w-3 h-3" />
                  )}
                  <span>Save Changes</span>
                </Button>
              </div>
            </div>
          </form>
        ) : (
          <p className="text-[13.5px] leading-[1.65] text-[#f4f4f8]">
            {requirement.description}
          </p>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] px-3 py-2 text-[12px] text-fuchsia-200"
          >
            <AlertCircle className="mt-0.5 w-3.5 h-3.5 shrink-0 text-fuchsia-300" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Expandable Source Evidence Quotations */}
        <div className="border-t border-white/[0.06] pt-3">
          <button
            type="button"
            onClick={() => setEvidenceOpen((prev) => !prev)}
            aria-expanded={evidenceOpen}
            className="flex w-full items-center justify-between text-left text-[12px] text-[#989bae] hover:text-[#e4e5ef] cursor-pointer"
          >
            <span className="flex items-center gap-2 font-mono text-[11px]">
              <Quote className="w-3.5 h-3.5 text-violet-300" />
              <span>
                Source Evidence ({requirement.evidence.length}{" "}
                {requirement.evidence.length === 1 ? "quote" : "quotes"})
              </span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                evidenceOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          <AnimatePresence initial={false}>
            {evidenceOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="overflow-hidden"
              >
                {requirement.evidence.length === 0 ? (
                  <p className="mt-2.5 rounded-lg border border-dashed border-white/[0.09] bg-[#040408] px-3.5 py-2.5 text-[12px] text-[#7a7e93]">
                    No source evidence quotations recorded (Missing
                    requirements cannot carry fabricated evidence).
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2">
                    {requirement.evidence.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-lg border border-white/[0.07] bg-[#040408] px-3.5 py-2.5 space-y-1"
                      >
                        <p className="text-[12.5px] leading-[1.6] text-[#d3d5e2] italic">
                          &ldquo;{ev.source_quote}&rdquo;
                        </p>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-[#7a7e93]">
                          <span className="text-violet-300">
                            {ev.evidence_type}
                          </span>
                          {ev.source_reference && (
                            <>
                              <span>·</span>
                              <span>{ev.source_reference}</span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Developer Review Transitions + Separate Client Confirmation Action */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {allowedNextStatuses.map((nextStatus) => (
              <button
                key={nextStatus}
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleStatusChange(nextStatus)}
                className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-2.5 text-[11.5px] text-[#c7c9d8] transition-colors hover:border-violet-400/45 hover:bg-violet-500/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
              >
                {busyAction === nextStatus && (
                  <Loader2 className="w-3 h-3 animate-spin" />
                )}
                <span>{STATUS_ACTION_LABELS[nextStatus]}</span>
              </button>
            ))}
          </div>

          {canClientConfirm ? (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => onRequestClientConfirm(requirement)}
              className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-400/[0.09] px-3 text-[11.5px] font-medium text-cyan-200 transition-colors hover:border-cyan-400/65 hover:bg-cyan-400/[0.16] disabled:opacity-50 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
              <span>Record Client Confirmation</span>
            </button>
          ) : (
            requirement.review_status !== "client_confirmed" &&
            !hasEvidence && (
              <span className="font-mono text-[10.5px] text-[#66697d]">
                Client confirmation requires supporting evidence
              </span>
            )
          )}
        </div>
      </div>
    </motion.div>
  );
}
