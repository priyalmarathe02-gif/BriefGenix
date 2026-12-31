"use client";

import { AlertCircle, Check, Edit3, Loader2, X } from "lucide-react";
import { useState } from "react";
import {
  IssueStatusBadge,
  IssueTypeBadge,
  PriorityBadge,
} from "@/components/analysis/AnalysisBadges";
import { Button } from "@/components/ui/Button";
import { reviewService } from "@/lib/api/review";
import { formatDateTime } from "@/lib/utils/date";
import {
  ALLOWED_ISSUE_STATUS_TRANSITIONS,
  type IssueResponse,
  type IssueStatus,
  type PriorityLevel,
} from "@/types/analysis";

const ISSUE_ACTION_LABELS: Record<IssueStatus, string> = {
  open: "Reopen",
  in_review: "Move to Review",
  resolved: "Resolve Issue",
  dismissed: "Dismiss",
};

export function IssuesReviewPanel({
  issues,
  onUpdated,
}: {
  issues: IssueResponse[];
  onUpdated: (updated: IssueResponse) => void;
}) {
  if (issues.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#06060b] px-6 py-12 text-center">
        <p className="text-[13.5px] font-medium text-[#e4e5ef]">
          No issues flagged in this analysis run
        </p>
        <p className="mt-1 text-[12.5px] text-[#83869b]">
          Ambiguities, conflicts, and unstated assumptions detected by the AI
          provider appear here for developer triage.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {issues.map((issue) => (
        <IssueCard key={issue.id} issue={issue} onUpdated={onUpdated} />
      ))}
    </div>
  );
}

function IssueCard({
  issue,
  onUpdated,
}: {
  issue: IssueResponse;
  onUpdated: (updated: IssueResponse) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftDesc, setDraftDesc] = useState(issue.description);
  const [draftSeverity, setDraftSeverity] = useState<PriorityLevel>(
    issue.severity,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allowedTransitions = ALLOWED_ISSUE_STATUS_TRANSITIONS[issue.status] ?? [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!draftDesc.trim()) {
      setErrorMsg("Issue description cannot be empty.");
      return;
    }

    const payload: { description?: string; severity?: PriorityLevel } = {};
    if (draftDesc.trim() !== issue.description) {
      payload.description = draftDesc.trim();
    }
    if (draftSeverity !== issue.severity) {
      payload.severity = draftSeverity;
    }

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setBusyAction("edit");
    const res = await reviewService.updateIssue(issue.id, payload);
    setBusyAction(null);

    if (res.ok) {
      onUpdated(res.data);
      setEditing(false);
      return;
    }

    setErrorMsg(res.error.message);
  };

  const handleTransition = async (nextStatus: IssueStatus) => {
    setErrorMsg(null);
    setBusyAction(nextStatus);
    const res = await reviewService.updateIssue(issue.id, {
      status: nextStatus,
    });
    setBusyAction(null);

    if (res.ok) {
      onUpdated(res.data);
      return;
    }

    setErrorMsg(res.error.message);
  };

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <IssueTypeBadge issueType={issue.issue_type} />
          <PriorityBadge priority={issue.severity} />
          <IssueStatusBadge status={issue.status} />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] text-[#66697d]">
            {formatDateTime(issue.updated_at)}
          </span>
          <button
            type="button"
            onClick={() => {
              setDraftDesc(issue.description);
              setDraftSeverity(issue.severity);
              setErrorMsg(null);
              setEditing((p) => !p);
            }}
            disabled={busyAction !== null}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.025] px-2 text-[11px] text-[#989bae] hover:border-white/[0.16] hover:text-white cursor-pointer"
          >
            <Edit3 className="w-3 h-3" />
            <span>{editing ? "Cancel" : "Edit"}</span>
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3">
          <textarea
            rows={2}
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            className="w-full resize-y rounded-lg border border-white/[0.1] bg-[#040408] p-2.5 text-[13px] text-[#f4f4f8] outline-none focus:border-violet-400/55"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor={`issue-sev-${issue.id}`}
                className="text-[11.5px] text-[#8b8e9f]"
              >
                Severity:
              </label>
              <select
                id={`issue-sev-${issue.id}`}
                value={draftSeverity}
                onChange={(e) =>
                  setDraftSeverity(e.target.value as PriorityLevel)
                }
                className="rounded-lg border border-white/[0.1] bg-[#040408] px-2.5 py-1 text-[12px] text-[#f4f4f8]"
              >
                <option value="low">low</option>
                <option value="medium">medium</option>
                <option value="high">high</option>
                <option value="critical">critical</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditing(false)}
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
                <span>Save</span>
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <p className="text-[13.5px] leading-[1.6] text-[#e4e5ef]">
          {issue.description}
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

      <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-3">
        {allowedTransitions.map((next) => (
          <button
            key={next}
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleTransition(next)}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-2.5 text-[11.5px] text-[#c7c9d8] transition-colors hover:border-violet-400/45 hover:bg-violet-500/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
          >
            {busyAction === next && (
              <Loader2 className="w-3 h-3 animate-spin" />
            )}
            <span>{ISSUE_ACTION_LABELS[next]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
