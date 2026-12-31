"use client";

import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  Radar,
  RefreshCw,
  Sparkles,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { Button } from "@/components/ui/Button";
import { analysisService } from "@/lib/api/analysis";
import { briefsService } from "@/lib/api/briefs";
import { projectsService } from "@/lib/api/projects";
import { formatDateTime } from "@/lib/utils/date";
import type { AnalysisResponse } from "@/types/analysis";
import type { BriefResponse } from "@/types/brief";
import type { ProjectWorkspaceData } from "@/types/project";

export function BriefLauncherView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [project, setProject] = useState<ProjectWorkspaceData | null>(null);
  const [analyses, setAnalyses] = useState<AnalysisResponse[]>([]);
  const [briefs, setBriefs] = useState<BriefResponse[]>([]);
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);

    const [projRes, analysesRes, briefsRes] = await Promise.all([
      projectsService.getProject(projectId),
      analysisService.listProjectAnalyses(projectId),
      briefsService.listProjectBriefs(projectId),
    ]);

    setLoading(false);

    if (!projRes.ok) {
      setErrorMsg(projRes.error.message);
      return;
    }

    setProject(projRes.data);
    const completedAnalyses = analysesRes.ok
      ? analysesRes.data.filter((a) => a.status === "completed")
      : [];
    setAnalyses(completedAnalyses);
    if (completedAnalyses.length > 0) {
      setSelectedAnalysisId(completedAnalyses[0].analysis_id);
    }
    setBriefs(briefsRes.ok ? briefsRes.data.items : []);
  }, [projectId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadState();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadState]);

  const handleGenerate = async () => {
    setErrorMsg(null);
    setGenerating(true);

    const chosen = analyses.find((a) => a.analysis_id === selectedAnalysisId);
    const res = await briefsService.generateBrief({
      projectId,
      requestId: chosen?.request_id ?? undefined,
      analysisId: chosen?.analysis_id,
    });
    setGenerating(false);

    if (res.ok) {
      router.push(
        `/dashboard/projects/${encodeURIComponent(projectId)}/brief/${encodeURIComponent(res.data.id)}`,
      );
      return;
    }

    setErrorMsg(res.error.message);
  };

  const workspaceHref = `/dashboard/projects/${encodeURIComponent(projectId)}`;
  const requirementsHref = `${workspaceHref}/requirements`;

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <Link
              href={workspaceHref}
              className="truncate font-mono text-[11.5px] leading-none text-[#8b8e9f] hover:text-[#f4f4f8]"
            >
              {project ? project.name : projectId}
            </Link>
            <span className="text-[#454858]">/</span>
            <span className="font-mono text-[11.5px] leading-none text-[#c7c9d8]">
              Project Briefs
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button href={workspaceHref} variant="ghost" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Project Workspace</span>
            </Button>
            <AuthHeaderAccount />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loading ? (
          <div className="space-y-4 animate-pulse">
            <div className="h-7 w-56 rounded bg-white/[0.08]" />
            <div className="h-48 rounded-xl border border-white/[0.07] bg-[#07070d]" />
          </div>
        ) : !project ? (
          <div className="rounded-xl border border-fuchsia-400/25 bg-[#080810] p-6 text-center">
            <WifiOff className="mx-auto h-6 w-6 text-fuchsia-300" />
            <p className="mt-3 text-[13px] text-[#d3d5e2]">
              {errorMsg ?? "Unable to load project brief state."}
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <Button variant="primary" size="sm" onClick={() => void loadState()}>
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </Button>
              <Button href="/dashboard" variant="secondary" size="sm">
                <span>Back to Dashboard</span>
              </Button>
            </div>
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-cyan-300">
                Phase 4 · Final Project Brief
              </p>
              <h1 className="mt-1 font-[family-name:var(--font-display)] text-[1.35rem] font-medium tracking-[-0.02em] text-[#f4f4f8]">
                Brief Generation & Versions
              </h1>
              <p className="mt-1 text-[13px] text-[#8b8e9f]">
                Generate an evidence-backed engineering brief from reviewed
                analysis results without altering original client requests.
              </p>
            </div>

            {errorMsg && (
              <div className="rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] px-4 py-3 text-[12.5px] text-fuchsia-200">
                {errorMsg}
              </div>
            )}

            {/* Generator Card */}
            <section className="rounded-xl border border-white/[0.08] bg-[#06060b] p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                <h2 className="text-[14px] font-medium text-[#f4f4f8]">
                  Generate New Project Brief Version
                </h2>
              </div>

              {analyses.length === 0 ? (
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-4 space-y-3">
                  <p className="text-[12.5px] text-[#b4b7c7]">
                    No completed analysis run exists for this project yet. Submit
                    and analyze a client request first before generating a brief.
                  </p>
                  <Button href={requirementsHref} variant="secondary" size="sm">
                    <Radar className="h-3.5 w-3.5" />
                    <span>Add & Analyze Client Request</span>
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="brief-source-analysis"
                      className="block text-[12px] font-medium text-[#c7c9d8]"
                    >
                      Source Completed Analysis Run
                    </label>
                    <select
                      id="brief-source-analysis"
                      value={selectedAnalysisId}
                      onChange={(e) => setSelectedAnalysisId(e.target.value)}
                      className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.1] bg-[#040409] px-3 text-[12.5px] text-[#f4f4f8] outline-none focus:border-violet-400/55"
                    >
                      {analyses.map((run) => (
                        <option key={run.analysis_id} value={run.analysis_id}>
                          Request v{run.request_version} · {run.provider} ·{" "}
                          {run.requirements.length} reqs ·{" "}
                          {formatDateTime(run.created_at)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[12px] text-[#7a7e93]">
                      Unconfirmed items remain marked To Be Confirmed;
                      developer-approved items stay distinct from client-confirmed.
                    </p>
                    <Button
                      variant="primary"
                      size="md"
                      onClick={() => void handleGenerate()}
                      disabled={generating}
                    >
                      {generating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <FileText className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {generating
                          ? "Generating Brief..."
                          : "Generate Project Brief"}
                      </span>
                    </Button>
                  </div>
                </div>
              )}
            </section>

            {/* Saved Brief Versions */}
            <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                <h2 className="text-[13.5px] font-medium text-[#f4f4f8]">
                  Saved Brief Versions
                </h2>
                <span className="font-mono text-[11px] text-[#7a7e93]">
                  {briefs.length} {briefs.length === 1 ? "version" : "versions"}
                </span>
              </div>

              {briefs.length === 0 ? (
                <div className="px-5 py-8 text-center text-[12.5px] text-[#83869b]">
                  No brief versions saved yet.
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {briefs.map((brief) => {
                    const originLabel =
                      brief.content.source_metadata?.origin === "human_edited"
                        ? "Human Edited"
                        : "Generated";
                    return (
                      <Link
                        key={brief.id}
                        href={`${workspaceHref}/brief/${encodeURIComponent(brief.id)}`}
                        className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-white/[0.03]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="rounded border border-cyan-400/25 bg-cyan-400/[0.08] px-2 py-0.5 font-mono text-[11px] text-cyan-200">
                            v{brief.version}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[#f4f4f8]">
                              {originLabel} Brief · {brief.id.slice(0, 8)}
                            </p>
                            <p className="truncate font-mono text-[11px] text-[#7a7e93]">
                              Updated {formatDateTime(brief.updated_at)}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[12px] text-cyan-300">
                          <span>Open Editor</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </motion.div>
        )}
      </main>
    </div>
  );
}
