import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  MinusCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from "lucide-react";
import type {
  BackendClassification,
  IssueStatus,
  IssueType,
  PriorityLevel,
  QuestionStatus,
  ReviewStatus,
} from "@/types/analysis";

const classificationStyles: Record<
  BackendClassification,
  { label: string; classes: string; icon: typeof CheckCircle2 }
> = {
  Confirmed: {
    label: "CONFIRMED",
    classes: "bg-cyan-400/[0.09] text-cyan-200 border-cyan-400/30",
    icon: CheckCircle2,
  },
  Unclear: {
    label: "UNCLEAR",
    classes: "bg-violet-400/[0.1] text-violet-200 border-violet-400/30",
    icon: AlertCircle,
  },
  Missing: {
    label: "MISSING",
    classes: "bg-fuchsia-500/[0.1] text-fuchsia-200 border-fuchsia-400/30",
    icon: MinusCircle,
  },
};

export function BackendClassificationBadge({
  classification,
}: {
  classification: BackendClassification;
}) {
  const cfg = classificationStyles[classification];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10.5px] tracking-wide ${cfg.classes}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

const reviewStatusStyles: Record<
  ReviewStatus,
  { label: string; classes: string; icon: typeof Sparkles }
> = {
  ai_suggested: {
    label: "AI Suggested",
    classes: "border-white/[0.12] bg-white/[0.04] text-[#c7c9d8]",
    icon: Sparkles,
  },
  needs_clarification: {
    label: "Needs Clarification",
    classes: "border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-200",
    icon: HelpCircle,
  },
  developer_approved: {
    label: "Developer Approved",
    classes: "border-violet-400/35 bg-violet-500/[0.12] text-violet-200",
    icon: UserCheck,
  },
  developer_rejected: {
    label: "Developer Rejected",
    classes: "border-rose-400/30 bg-rose-500/[0.08] text-rose-200",
    icon: XCircle,
  },
  client_confirmed: {
    label: "Client Confirmed",
    classes: "border-cyan-400/40 bg-cyan-400/[0.12] text-cyan-200",
    icon: ShieldCheck,
  },
  resolved: {
    label: "Resolved",
    classes: "border-emerald-400/30 bg-emerald-500/[0.08] text-emerald-200",
    icon: CheckCircle2,
  },
};

export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  const cfg = reviewStatusStyles[status];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cfg.classes}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}

const priorityStyles: Record<PriorityLevel, string> = {
  low: "border-white/[0.1] bg-white/[0.03] text-[#989bae]",
  medium: "border-violet-400/25 bg-violet-500/[0.08] text-violet-200",
  high: "border-amber-400/30 bg-amber-500/[0.08] text-amber-200",
  critical: "border-fuchsia-400/35 bg-fuchsia-500/[0.12] text-fuchsia-200",
};

export function PriorityBadge({ priority }: { priority: PriorityLevel }) {
  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10.5px] uppercase ${priorityStyles[priority]}`}
    >
      {priority}
    </span>
  );
}

export function IssueTypeBadge({ issueType }: { issueType: IssueType }) {
  return (
    <span className="inline-flex items-center gap-1 rounded border border-white/[0.1] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] uppercase text-[#c7c9d8]">
      <AlertTriangle className="w-2.5 h-2.5 text-violet-300" />
      <span>{issueType}</span>
    </span>
  );
}

const issueStatusClasses: Record<IssueStatus, string> = {
  open: "border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-200",
  in_review: "border-violet-400/30 bg-violet-500/[0.08] text-violet-200",
  resolved: "border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200",
  dismissed: "border-white/[0.1] bg-white/[0.03] text-[#7a7e93]",
};

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${issueStatusClasses[status]}`}
    >
      {status.replace("_", " ")}
    </span>
  );
}

const questionStatusClasses: Record<QuestionStatus, string> = {
  open: "border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-200",
  asked: "border-violet-400/30 bg-violet-500/[0.08] text-violet-200",
  answered: "border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-200",
  dismissed: "border-white/[0.1] bg-white/[0.03] text-[#7a7e93]",
};

export function QuestionStatusBadge({ status }: { status: QuestionStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize ${questionStatusClasses[status]}`}
    >
      {status}
    </span>
  );
}
