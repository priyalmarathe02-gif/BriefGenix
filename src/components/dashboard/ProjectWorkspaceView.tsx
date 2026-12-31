"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  FileText,
  HelpCircle,
  Inbox,
  Radar,
  RefreshCw,
  Trash2,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { DeleteProjectModal } from "@/components/dashboard/DeleteProjectModal";
import { Button } from "@/components/ui/Button";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { analysisService } from "@/lib/api/analysis";
import { briefsService } from "@/lib/api/briefs";
import { projectsService } from "@/lib/api/projects";
import { formatDateTime } from "@/lib/utils/date";
import type { AnalysisResponse } from "@/types/analysis";
import type { BriefResponse } from "@/types/brief";
import type { ProjectWorkspaceData } from "@/types/project";

export function ProjectWorkspaceSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10 space-y-6">
      <div className="h-5 w-32 animate-pulse rounded bg-white/[0.06]" />
      <div className="space-y-3">
        <div className="h-7 w-72 animate-pulse rounded bg-white/[0.08]" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-white/[0.05]" />
      </div>
      <div className="grid grid-cols-2 gap-[1px] overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] sm:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="h-20 animate-pulse bg-[#07070d]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 h-64 animate-pulse rounded-xl border border-white/[0.07] bg-[#07070d]" />
        <div className="lg:col-span-4 h-64 animate-pulse rounded-xl border border-white/[0.07] bg-[#07070d]" />
      </div>
    </div>
  );
}

export function ProjectWorkspaceView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectWorkspaceData | null>(null);
  const [latestAnalysis, setLatestAnalysis] = useState<AnalysisResponse | null>(
    null,
  );
  const [latestBrief, setLatestBrief] = useState<BriefResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorState, setErrorState] = useState<{
    status: number;
    message: string;
  } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorState(null);

    const [res, analysesRes, briefsRes] = await Promise.all([
      projectsService.getProject(projectId),
      analysisService.listProjectAnalyses(projectId),
      briefsService.listProjectBriefs(projectId),
    ]);
    setLoading(false);

    if (res.ok) {
      setProject(res.data);
      const completed = analysesRes.ok
        ? analysesRes.data.find((a) => a.status === "completed") ??
          analysesRes.data[0] ??
          null
        : null;
      setLatestAnalysis(completed);
      setLatestBrief(
        briefsRes.ok && briefsRes.data.items.length > 0
          ? briefsRes.data.items[0]
          : null,
      );
      return;
    }

    setProject(null);
    setLatestAnalysis(null);
    setLatestBrief(null);
    setErrorState({
      status: res.error.status,
      message: res.error.message,
    });
  }, [projectId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadWorkspace();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadWorkspace]);

  const requirementsInputHref = `/dashboard/projects/${encodeURIComponent(projectId)}/requirements`;
  const briefIndexHref = `/dashboard/projects/${encodeURIComponent(projectId)}/brief`;
  const latestBriefHref = latestBrief
    ? `${briefIndexHref}/${encodeURIComponent(latestBrief.id)}`
    : briefIndexHref;
  const latestAnalysisHref = latestAnalysis
    ? `/dashboard/projects/${encodeURIComponent(projectId)}/analysis/${encodeURIComponent(latestAnalysis.analysis_id)}`
    : null;

  const confirmedCount = latestAnalysis
    ? latestAnalysis.requirements.filter((r) => r.classification === "Confirmed")
        .length
    : null;
  const unclearCount = latestAnalysis
    ? latestAnalysis.requirements.filter((r) => r.classification === "Unclear")
        .length
    : null;
  const missingCount = latestAnalysis
    ? latestAnalysis.requirements.filter((r) => r.classification === "Missing")
        .length
    : null;
  const openQuestionsCount = latestAnalysis
    ? latestAnalysis.questions.filter(
        (q) => q.status === "open" || q.status === "asked",
      ).length
    : null;
  const briefStatusLabel = latestBrief
    ? `v${latestBrief.version} · ${
        latestBrief.content.source_metadata?.origin === "human_edited"
          ? "Human Edited"
          : "Generated"
      }`
    : "Not generated";

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      {/* Compact Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <Link
              href="/dashboard"
              className="font-mono text-[11.5px] leading-none text-[#8b8e9f] hover:text-[#f4f4f8] transition-colors"
            >
              Workspace
            </Link>
            <span className="text-[#454858]">/</span>
            <span className="truncate font-mono text-[11.5px] leading-none text-[#c7c9d8]">
              {project ? project.name : projectId}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button href="/dashboard" variant="ghost" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Dashboard</span>
            </Button>

            {project && (
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.025] px-3 text-[12px] leading-none text-[#989bae] transition-colors hover:border-fuchsia-400/40 hover:bg-fuchsia-500/[0.08] hover:text-fuchsia-200 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            )}
            <AuthHeaderAccount />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <ProjectWorkspaceSkeleton />
        ) : errorState ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="mx-auto mt-8 max-w-lg rounded-xl border border-fuchsia-400/25 bg-[#080810] p-6 text-center"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
              <WifiOff className="w-5 h-5" />
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">
              {errorState.status === 404
                ? "Project Not Found"
                : errorState.status === 422
                  ? "Invalid Project Identifier"
                  : "Backend Connection Error"}
            </p>
            <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.15rem] font-medium text-[#f4f4f8]">
              Unable to load project workspace
            </h1>
            <p className="mt-2 text-[13px] leading-[1.6] text-[#989bae]">
              {errorState.message}
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void loadWorkspace()}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </Button>
              <Button href="/dashboard" variant="secondary" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Dashboard</span>
              </Button>
            </div>
          </motion.div>
        ) : project ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-7"
          >
            {/* Workspace Hero Band */}
            <div className="flex flex-col gap-5 border-b border-white/[0.06] pb-7 lg:flex-row lg:items-end lg:justify-between">
              <div className="space-y-2.5 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2.5">
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#7a7e93] transition-colors hover:text-cyan-300"
                  >
                    <ArrowLeft className="w-3 h-3" />
                    <span>Dashboard</span>
                  </Link>
                  <span className="text-[#454858]">·</span>
                  <span className="font-mono text-[11px] text-[#6e7287]">
                    UUID: {project.id}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-cyan-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 animate-pulse" />
                    <span>
                      {project.requestsTotal > 0
                        ? "Requests Recorded"
                        : "Initialized"}
                    </span>
                  </span>
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
                  {project.name}
                </h1>

                <p className="text-[13.5px] leading-[1.65] text-[#989bae]">
                  {project.description ?? "No project description provided."}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Button
                  href={requirementsInputHref}
                  prefetch={false}
                  variant="primary"
                  size="md"
                >
                  <span>Add Client Requirements</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Button>
                {latestAnalysisHref && (
                  <Button
                    href={latestAnalysisHref}
                    prefetch={false}
                    variant="secondary"
                    size="md"
                  >
                    <Radar className="w-3.5 h-3.5 text-violet-300" />
                    <span>View Analysis</span>
                  </Button>
                )}
                {(latestAnalysis || latestBrief) && (
                  <Button
                    href={latestBriefHref}
                    prefetch={false}
                    variant="secondary"
                    size="md"
                  >
                    <FileText className="w-3.5 h-3.5 text-cyan-300" />
                    <span>
                      {latestBrief ? "Open Brief" : "Generate Brief"}
                    </span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="w-3.5 h-3.5 text-fuchsia-300" />
                  <span>Delete</span>
                </Button>
              </div>
            </div>

            {/* Requirement & Brief Status Strip */}
            <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] gap-[1px] sm:grid-cols-3 lg:grid-cols-5">
              {[
                {
                  label: "Confirmed",
                  value: confirmedCount !== null ? String(confirmedCount) : "—",
                  dot: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]",
                  spotlight: "rgba(34, 211, 238, 0.12)",
                },
                {
                  label: "Unclear",
                  value: unclearCount !== null ? String(unclearCount) : "—",
                  dot: "bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.65)]",
                  spotlight: "rgba(139, 92, 246, 0.14)",
                },
                {
                  label: "Missing",
                  value: missingCount !== null ? String(missingCount) : "—",
                  dot: "bg-[#e839a8] shadow-[0_0_8px_rgba(232,57,168,0.65)]",
                  spotlight: "rgba(232, 57, 168, 0.12)",
                },
                {
                  label: "Open Questions",
                  value:
                    openQuestionsCount !== null
                      ? String(openQuestionsCount)
                      : "—",
                  dot: "bg-[#c7c9d8]",
                  spotlight: "rgba(255, 255, 255, 0.06)",
                },
                {
                  label: "Final Brief Status",
                  value: briefStatusLabel,
                  dot: "bg-cyan-300/80",
                  spotlight: "rgba(34, 211, 238, 0.08)",
                  textStyle: true,
                },
              ].map((stat) => (
                <SpotlightCard
                  key={stat.label}
                  spotlightColor={stat.spotlight}
                  className="bg-[#07070d]/95 px-4 py-3.5 transition-colors hover:bg-[#0b0b14]"
                >
                  <div className="flex items-center gap-2">
                    <span className={`h-1.5 w-1.5 rounded-full ${stat.dot}`} />
                    <span className="text-[11.5px] text-[#8b8e9f]">
                      {stat.label}
                    </span>
                  </div>
                  <p
                    className={`mt-2 font-[family-name:var(--font-mono)] font-medium text-[#f4f4f8] ${
                      stat.textStyle
                        ? "text-[13.5px]"
                        : "text-[18px] tabular-nums"
                    }`}
                  >
                    {stat.value}
                  </p>
                </SpotlightCard>
              ))}
            </div>

            {/* Two-Column Workspace Panels */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left: Client Request History */}
              <div className="space-y-6 lg:col-span-8">
                <section
                  aria-label="Client request history"
                  className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]"
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Inbox className="w-3.5 h-3.5 text-violet-300" />
                      <h2 className="text-[13.5px] font-medium text-[#f4f4f8]">
                        Client Request History
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-[#6e7287]">
                      {project.requestsTotal}{" "}
                      {project.requestsTotal === 1 ? "request" : "requests"}
                    </span>
                  </div>

                  {project.requests.length === 0 ? (
                    <div className="px-5 py-10 text-center">
                      <p className="text-[13.5px] font-medium text-[#e4e5ef]">
                        No client requests submitted yet
                      </p>
                      <p className="mx-auto mt-1 max-w-sm text-[12.5px] leading-[1.6] text-[#83869b]">
                        Add informal client messages, transcripts, or email
                        threads to save versioned requests for analysis.
                      </p>
                      <div className="mt-5">
                        <Button
                          href={requirementsInputHref}
                          prefetch={false}
                          variant="secondary"
                          size="sm"
                        >
                          <span>Add Client Requirements</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {project.requests.map((req) => (
                        <div key={req.id} className="px-5 py-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-mono text-[11px]">
                              <span className="rounded border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 text-violet-300">
                                v{req.version}
                              </span>
                              <span className="text-[#8b8e9f]">
                                Request {req.id.slice(0, 8)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-mono text-[11px] text-[#6e7287]">
                                {formatDateTime(req.created_at)}
                              </span>
                              <Link
                                href={`${requirementsInputHref}?requestId=${encodeURIComponent(req.id)}`}
                                className="inline-flex items-center gap-1 rounded-md border border-white/[0.09] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-cyan-300 transition-colors hover:border-cyan-400/40 hover:bg-cyan-400/[0.08]"
                              >
                                <span>Analyze</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            </div>
                          </div>
                          <p className="whitespace-pre-wrap text-[13px] leading-[1.65] text-[#d3d5e2]">
                            {req.original_text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Right: Project Overview */}
              <aside className="space-y-6 lg:col-span-4">
                <section
                  aria-label="Project overview"
                  className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]"
                >
                  <div className="border-b border-white/[0.06] px-5 py-3.5">
                    <h2 className="text-[13.5px] font-medium text-[#f4f4f8]">
                      Project Overview
                    </h2>
                  </div>

                  <dl className="divide-y divide-white/[0.06] text-[12.5px]">
                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <Inbox className="w-3.5 h-3.5 text-[#66697d]" />
                        <span>Saved Requests</span>
                      </dt>
                      <dd className="text-right font-mono text-[12px] text-[#f4f4f8]">
                        {project.requestsTotal}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <Radar className="w-3.5 h-3.5 text-violet-300" />
                        <span>Latest Analysis</span>
                      </dt>
                      <dd className="text-right font-mono text-[11.5px] text-[#d3d5e2]">
                        {latestAnalysisHref ? (
                          <Link
                            href={latestAnalysisHref}
                            className="text-cyan-300 hover:underline"
                          >
                            Completed ({latestAnalysis?.provider}) →
                          </Link>
                        ) : project.requestsTotal > 0 ? (
                          "Awaiting analysis run"
                        ) : (
                          "No request submitted"
                        )}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <FileText className="w-3.5 h-3.5 text-cyan-300" />
                        <span>Final Brief</span>
                      </dt>
                      <dd className="text-right font-mono text-[11.5px] text-[#d3d5e2]">
                        {latestBrief ? (
                          <Link
                            href={latestBriefHref}
                            className="text-cyan-300 hover:underline"
                          >
                            {briefStatusLabel} →
                          </Link>
                        ) : latestAnalysis ? (
                          <Link
                            href={briefIndexHref}
                            className="text-violet-300 hover:underline"
                          >
                            Generate Brief →
                          </Link>
                        ) : (
                          "Not generated"
                        )}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <HelpCircle className="w-3.5 h-3.5 text-[#66697d]" />
                        <span>Open Questions</span>
                      </dt>
                      <dd className="text-right font-mono text-[11.5px] text-[#d3d5e2]">
                        {openQuestionsCount !== null ? openQuestionsCount : "—"}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <CalendarClock className="w-3.5 h-3.5 text-[#66697d]" />
                        <span>Created</span>
                      </dt>
                      <dd className="text-right font-mono text-[11px] text-[#989bae]">
                        {formatDateTime(project.createdAt)}
                      </dd>
                    </div>

                    <div className="flex items-start justify-between gap-4 px-5 py-3.5">
                      <dt className="flex items-center gap-2 text-[#83869b]">
                        <CalendarClock className="w-3.5 h-3.5 text-[#66697d]" />
                        <span>Last Updated</span>
                      </dt>
                      <dd className="text-right font-mono text-[11px] text-[#989bae]">
                        {formatDateTime(project.updatedAt)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <div className="rounded-xl border border-white/[0.06] bg-[#06060b] p-4 text-[12px] leading-[1.6] text-[#83869b]">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#989bae]">
                    Evidence Integrity
                  </p>
                  <p className="mt-1.5">
                    AI-suggested classifications, developer reviews, and explicit
                    client confirmations remain tracked as distinct states.
                  </p>
                </div>
              </aside>
            </div>
          </motion.div>
        ) : null}
      </main>

      {project && (
        <DeleteProjectModal
          open={deleteOpen}
          projectId={project.id}
          projectName={project.name}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => {
            setDeleteOpen(false);
            router.push("/dashboard");
          }}
        />
      )}
    </div>
  );
}
