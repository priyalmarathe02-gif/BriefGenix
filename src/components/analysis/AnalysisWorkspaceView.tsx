"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  FileText,
  HelpCircle,
  ListChecks,
  Loader2,
  Plus,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { ClientConfirmationModal } from "@/components/analysis/ClientConfirmationModal";
import { IssuesReviewPanel } from "@/components/analysis/IssuesReviewPanel";
import { QuestionsReviewPanel } from "@/components/analysis/QuestionsReviewPanel";
import { RequirementReviewCard } from "@/components/analysis/RequirementReviewCard";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { Button } from "@/components/ui/Button";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { analysisService } from "@/lib/api/analysis";
import { briefsService } from "@/lib/api/briefs";
import { projectsService } from "@/lib/api/projects";
import { formatDateTime } from "@/lib/utils/date";
import type {
  AnalysisResponse,
  BackendClassification,
  IssueResponse,
  QuestionResponse,
  RequirementResponse,
  ReviewStatus,
} from "@/types/analysis";
import type { ProjectWorkspaceData } from "@/types/project";

type ActiveTab = "requirements" | "issues" | "questions";

export function AnalysisWorkspaceView({
  projectId,
  analysisId,
}: {
  projectId: string;
  analysisId: string;
}) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectWorkspaceData | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [generatingBrief, setGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<{
    status: number;
    message: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>("requirements");
  const [classificationFilter, setClassificationFilter] = useState<
    "All" | BackendClassification
  >("All");
  const [reviewFilter, setReviewFilter] = useState<"all" | ReviewStatus>("all");
  const [showOriginalText, setShowOriginalText] = useState(false);
  const [confirmingReq, setConfirmingReq] =
    useState<RequirementResponse | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);

    const [projRes, analysisRes] = await Promise.all([
      projectsService.getProject(projectId),
      analysisService.getAnalysis(analysisId),
    ]);

    setLoading(false);

    if (!analysisRes.ok) {
      setAnalysis(null);
      setErrorState({
        status: analysisRes.error.status,
        message: analysisRes.error.message,
      });
      return;
    }

    setAnalysis(analysisRes.data);
    if (projRes.ok) {
      setProject(projRes.data);
    }
  }, [projectId, analysisId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadData]);

  const counts = useMemo(() => {
    const reqs = analysis?.requirements ?? [];
    const qs = analysis?.questions ?? [];
    return {
      confirmed: reqs.filter((r) => r.classification === "Confirmed").length,
      unclear: reqs.filter((r) => r.classification === "Unclear").length,
      missing: reqs.filter((r) => r.classification === "Missing").length,
      issues: analysis?.issues.length ?? 0,
      openQuestions: qs.filter(
        (q) => q.status === "open" || q.status === "asked",
      ).length,
      clientConfirmed: reqs.filter(
        (r) => r.review_status === "client_confirmed",
      ).length,
    };
  }, [analysis]);

  const filteredRequirements = useMemo(() => {
    const reqs = analysis?.requirements ?? [];
    return reqs.filter((r) => {
      const clsMatch =
        classificationFilter === "All" ||
        r.classification === classificationFilter;
      const revMatch =
        reviewFilter === "all" || r.review_status === reviewFilter;
      return clsMatch && revMatch;
    });
  }, [analysis, classificationFilter, reviewFilter]);

  const handleRequirementUpdated = (updated: RequirementResponse) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            requirements: prev.requirements.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          }
        : prev,
    );
  };

  const handleIssueUpdated = (updated: IssueResponse) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            issues: prev.issues.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          }
        : prev,
    );
  };

  const handleQuestionUpdated = (updated: QuestionResponse) => {
    setAnalysis((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          }
        : prev,
    );
  };

  const workspaceHref = `/dashboard/projects/${encodeURIComponent(projectId)}`;
  const requirementsHref = `${workspaceHref}/requirements`;

  const handleGenerateBrief = async () => {
    if (!analysis) return;
    setBriefError(null);
    setGeneratingBrief(true);
    const res = await briefsService.generateBrief({
      projectId,
      requestId: analysis.request_id ?? undefined,
      analysisId: analysis.analysis_id,
    });
    setGeneratingBrief(false);

    if (res.ok) {
      router.push(
        `${workspaceHref}/brief/${encodeURIComponent(res.data.id)}`,
      );
      return;
    }

    setBriefError(res.error.message);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <Link
              href={workspaceHref}
              className="truncate font-mono text-[11.5px] leading-none text-[#8b8e9f] hover:text-[#f4f4f8] transition-colors"
            >
              {project ? project.name : projectId}
            </Link>
            <span className="text-[#454858]">/</span>
            <span className="font-mono text-[11.5px] leading-none text-[#c7c9d8] shrink-0">
              Analysis {analysis ? `v${analysis.request_version}` : ""}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button href={workspaceHref} variant="ghost" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Project Workspace</span>
            </Button>
            <Button href={requirementsHref} variant="secondary" size="sm">
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Request</span>
            </Button>
            {analysis && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void handleGenerateBrief()}
                disabled={generatingBrief}
              >
                {generatingBrief ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5" />
                )}
                <span>
                  {generatingBrief ? "Generating..." : "Generate Brief"}
                </span>
              </Button>
            )}
            <AuthHeaderAccount />
          </div>
        </div>
      </header>
      {briefError && (
        <div className="mx-auto mt-4 w-full max-w-6xl px-4 sm:px-6">
          <div className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] px-4 py-3 text-[12.5px] text-fuchsia-200">
            {briefError}
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-6 w-72 rounded bg-white/[0.08]" />
            <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] sm:grid-cols-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-20 bg-[#07070d]" />
              ))}
            </div>
            <div className="h-64 rounded-xl border border-white/[0.07] bg-[#07070d]" />
          </div>
        ) : errorState ? (
          <div className="mx-auto mt-8 max-w-lg rounded-xl border border-fuchsia-400/25 bg-[#080810] p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
              <WifiOff className="w-5 h-5" />
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">
              {errorState.status === 404
                ? "Analysis Run Not Found"
                : "Unable to Load Analysis"}
            </p>
            <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.15rem] font-medium text-[#f4f4f8]">
              Analysis results unavailable
            </h1>
            <p className="mt-2 text-[13px] leading-[1.6] text-[#989bae]">
              {errorState.message}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void loadData()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </Button>
              <Button href={requirementsHref} variant="secondary" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Requirements</span>
              </Button>
            </div>
          </div>
        ) : analysis ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-7"
          >
            {/* Header & Metadata */}
            <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#7a7e93]">
                  <Link
                    href={workspaceHref}
                    className="hover:text-cyan-300 transition-colors"
                  >
                    Project Workspace
                  </Link>
                  <span>→</span>
                  <Link
                    href={requirementsHref}
                    className="hover:text-cyan-300 transition-colors"
                  >
                    Client Request v{analysis.request_version}
                  </Link>
                  <span>→</span>
                  <span className="text-cyan-300">
                    Analysis & Clarification Workspace
                  </span>
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
                  Analysis Results & Review ·{" "}
                  {project ? project.name : `v${analysis.request_version}`}
                </h1>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#8b8e9f]">
                  <span>Run: {analysis.analysis_id.slice(0, 8)}</span>
                  <span>·</span>
                  <span>
                    Provider: {analysis.provider ?? "unspecified"}
                  </span>
                  <span>·</span>
                  <span className="text-cyan-300 capitalize">
                    Status: {analysis.status}
                  </span>
                  <span>·</span>
                  <span>{formatDateTime(analysis.created_at)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowOriginalText((prev) => !prev)}
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-white/[0.09] bg-white/[0.025] px-3 text-[12px] text-[#c7c9d8] transition-colors hover:border-white/[0.18] hover:text-white cursor-pointer shrink-0"
              >
                <FileText className="w-3.5 h-3.5 text-violet-300" />
                <span>Original Request (v{analysis.request_version})</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showOriginalText ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>

            {/* Expandable Verbatim Original Request Box */}
            <AnimatePresence initial={false}>
              {showOriginalText && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  className="overflow-hidden"
                >
                  <div className="rounded-xl border border-white/[0.08] bg-[#05050a] p-5 space-y-2">
                    <div className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7a7e93]">
                      <span>
                        Verbatim Client Request (v{analysis.request_version})
                      </span>
                      <span>
                        {analysis.original_text.length.toLocaleString()} chars
                      </span>
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[13px] leading-[1.7] text-[#d3d5e2]">
                      {analysis.original_text}
                    </pre>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Summary Metrics Strip */}
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] gap-[1px] sm:grid-cols-3 lg:grid-cols-6">
              {[
                {
                  label: "Confirmed",
                  value: counts.confirmed,
                  dot: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]",
                  spotlight: "rgba(34, 211, 238, 0.12)",
                },
                {
                  label: "Unclear",
                  value: counts.unclear,
                  dot: "bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.65)]",
                  spotlight: "rgba(139, 92, 246, 0.14)",
                },
                {
                  label: "Missing",
                  value: counts.missing,
                  dot: "bg-[#e839a8] shadow-[0_0_8px_rgba(232,57,168,0.65)]",
                  spotlight: "rgba(232, 57, 168, 0.12)",
                },
                {
                  label: "Client Confirmed",
                  value: counts.clientConfirmed,
                  dot: "bg-cyan-300",
                  spotlight: "rgba(34, 211, 238, 0.1)",
                },
                {
                  label: "Issues",
                  value: counts.issues,
                  dot: "bg-amber-300",
                  spotlight: "rgba(251, 191, 36, 0.08)",
                },
                {
                  label: "Open Questions",
                  value: counts.openQuestions,
                  dot: "bg-white/75",
                  spotlight: "rgba(255, 255, 255, 0.06)",
                },
              ].map((stat) => (
                <SpotlightCard
                  key={stat.label}
                  spotlightColor={stat.spotlight}
                  className="bg-[#07070d]/95 px-4 py-3.5 transition-colors hover:bg-[#0b0b14]"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} />
                    <span className="text-[11px] text-[#8b8e9f]">
                      {stat.label}
                    </span>
                  </div>
                  <p className="mt-2 font-[family-name:var(--font-mono)] text-[18px] font-medium tabular-nums text-[#f4f4f8]">
                    {stat.value}
                  </p>
                </SpotlightCard>
              ))}
            </div>

            {/* Section Tabs */}
            <div className="flex flex-col gap-3 border-b border-white/[0.06] pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="tablist"
                aria-label="Analysis review sections"
                className="inline-flex rounded-lg border border-white/[0.08] bg-[#07070d] p-1 self-start"
              >
                {[
                  {
                    id: "requirements" as const,
                    label: "Requirements",
                    count: analysis.requirements.length,
                    icon: ListChecks,
                  },
                  {
                    id: "issues" as const,
                    label: "Issues",
                    count: analysis.issues.length,
                    icon: AlertTriangle,
                  },
                  {
                    id: "questions" as const,
                    label: "Clarifications",
                    count: analysis.questions.length,
                    icon: HelpCircle,
                  },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`relative inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? "text-[#f4f4f8]"
                          : "text-[#7a7e93] hover:text-[#c7c9d8]"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="analysis-section-tab"
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          }}
                          className="absolute inset-0 rounded-md border border-white/[0.1] bg-white/[0.07]"
                        />
                      )}
                      <Icon className="relative z-10 w-3.5 h-3.5" />
                      <span className="relative z-10">{tab.label}</span>
                      <span className="relative z-10 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-[#989bae]">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeTab === "requirements" && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#07070d] p-0.5">
                    {(["All", "Confirmed", "Unclear", "Missing"] as const).map(
                      (cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => setClassificationFilter(cls)}
                          className={`rounded-md px-2.5 py-1 text-[11.5px] transition-colors cursor-pointer ${
                            classificationFilter === cls
                              ? "bg-white/[0.08] text-[#f4f4f8]"
                              : "text-[#7a7e93] hover:text-[#c7c9d8]"
                          }`}
                        >
                          {cls}
                        </button>
                      ),
                    )}
                  </div>

                  <select
                    aria-label="Filter by review status"
                    value={reviewFilter}
                    onChange={(e) =>
                      setReviewFilter(e.target.value as "all" | ReviewStatus)
                    }
                    className="h-8 rounded-lg border border-white/[0.08] bg-[#07070d] px-2.5 text-[11.5px] text-[#c7c9d8] outline-none"
                  >
                    <option value="all">All Review States</option>
                    <option value="ai_suggested">AI Suggested</option>
                    <option value="needs_clarification">
                      Needs Clarification
                    </option>
                    <option value="developer_approved">
                      Developer Approved
                    </option>
                    <option value="developer_rejected">
                      Developer Rejected
                    </option>
                    <option value="client_confirmed">Client Confirmed</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
              )}
            </div>

            {/* Tab Panel Content */}
            {activeTab === "requirements" && (
              <section aria-label="Extracted requirements" className="space-y-4">
                {filteredRequirements.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.08] bg-[#06060b] px-6 py-12 text-center">
                    <p className="text-[13.5px] font-medium text-[#e4e5ef]">
                      No requirements match the selected filters
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#83869b]">
                      Adjust classification or review status filters to inspect
                      other findings.
                    </p>
                  </div>
                ) : (
                  filteredRequirements.map((req, idx) => (
                    <RequirementReviewCard
                      key={req.id}
                      requirement={req}
                      index={idx}
                      onUpdated={handleRequirementUpdated}
                      onRequestClientConfirm={setConfirmingReq}
                    />
                  ))
                )}
              </section>
            )}

            {activeTab === "issues" && (
              <section aria-label="Analysis issues">
                <IssuesReviewPanel
                  issues={analysis.issues}
                  onUpdated={handleIssueUpdated}
                />
              </section>
            )}

            {activeTab === "questions" && (
              <section aria-label="Clarification questions">
                <QuestionsReviewPanel
                  questions={analysis.questions}
                  onUpdated={handleQuestionUpdated}
                />
              </section>
            )}
          </motion.div>
        ) : null}
      </main>

      <ClientConfirmationModal
        requirement={confirmingReq}
        onClose={() => setConfirmingReq(null)}
        onConfirmed={(updated) => {
          handleRequirementUpdated(updated);
          setConfirmingReq(null);
        }}
      />
    </div>
  );
}
