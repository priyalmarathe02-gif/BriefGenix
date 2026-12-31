"use client";

import {
  AlertCircle,
  Check,
  Copy,
  Edit3,
  Loader2,
  X,
} from "lucide-react";
import { useState } from "react";
import {
  PriorityBadge,
  QuestionStatusBadge,
} from "@/components/analysis/AnalysisBadges";
import { Button } from "@/components/ui/Button";
import { reviewService } from "@/lib/api/review";
import { formatDateTime } from "@/lib/utils/date";
import {
  ALLOWED_QUESTION_STATUS_TRANSITIONS,
  type PriorityLevel,
  type QuestionResponse,
  type QuestionStatus,
} from "@/types/analysis";

const QUESTION_ACTION_LABELS: Record<QuestionStatus, string> = {
  open: "Reopen",
  asked: "Mark Sent to Client",
  answered: "Mark Answered",
  dismissed: "Dismiss",
};

export function QuestionsReviewPanel({
  questions,
  onUpdated,
}: {
  questions: QuestionResponse[];
  onUpdated: (updated: QuestionResponse) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"all" | QuestionStatus>(
    "all",
  );
  const [copied, setCopied] = useState(false);

  const openOrAsked = questions.filter(
    (q) => q.status === "open" || q.status === "asked",
  );
  const visibleQuestions =
    statusFilter === "all"
      ? questions
      : questions.filter((q) => q.status === statusFilter);

  const handleCopyOpenQuestions = async () => {
    if (openOrAsked.length === 0) return;
    const formatted = openOrAsked
      .map((q, idx) => `${idx + 1}. [${q.priority.toUpperCase()}] ${q.question_text}`)
      .join("\n");
    await navigator.clipboard.writeText(formatted).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (questions.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.08] bg-[#06060b] px-6 py-12 text-center">
        <p className="text-[13.5px] font-medium text-[#e4e5ef]">
          No clarification questions generated
        </p>
        <p className="mt-1 text-[12.5px] text-[#83869b]">
          When unclear or missing requirements require client follow-up,
          clarification prompts appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#07070d] p-0.5">
          {(["all", "open", "asked", "answered", "dismissed"] as const).map(
            (st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-[11.5px] capitalize transition-colors cursor-pointer ${
                    active
                      ? "bg-white/[0.08] text-[#f4f4f8]"
                      : "text-[#7a7e93] hover:text-[#c7c9d8]"
                  }`}
                >
                  {st}
                </button>
              );
            },
          )}
        </div>

        {openOrAsked.length > 0 && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleCopyOpenQuestions()}
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-cyan-300" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>
              {copied
                ? "Copied client outreach list"
                : `Copy ${openOrAsked.length} open`}
            </span>
          </Button>
        )}
      </div>

      {visibleQuestions.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#06060b] px-6 py-8 text-center text-[12.5px] text-[#83869b]">
          No clarification questions match the &ldquo;{statusFilter}&rdquo;
          status filter.
        </div>
      ) : (
        <div className="space-y-3.5">
          {visibleQuestions.map((q) => (
            <QuestionCard key={q.id} question={q} onUpdated={onUpdated} />
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionCard({
  question,
  onUpdated,
}: {
  question: QuestionResponse;
  onUpdated: (updated: QuestionResponse) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(question.question_text);
  const [draftPriority, setDraftPriority] = useState<PriorityLevel>(
    question.priority,
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allowedTransitions =
    ALLOWED_QUESTION_STATUS_TRANSITIONS[question.status] ?? [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!draftText.trim()) {
      setErrorMsg("Clarification question text cannot be empty.");
      return;
    }

    const payload: { question_text?: string; priority?: PriorityLevel } = {};
    if (draftText.trim() !== question.question_text) {
      payload.question_text = draftText.trim();
    }
    if (draftPriority !== question.priority) {
      payload.priority = draftPriority;
    }

    if (Object.keys(payload).length === 0) {
      setEditing(false);
      return;
    }

    setBusyAction("edit");
    const res = await reviewService.updateQuestion(question.id, payload);
    setBusyAction(null);

    if (res.ok) {
      onUpdated(res.data);
      setEditing(false);
      return;
    }

    setErrorMsg(res.error.message);
  };

  const handleTransition = async (nextStatus: QuestionStatus) => {
    setErrorMsg(null);
    setBusyAction(nextStatus);
    const res = await reviewService.updateQuestion(question.id, {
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
          <PriorityBadge priority={question.priority} />
          <QuestionStatusBadge status={question.status} />
          {question.requirement_id && (
            <span className="font-mono text-[10.5px] text-[#7a7e93]">
              Req {question.requirement_id.slice(0, 8)}
            </span>
          )}
          {question.issue_id && (
            <span className="font-mono text-[10.5px] text-[#7a7e93]">
              Issue {question.issue_id.slice(0, 8)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10.5px] text-[#66697d]">
            {formatDateTime(question.updated_at)}
          </span>
          <button
            type="button"
            onClick={() => {
              setDraftText(question.question_text);
              setDraftPriority(question.priority);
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
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full resize-y rounded-lg border border-white/[0.1] bg-[#040408] p-2.5 text-[13px] text-[#f4f4f8] outline-none focus:border-violet-400/55"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <label
                htmlFor={`q-prio-${question.id}`}
                className="text-[11.5px] text-[#8b8e9f]"
              >
                Priority:
              </label>
              <select
                id={`q-prio-${question.id}`}
                value={draftPriority}
                onChange={(e) =>
                  setDraftPriority(e.target.value as PriorityLevel)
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
        <p className="text-[13.5px] leading-[1.6] text-[#f4f4f8]">
          {question.question_text}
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
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-2.5 text-[11.5px] text-[#c7c9d8] transition-colors hover:border-cyan-400/45 hover:bg-cyan-400/[0.08] hover:text-white disabled:opacity-50 cursor-pointer"
          >
            {busyAction === next && (
              <Loader2 className="w-3 h-3 animate-spin" />
            )}
            <span>{QUESTION_ACTION_LABELS[next]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
