"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Edit3,
  FileText,
  HelpCircle,
  History,
  Loader2,
  Quote,
  Radar,
  RefreshCw,
  Save,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import {
  BackendClassificationBadge,
  PriorityBadge,
  ReviewStatusBadge,
} from "@/components/analysis/AnalysisBadges";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { EditableStringListSection } from "@/components/brief/EditableStringListSection";
import { Button } from "@/components/ui/Button";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { briefsService, normalizeBriefContent } from "@/lib/api/briefs";
import { projectsService } from "@/lib/api/projects";
import { requestsService } from "@/lib/api/requests";
import { formatDateTime } from "@/lib/utils/date";
import type {
  BriefContent,
  BriefFunctionalRequirement,
  BriefResponse,
  RevisionResponse,
} from "@/types/brief";
import type { ProjectWorkspaceData } from "@/types/project";

const BRIEF_SECTIONS_NAV = [
  { id: "brief-overview", label: "1. Overview" },
  { id: "brief-objectives", label: "2. Objectives" },
  { id: "brief-scope", label: "3. Scope" },
  { id: "brief-functional", label: "4. Functional Reqs" },
  { id: "brief-nfr", label: "5. Non-Functional" },
  { id: "brief-roles", label: "6. User Roles" },
  { id: "brief-workflows", label: "7. Workflows" },
  { id: "brief-technical", label: "8. Technical Reqs" },
  { id: "brief-constraints", label: "9. Constraints" },
  { id: "brief-questions", label: "10. Open Questions" },
  { id: "brief-risks", label: "11. Risks & Issues" },
  { id: "brief-acceptance", label: "12. Acceptance" },
];

export function BriefWorkspaceView({
  projectId,
  briefId,
}: {
  projectId: string;
  briefId: string;
}) {
  const router = useRouter();

  const [project, setProject] = useState<ProjectWorkspaceData | null>(null);
  const [savedBrief, setSavedBrief] = useState<BriefResponse | null>(null);
  const [draft, setDraft] = useState<BriefContent | null>(null);
  const [revisions, setRevisions] = useState<RevisionResponse[]>([]);
  const [fallbackOriginalText, setFallbackOriginalText] = useState<
    string | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{
    status: number;
    message: string;
  } | null>(null);

  const [changeDescription, setChangeDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    tone: "success" | "error" | "warning";
    message: string;
  } | null>(null);

  const [showOriginalRequest, setShowOriginalRequest] = useState(false);
  const [showRevisions, setShowRevisions] = useState(false);
  const [editingReqId, setEditingReqId] = useState<string | null>(null);
  const [editingReqText, setEditingReqText] = useState("");
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const [showExportDirtyPrompt, setShowExportDirtyPrompt] = useState(false);

  const loadBriefData = useCallback(async () => {
    setLoading(true);
    setErrorState(null);

    const [projRes, briefRes, revRes] = await Promise.all([
      projectsService.getProject(projectId),
      briefsService.getBrief(briefId),
      briefsService.listRevisions(briefId),
    ]);

    setLoading(false);

    if (!briefRes.ok) {
      setSavedBrief(null);
      setDraft(null);
      setErrorState({
        status: briefRes.error.status,
        message: briefRes.error.message,
      });
      return;
    }

    const normalized = normalizeBriefContent(briefRes.data.content);
    const fullBrief: BriefResponse = {
      ...briefRes.data,
      content: normalized,
    };

    setSavedBrief(fullBrief);
    setDraft(structuredClone(normalized));
    if (projRes.ok) {
      setProject(projRes.data);
    }
    if (revRes.ok) {
      setRevisions(revRes.data);
    }

    if (
      !normalized.source_metadata?.original_request_text &&
      normalized.source_metadata?.request_id
    ) {
      const reqRes = await requestsService.getRequest(
        normalized.source_metadata.request_id,
      );
      if (reqRes.ok) {
        setFallbackOriginalText(reqRes.data.original_text);
      }
    }
  }, [projectId, briefId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBriefData();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadBriefData]);

  const isDirty = useMemo(() => {
    if (!savedBrief || !draft) return false;
    return JSON.stringify(draft) !== JSON.stringify(savedBrief.content);
  }, [savedBrief, draft]);

  // Warn on tab close / full refresh when unsaved changes exist.
  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  const updateDraft = <K extends keyof BriefContent>(
    key: K,
    value: BriefContent[K],
  ) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSave = async (): Promise<BriefResponse | null> => {
    if (!draft || !savedBrief) return null;
    setStatusBanner(null);
    setSaving(true);

    const res = await briefsService.updateBrief(savedBrief.id, {
      content: draft,
      changeDescription,
    });
    setSaving(false);

    if (!res.ok) {
      setStatusBanner({
        tone: "error",
        message: res.error.message,
      });
      return null;
    }

    const updatedNormalized = normalizeBriefContent(res.data.content);
    const updatedBrief: BriefResponse = {
      ...res.data,
      content: updatedNormalized,
    };

    setSavedBrief(updatedBrief);
    setDraft(structuredClone(updatedNormalized));
    setChangeDescription("");
    setStatusBanner({
      tone: "success",
      message: "Brief edits saved and revision snapshot recorded.",
    });

    const revRes = await briefsService.listRevisions(savedBrief.id);
    if (revRes.ok) {
      setRevisions(revRes.data);
    }

    return updatedBrief;
  };

  const performPdfDownload = async () => {
    if (!savedBrief) return;
    setStatusBanner(null);
    setExporting(true);

    const res = await briefsService.exportBriefPdf(savedBrief.id);
    setExporting(false);

    if (!res.ok) {
      setStatusBanner({
        tone: "error",
        message: res.error.message,
      });
      return;
    }

    const objectUrl = URL.createObjectURL(res.data.blob);
    const anchor = document.createElement("a");
    anchor.href = objectUrl;
    anchor.download = res.data.filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

    setStatusBanner({
      tone: "success",
      message: `Exported ${res.data.filename} cleanly.`,
    });
  };

  const handleExportClick = () => {
    if (isDirty) {
      setShowExportDirtyPrompt(true);
      return;
    }
    void performPdfDownload();
  };

  const handleGuardedNavigate = (href: string) => {
    if (isDirty) {
      setPendingNavHref(href);
      return;
    }
    router.push(href);
  };

  const handleRequirementDescSave = (req: BriefFunctionalRequirement) => {
    if (!draft) return;
    const trimmed = editingReqText.trim();
    if (!trimmed) return;
    // Never elevate review_status or is_client_confirmed via brief editing.
    const nextReqs = draft.functional_requirements.map((item) =>
      item.id === req.id ? { ...item, description: trimmed } : item,
    );
    updateDraft("functional_requirements", nextReqs);
    setEditingReqId(null);
    setEditingReqText("");
  };

  const stats = useMemo(() => {
    const reqs = draft?.functional_requirements ?? [];
    return {
      clientConfirmed: reqs.filter(
        (r) => r.is_client_confirmed || r.review_status === "client_confirmed",
      ).length,
      developerApprovedOnly: reqs.filter(
        (r) =>
          !r.is_client_confirmed && r.review_status === "developer_approved",
      ).length,
      awaitingConfirmation: reqs.filter(
        (r) =>
          !r.is_client_confirmed && r.review_status !== "client_confirmed",
      ).length,
      openQuestions: draft?.open_questions.length ?? 0,
      unresolvedIssues: draft?.unresolved_issues.length ?? 0,
    };
  }, [draft]);

  const workspaceHref = `/dashboard/projects/${encodeURIComponent(projectId)}`;
  const briefListHref = `${workspaceHref}/brief`;
  const analysisHref = draft?.source_metadata?.analysis_id
    ? `${workspaceHref}/analysis/${encodeURIComponent(draft.source_metadata.analysis_id)}`
    : null;
  const originalRequestText =
    draft?.source_metadata?.original_request_text ?? fallbackOriginalText;
  const originLabel =
    draft?.source_metadata?.origin === "human_edited"
      ? "Human Edited"
      : "AI Generated";

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      {/* Sticky Brief Toolbar */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleGuardedNavigate(workspaceHref)}
              className="truncate font-mono text-[11.5px] leading-none text-[#8b8e9f] hover:text-[#f4f4f8] transition-colors cursor-pointer"
            >
              {project ? project.name : projectId}
            </button>
            <span className="text-[#454858]">/</span>
            <span className="font-mono text-[11.5px] leading-none text-[#c7c9d8] shrink-0">
              Brief {savedBrief ? `v${savedBrief.version}` : ""}
            </span>

            {savedBrief && (
              <span
                className={`hidden sm:inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] ${
                  isDirty
                    ? "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200"
                    : "border-cyan-400/25 bg-cyan-400/[0.08] text-cyan-200"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isDirty ? "bg-fuchsia-400 animate-pulse" : "bg-cyan-400"
                  }`}
                />
                <span>{isDirty ? "Unsaved Edits" : "All Changes Saved"}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleGuardedNavigate(workspaceHref)}
              className="hidden md:inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2.5 text-[12px] text-[#989bae] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Workspace</span>
            </button>

            {savedBrief && draft && (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleExportClick}
                  disabled={exporting || saving}
                >
                  {exporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Download className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span className="hidden sm:inline">
                    {exporting ? "Exporting..." : "Export PDF"}
                  </span>
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => void handleSave()}
                  disabled={!isDirty || saving}
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{saving ? "Saving..." : "Save Brief"}</span>
                </Button>
              </>
            )}

            <AuthHeaderAccount />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-7 w-72 rounded bg-white/[0.08]" />
            <div className="h-24 rounded-xl border border-white/[0.07] bg-[#07070d]" />
            <div className="h-72 rounded-xl border border-white/[0.07] bg-[#07070d]" />
          </div>
        ) : errorState ? (
          <div className="mx-auto mt-8 max-w-lg rounded-xl border border-fuchsia-400/25 bg-[#080810] p-6 text-center">
            <WifiOff className="mx-auto h-6 w-6 text-fuchsia-300" />
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">
              {errorState.status === 404
                ? "Brief Not Found"
                : "Unable to Load Project Brief"}
            </p>
            <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.15rem] font-medium text-[#f4f4f8]">
              Project brief unavailable
            </h1>
            <p className="mt-2 text-[13px] leading-[1.6] text-[#989bae]">
              {errorState.message}
            </p>
            <div className="mt-5 flex justify-center gap-2.5">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void loadBriefData()}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </Button>
              <Button href={briefListHref} variant="secondary" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Project Briefs</span>
              </Button>
            </div>
          </div>
        ) : savedBrief && draft ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-6"
          >
            {/* Status Banner */}
            <AnimatePresence>
              {statusBanner && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-[12.5px] ${
                    statusBanner.tone === "success"
                      ? "border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-100"
                      : statusBanner.tone === "warning"
                        ? "border-amber-400/30 bg-amber-400/[0.08] text-amber-100"
                        : "border-fuchsia-400/30 bg-fuchsia-500/[0.09] text-fuchsia-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {statusBanner.tone === "success" ? (
                      <CheckCircle2 className="h-4 w-4 text-cyan-300 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{statusBanner.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusBanner(null)}
                    className="text-white/60 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Brief Hero & Actions */}
            <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="rounded border border-cyan-400/25 bg-cyan-400/[0.08] px-2 py-0.5 text-cyan-200">
                    Brief v{savedBrief.version}
                  </span>
                  <span className="rounded border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 text-[#b4b7c7]">
                    {originLabel}
                  </span>
                  {draft.source_metadata?.request_version && (
                    <span className="text-[#8b8e9f]">
                      Source Request v{draft.source_metadata.request_version}
                    </span>
                  )}
                  <span className="text-[#454858]">·</span>
                  <span className="text-[#7a7e93]">
                    Updated {formatDateTime(savedBrief.updated_at)}
                  </span>
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-[1.35rem] font-medium tracking-[-0.02em] text-[#f4f4f8]">
                  {draft.source_metadata?.project_name ?? project?.name ?? "Project Brief"}
                </h1>
                <p className="text-[12.5px] leading-[1.6] text-[#989bae]">
                  Editable specification backed strictly by analyzed client
                  evidence. Developer approvals stay separated from explicit
                  client confirmations.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {analysisHref && (
                  <button
                    type="button"
                    onClick={() => handleGuardedNavigate(analysisHref)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-3 text-[12px] text-[#c7c9d8] hover:border-violet-400/40 hover:text-white cursor-pointer"
                  >
                    <Radar className="h-3.5 w-3.5 text-violet-300" />
                    <span>Review Analysis</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleGuardedNavigate(briefListHref)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-3 text-[12px] text-[#c7c9d8] hover:border-cyan-400/40 hover:text-white cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5 text-cyan-300" />
                  <span>All Brief Versions</span>
                </button>
              </div>
            </div>

            {/* Confirmation Distinction Metrics */}
            <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] sm:grid-cols-5">
              {[
                {
                  label: "Client Confirmed",
                  value: stats.clientConfirmed,
                  dot: "bg-cyan-400",
                },
                {
                  label: "Dev Approved Only",
                  value: stats.developerApprovedOnly,
                  dot: "bg-violet-400",
                },
                {
                  label: "Needs Confirmation",
                  value: stats.awaitingConfirmation,
                  dot: "bg-[#e839a8]",
                },
                {
                  label: "Open Questions",
                  value: stats.openQuestions,
                  dot: "bg-amber-300",
                },
                {
                  label: "Unresolved Issues",
                  value: stats.unresolvedIssues,
                  dot: "bg-fuchsia-400",
                },
              ].map((stat) => (
                <SpotlightCard
                  key={stat.label}
                  spotlightColor="rgba(139, 92, 246, 0.08)"
                  className="bg-[#07070d]/95 px-4 py-3"
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} />
                    <span className="text-[11px] text-[#8b8e9f]">
                      {stat.label}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-[17px] font-medium tabular-nums text-[#f4f4f8]">
                    {stat.value}
                  </p>
                </SpotlightCard>
              ))}
            </div>

            {/* Dirty Bar with Change Note */}
            {isDirty && (
              <div className="flex flex-col gap-3 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.06] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2 text-[12.5px] text-fuchsia-100">
                  <ShieldAlert className="h-4 w-4 text-fuchsia-300 shrink-0" />
                  <span>
                    You have unsaved edits. Save to record a new brief revision
                    in SQLite.
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={changeDescription}
                    onChange={(e) => setChangeDescription(e.target.value)}
                    placeholder="Optional revision note..."
                    maxLength={500}
                    className="h-8 w-56 rounded-lg border border-white/[0.12] bg-[#040409] px-2.5 text-[12px] text-[#f4f4f8] placeholder-[#6f7287] outline-none focus:border-violet-400/55"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setDraft(structuredClone(savedBrief.content));
                      setChangeDescription("");
                    }}
                  >
                    Discard
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() => void handleSave()}
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="h-3.5 w-3.5" />
                    )}
                    <span>Save Changes</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Main 2-Column Layout: Sticky Outline + 12 Brief Sections */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left Sticky Navigation & Traceability */}
              <aside className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
                <nav
                  aria-label="Brief sections navigation"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-4 space-y-2"
                >
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#7a7e93]">
                    Brief Sections (1–12)
                  </p>
                  <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
                    {BRIEF_SECTIONS_NAV.map((sec) => (
                      <a
                        key={sec.id}
                        href={`#${sec.id}`}
                        className="rounded-md px-2.5 py-1.5 text-[12px] text-[#989bae] transition-colors hover:bg-white/[0.04] hover:text-cyan-200"
                      >
                        {sec.label}
                      </a>
                    ))}
                  </div>
                </nav>

                {/* Immutable Original Request Drawer */}
                <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]">
                  <button
                    type="button"
                    onClick={() => setShowOriginalRequest((p) => !p)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-[12.5px] font-medium text-[#e4e5ef] hover:bg-white/[0.02] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Quote className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Original Client Request</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#7a7e93] transition-transform ${
                        showOriginalRequest ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {showOriginalRequest && (
                    <div className="border-t border-white/[0.06] bg-[#040408] p-4">
                      <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6e7287]">
                        Immutable Verbatim Source
                      </p>
                      <p className="whitespace-pre-wrap font-mono text-[11.5px] leading-[1.65] text-[#c7c9d8]">
                        {originalRequestText ?? "Not specified"}
                      </p>
                    </div>
                  )}
                </div>

                {/* Revision History Drawer */}
                <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]">
                  <button
                    type="button"
                    onClick={() => setShowRevisions((p) => !p)}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-[12.5px] font-medium text-[#e4e5ef] hover:bg-white/[0.02] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <History className="h-3.5 w-3.5 text-violet-300" />
                      <span>Revision History ({revisions.length})</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#7a7e93] transition-transform ${
                        showRevisions ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {showRevisions && (
                    <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] bg-[#040408] max-h-64 overflow-y-auto">
                      {revisions.length === 0 ? (
                        <p className="p-4 text-[12px] text-[#7a7e93]">
                          No revisions recorded yet.
                        </p>
                      ) : (
                        revisions.map((rev) => (
                          <div key={rev.id} className="px-4 py-2.5 space-y-1">
                            <p className="text-[12px] text-[#e4e5ef]">
                              {rev.change_description ?? "Revision snapshot"}
                            </p>
                            <p className="flex items-center gap-1 font-mono text-[10.5px] text-[#6e7287]">
                              <Clock className="h-3 w-3" />
                              <span>{formatDateTime(rev.created_at)}</span>
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </aside>

              {/* Right 12 Brief Sections Editor */}
              <div className="space-y-5 lg:col-span-8">
                {/* 1. Project Overview */}
                <section
                  id="brief-overview"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                    <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                      1. Project Overview
                    </h2>
                  </div>

                  <div>
                    <label
                      htmlFor="brief-overview-text"
                      className="block text-[11.5px] font-medium text-[#989bae]"
                    >
                      Executive Summary
                    </label>
                    <textarea
                      id="brief-overview-text"
                      rows={3}
                      value={draft.overview}
                      onChange={(e) => updateDraft("overview", e.target.value)}
                      placeholder="Not specified"
                      className="mt-1.5 w-full resize-y rounded-lg border border-white/[0.09] bg-[#040409] p-3 text-[13px] leading-[1.6] text-[#f4f4f8] placeholder-[#5e6175] outline-none focus:border-violet-400/55"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="brief-problem-text"
                      className="block text-[11.5px] font-medium text-[#989bae]"
                    >
                      Problem Statement
                    </label>
                    <textarea
                      id="brief-problem-text"
                      rows={2}
                      value={draft.problem_statement}
                      onChange={(e) =>
                        updateDraft("problem_statement", e.target.value)
                      }
                      placeholder="Not specified"
                      className="mt-1.5 w-full resize-y rounded-lg border border-white/[0.09] bg-[#040409] p-3 text-[13px] leading-[1.6] text-[#f4f4f8] placeholder-[#5e6175] outline-none focus:border-violet-400/55"
                    />
                  </div>
                </section>

                {/* 2. Objectives */}
                <section
                  id="brief-objectives"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
                    <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                      2. Objectives
                    </h2>
                  </div>
                  <textarea
                    id="brief-objective-text"
                    aria-label="Project objectives"
                    rows={3}
                    value={draft.objective}
                    onChange={(e) => updateDraft("objective", e.target.value)}
                    placeholder="Not specified"
                    className="w-full resize-y rounded-lg border border-white/[0.09] bg-[#040409] p-3 text-[13px] leading-[1.6] text-[#f4f4f8] placeholder-[#5e6175] outline-none focus:border-violet-400/55"
                  />
                </section>

                {/* 3. Project Scope & Deliverables */}
                <div id="brief-scope" className="space-y-4">
                  <EditableStringListSection
                    id="brief-functional-scope"
                    title="3. Project Scope (Confirmed & In-Scope)"
                    subtitle="Scoped items confirmed from client input or refined during human review."
                    items={draft.functional_scope}
                    emptyPlaceholder="To be confirmed"
                    addPlaceholder="Add confirmed scope statement..."
                    accent="cyan"
                    onChange={(next) => updateDraft("functional_scope", next)}
                  />
                  <EditableStringListSection
                    id="brief-deliverables"
                    title="Deliverables"
                    items={draft.deliverables}
                    emptyPlaceholder="To be confirmed"
                    addPlaceholder="Add project deliverable..."
                    accent="cyan"
                    onChange={(next) => updateDraft("deliverables", next)}
                  />
                </div>

                {/* 4. Functional Requirements (Strict Review & Evidence Separation) */}
                <section
                  id="brief-functional"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                        <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                          4. Functional Requirements
                        </h2>
                      </div>
                      <p className="mt-0.5 text-[12px] text-[#7a7e93]">
                        Preserves classification, evidence quotations, and
                        developer vs. client confirmation status.
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-[#6e7287]">
                      {draft.functional_requirements.length} requirements
                    </span>
                  </div>

                  {draft.functional_requirements.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/[0.08] px-4 py-3 font-mono text-[11.5px] text-[#7a7e93]">
                      To be confirmed
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {draft.functional_requirements.map((req) => {
                        const isClientConfirmed =
                          req.is_client_confirmed ||
                          req.review_status === "client_confirmed";
                        const isEditing = editingReqId === req.id;

                        return (
                          <div
                            key={req.id}
                            className="rounded-lg border border-white/[0.07] bg-[#040409] p-4 space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <BackendClassificationBadge
                                  classification={req.classification}
                                />
                                <ReviewStatusBadge status={req.review_status} />
                                {isClientConfirmed ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                                    <ShieldCheck className="h-3 w-3" />
                                    <span>Client Confirmed</span>
                                  </span>
                                ) : req.review_status === "developer_approved" ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-200">
                                    Developer Approved · Not Client Confirmed
                                  </span>
                                ) : null}
                              </div>

                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditing) {
                                    setEditingReqId(null);
                                  } else {
                                    setEditingReqId(req.id);
                                    setEditingReqText(req.description);
                                  }
                                }}
                                className="inline-flex h-6 items-center gap-1 rounded border border-white/[0.08] bg-white/[0.02] px-2 text-[11px] text-[#989bae] hover:text-white cursor-pointer"
                              >
                                <Edit3 className="h-3 w-3" />
                                <span>{isEditing ? "Cancel" : "Edit Wording"}</span>
                              </button>
                            </div>

                            {isEditing ? (
                              <div className="flex items-start gap-2">
                                <textarea
                                  rows={2}
                                  value={editingReqText}
                                  onChange={(e) =>
                                    setEditingReqText(e.target.value)
                                  }
                                  className="flex-1 rounded-lg border border-violet-400/50 bg-[#07070d] p-2 text-[12.5px] text-[#f4f4f8] outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleRequirementDescSave(req)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/35 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/20 cursor-pointer"
                                  aria-label="Save requirement wording"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <p className="text-[13px] leading-[1.6] text-[#e4e5ef]">
                                {req.description}
                              </p>
                            )}

                            {req.evidence.length > 0 ? (
                              <div className="space-y-1 border-t border-white/[0.05] pt-2">
                                {req.evidence.map((ev) => (
                                  <p
                                    key={ev.id}
                                    className="font-mono text-[11px] leading-[1.5] text-[#8b8e9f]"
                                  >
                                    <span className="text-cyan-300/80">
                                      Evidence:
                                    </span>{" "}
                                    &ldquo;{ev.source_quote}&rdquo;
                                    {ev.source_reference
                                      ? ` (${ev.source_reference})`
                                      : ""}
                                  </p>
                                ))}
                              </div>
                            ) : (
                              <p className="font-mono text-[10.5px] text-[#6e7287]">
                                No client quote recorded — requires explicit
                                confirmation before treating as confirmed scope.
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 5. Non-Functional Requirements */}
                <EditableStringListSection
                  id="brief-nfr"
                  title="5. Non-Functional Requirements"
                  subtitle="Performance, security, reliability, and availability constraints."
                  items={draft.non_functional_requirements}
                  emptyPlaceholder="Not specified"
                  addPlaceholder="Add non-functional requirement..."
                  accent="violet"
                  onChange={(next) =>
                    updateDraft("non_functional_requirements", next)
                  }
                />

                {/* 6. User Roles */}
                <EditableStringListSection
                  id="brief-roles"
                  title="6. User Roles"
                  subtitle="Distinct personas and access responsibilities."
                  items={draft.user_roles}
                  emptyPlaceholder="Not specified"
                  addPlaceholder="Add user role (e.g. Clinic Administrator)..."
                  accent="violet"
                  onChange={(next) => updateDraft("user_roles", next)}
                />

                {/* 7. Workflows */}
                <EditableStringListSection
                  id="brief-workflows"
                  title="7. Workflows"
                  subtitle="Primary end-to-end operational flows."
                  items={draft.workflows}
                  emptyPlaceholder="Not specified"
                  addPlaceholder="Add workflow step or flow..."
                  accent="cyan"
                  onChange={(next) => updateDraft("workflows", next)}
                />

                {/* 8. Technical Requirements */}
                <EditableStringListSection
                  id="brief-technical"
                  title="8. Technical Requirements"
                  subtitle="Integrations, architecture, and runtime specifications."
                  items={draft.technical_requirements}
                  emptyPlaceholder="Not specified"
                  addPlaceholder="Add technical requirement..."
                  accent="cyan"
                  onChange={(next) =>
                    updateDraft("technical_requirements", next)
                  }
                />

                {/* 9. Constraints and Dependencies */}
                <div id="brief-constraints" className="space-y-4">
                  <EditableStringListSection
                    id="brief-constraints-list"
                    title="9. Constraints"
                    subtitle="Regulatory, timeline, or platform boundaries."
                    items={draft.constraints}
                    emptyPlaceholder="Not specified"
                    addPlaceholder="Add project constraint..."
                    accent="fuchsia"
                    onChange={(next) => updateDraft("constraints", next)}
                  />
                  <EditableStringListSection
                    id="brief-dependencies-list"
                    title="Dependencies"
                    subtitle="Third-party services, APIs, or external milestones."
                    items={draft.dependencies}
                    emptyPlaceholder="Not specified"
                    addPlaceholder="Add external dependency..."
                    accent="fuchsia"
                    onChange={(next) => updateDraft("dependencies", next)}
                  />
                </div>

                {/* 10. Open Questions */}
                <section
                  id="brief-questions"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-amber-300" />
                      <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                        10. Open Questions
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-[#6e7287]">
                      {draft.open_questions.length +
                        draft.unresolved_questions.length}{" "}
                      items
                    </span>
                  </div>

                  {draft.open_questions.length > 0 && (
                    <div className="space-y-2">
                      {draft.open_questions.map((q) => (
                        <div
                          key={q.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-[#040409] px-3.5 py-2.5"
                        >
                          <p className="text-[12.5px] text-[#e4e5ef]">
                            {q.question_text}
                          </p>
                          <div className="flex items-center gap-2">
                            <PriorityBadge priority={q.priority} />
                            <span className="rounded border border-white/[0.09] px-1.5 py-0.5 font-mono text-[10px] text-[#989bae]">
                              {q.status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <EditableStringListSection
                    id="brief-unresolved-questions"
                    title="Additional Unresolved Client Questions"
                    items={draft.unresolved_questions}
                    emptyPlaceholder={
                      draft.open_questions.length > 0
                        ? "All additional question notes covered above"
                        : "None"
                    }
                    addPlaceholder="Add open clarification question..."
                    accent="slate"
                    onChange={(next) => updateDraft("unresolved_questions", next)}
                  />
                </section>

                {/* 11. Risks & Issues */}
                <section
                  id="brief-risks"
                  className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-fuchsia-300" />
                    <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                      11. Risks, Issues & Confirmation Queue
                    </h2>
                  </div>

                  {draft.unresolved_issues.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-white/[0.08] px-4 py-3 font-mono text-[11.5px] text-[#7a7e93]">
                      No unresolved ambiguity or conflict issues.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {draft.unresolved_issues.map((issue) => (
                        <div
                          key={issue.id}
                          className="rounded-lg border border-white/[0.07] bg-[#040409] px-3.5 py-2.5 space-y-1.5"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded border border-fuchsia-400/25 bg-fuchsia-500/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-fuchsia-200">
                              {issue.issue_type}
                            </span>
                            <PriorityBadge priority={issue.severity} />
                            <span className="font-mono text-[10.5px] text-[#7a7e93]">
                              {issue.status}
                            </span>
                          </div>
                          <p className="text-[12.5px] text-[#d3d5e2]">
                            {issue.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <EditableStringListSection
                    id="brief-assumptions"
                    title="Assumptions Requiring Confirmation"
                    items={draft.assumptions_requiring_confirmation}
                    emptyPlaceholder="None"
                    addPlaceholder="Add assumption needing client verification..."
                    accent="fuchsia"
                    onChange={(next) =>
                      updateDraft("assumptions_requiring_confirmation", next)
                    }
                  />

                  {draft.items_requiring_client_confirmation.length > 0 && (
                    <div className="rounded-lg border border-white/[0.07] bg-[#040409] p-3.5 space-y-2">
                      <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#989bae]">
                        Items Still Requiring Client Confirmation (
                        {draft.items_requiring_client_confirmation.length})
                      </p>
                      <ul className="space-y-1.5 text-[12px] text-[#b4b7c7]">
                        {draft.items_requiring_client_confirmation.map(
                          (item) => (
                            <li key={item.requirement_id}>
                              <span className="font-mono text-cyan-300/80">
                                [{item.classification} · {item.review_status}]
                              </span>{" "}
                              {item.description}
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                  )}
                </section>

                {/* 12. Acceptance Criteria */}
                <EditableStringListSection
                  id="brief-acceptance"
                  title="12. Acceptance Criteria"
                  subtitle="Observable conditions required to sign off engineering delivery."
                  items={draft.acceptance_criteria}
                  emptyPlaceholder="Not specified"
                  addPlaceholder="Add measurable acceptance criterion..."
                  accent="cyan"
                  onChange={(next) => updateDraft("acceptance_criteria", next)}
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </main>

      {/* Unsaved-Changes Navigation Protection Modal */}
      {pendingNavHref && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#07070d] p-6 space-y-4">
            <h2 className="font-[family-name:var(--font-display)] text-[1.1rem] font-medium text-[#f4f4f8]">
              Unsaved Brief Edits
            </h2>
            <p className="text-[13px] leading-[1.6] text-[#989bae]">
              You have unsaved changes in this project brief. Save before
              leaving or discard your draft edits.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setPendingNavHref(null)}
              >
                Stay Here
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = pendingNavHref;
                  setPendingNavHref(null);
                  router.push(target);
                }}
              >
                Discard & Leave
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  const target = pendingNavHref;
                  const saved = await handleSave();
                  if (saved) {
                    setPendingNavHref(null);
                    router.push(target);
                  }
                }}
                disabled={saving}
              >
                Save & Continue
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Save-Before-PDF Export Guard Modal */}
      {showExportDirtyPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#07070d] p-6 space-y-4">
            <h2 className="font-[family-name:var(--font-display)] text-[1.1rem] font-medium text-[#f4f4f8]">
              Save edits before exporting PDF?
            </h2>
            <p className="text-[13px] leading-[1.6] text-[#989bae]">
              PDF exports are rendered server-side from your last saved brief.
              Save your current changes first so they appear in the exported PDF.
            </p>
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowExportDirtyPrompt(false)}
              >
                Cancel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setShowExportDirtyPrompt(false);
                  void performPdfDownload();
                }}
              >
                Export Saved Version
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  setShowExportDirtyPrompt(false);
                  const saved = await handleSave();
                  if (saved) {
                    void performPdfDownload();
                  }
                }}
                disabled={saving}
              >
                Save & Export PDF
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
