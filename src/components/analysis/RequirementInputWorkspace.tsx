"use client";

import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eraser,
  FileText,
  Loader2,
  Radar,
  RefreshCw,
  ServerCrash,
  Sparkles,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { Button } from "@/components/ui/Button";
import { projectsService } from "@/lib/api/projects";
import { requestsService } from "@/lib/api/requests";
import { analysisService } from "@/lib/api/analysis";
import { formatDateTime } from "@/lib/utils/date";
import type { BackendClientRequest, ProjectWorkspaceData } from "@/types/project";

const MAX_REQUEST_CHARS = 50_000;

interface RequirementInputWorkspaceProps {
  projectId: string;
  initialRequestId?: string;
}

type WorkflowPhase =
  | "editing"
  | "saving_request"
  | "analyzing_request"
  | "analysis_blocked";

export function RequirementInputWorkspace({
  projectId,
  initialRequestId,
}: RequirementInputWorkspaceProps) {
  const router = useRouter();

  const [project, setProject] = useState<ProjectWorkspaceData | null>(null);
  const [loadingProject, setLoadingProject] = useState(true);
  const [projectError, setProjectError] = useState<{
    status: number;
    message: string;
  } | null>(null);

  const [originalText, setOriginalText] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [phase, setPhase] = useState<WorkflowPhase>("editing");
  const [savedRequest, setSavedRequest] = useState<BackendClientRequest | null>(
    null,
  );
  const [analysisFailure, setAnalysisFailure] = useState<{
    status: number;
    backendCode?: string;
    message: string;
  } | null>(null);
  const [showVerbatimSaved, setShowVerbatimSaved] = useState(false);

  const runAnalysisForRequest = useCallback(
    async (reqRecord: BackendClientRequest) => {
      setSavedRequest(reqRecord);
      setAnalysisFailure(null);
      setPhase("analyzing_request");

      const analysisRes = await analysisService.analyzeRequest(reqRecord.id);

      if (analysisRes.ok) {
        router.push(
          `/dashboard/projects/${encodeURIComponent(projectId)}/analysis/${encodeURIComponent(analysisRes.data.analysis_id)}`,
        );
        return;
      }

      setPhase("analysis_blocked");
      setAnalysisFailure({
        status: analysisRes.error.status,
        backendCode: analysisRes.error.backendCode,
        message: analysisRes.error.message,
      });
    },
    [projectId, router],
  );

  const loadContext = useCallback(async () => {
    setLoadingProject(true);
    setProjectError(null);

    const res = await projectsService.getProject(projectId);
    setLoadingProject(false);

    if (!res.ok) {
      setProject(null);
      setProjectError({
        status: res.error.status,
        message: res.error.message,
      });
      return;
    }

    setProject(res.data);

    if (initialRequestId) {
      const matched = res.data.requests.find((r) => r.id === initialRequestId);
      if (matched) {
        setSavedRequest(matched);
      }
    }
  }, [projectId, initialRequestId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadContext();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadContext]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setSubmitError(null);

    // Do not strip or mutate originalText — validate only non-blank & max length
    if (!originalText || !originalText.trim()) {
      setValidationError(
        "Paste or type the client's original project request before submitting.",
      );
      return;
    }
    if (originalText.length > MAX_REQUEST_CHARS) {
      setValidationError(
        `Request exceeds the ${MAX_REQUEST_CHARS.toLocaleString()} character backend limit.`,
      );
      return;
    }

    // Prevent accidental duplicate resubmission of identical saved request
    if (savedRequest && savedRequest.original_text === originalText) {
      await runAnalysisForRequest(savedRequest);
      return;
    }

    setPhase("saving_request");
    const reqRes = await requestsService.submitProjectRequest(
      projectId,
      originalText,
    );

    if (!reqRes.ok) {
      setPhase("editing");
      setSubmitError(reqRes.error.message);
      return;
    }

    const createdRequest = reqRes.data;
    setProject((prev) =>
      prev
        ? {
            ...prev,
            requests: [...prev.requests, createdRequest],
            requestsTotal: prev.requestsTotal + 1,
          }
        : prev,
    );

    await runAnalysisForRequest(createdRequest);
  };

  const handleClear = () => {
    if (phase === "saving_request" || phase === "analyzing_request") return;
    setOriginalText("");
    setValidationError(null);
    setSubmitError(null);
  };

  const handleNewDraft = () => {
    setSavedRequest(null);
    setAnalysisFailure(null);
    setSubmitError(null);
    setValidationError(null);
    setOriginalText("");
    setPhase("editing");
  };

  const workspaceHref = `/dashboard/projects/${encodeURIComponent(projectId)}`;
  const isBusy = phase === "saving_request" || phase === "analyzing_request";

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <Link
              href={workspaceHref}
              className="truncate font-mono text-[11.5px] leading-none text-[#8b8e9f] transition-colors hover:text-[#f4f4f8]"
            >
              {project ? project.name : projectId}
            </Link>
            <span className="text-[#454858]">/</span>
            <span className="font-mono text-[11.5px] leading-none text-[#c7c9d8] shrink-0">
              Requirements
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Button href={workspaceHref} variant="ghost" size="sm">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Back to Project Workspace</span>
            </Button>
            <AuthHeaderAccount />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {loadingProject ? (
          <div className="space-y-6 animate-pulse">
            <div className="h-6 w-64 rounded bg-white/[0.07]" />
            <div className="h-4 w-96 max-w-full rounded bg-white/[0.05]" />
            <div className="h-72 rounded-xl border border-white/[0.07] bg-[#07070d]" />
          </div>
        ) : projectError ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="mx-auto mt-8 max-w-lg rounded-xl border border-fuchsia-400/25 bg-[#080810] p-6 text-center"
          >
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
              <WifiOff className="w-5 h-5" />
            </div>
            <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-fuchsia-300">
              {projectError.status === 404
                ? "Project Not Found"
                : "Unable to Load Project"}
            </p>
            <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.15rem] font-medium text-[#f4f4f8]">
              Cannot open requirement input
            </h1>
            <p className="mt-2 text-[13px] leading-[1.6] text-[#989bae]">
              {projectError.message}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <Button
                variant="primary"
                size="sm"
                onClick={() => void loadContext()}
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
            {/* Context Header & Workflow Breadcrumb */}
            <div className="flex flex-col gap-4 border-b border-white/[0.06] pb-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#7a7e93]">
                  <Link
                    href={workspaceHref}
                    className="hover:text-cyan-300 transition-colors"
                  >
                    Project Workspace
                  </Link>
                  <span>→</span>
                  <span className="text-cyan-300">Client Request Input</span>
                  <span>→</span>
                  <span>AI Analysis</span>
                  <span>→</span>
                  <span>Review & Confirmation</span>
                </div>

                <h1 className="font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
                  Add Client Requirements · {project.name}
                </h1>
                <p className="text-[13px] leading-[1.6] text-[#8b8e9f]">
                  {project.description ??
                    "Submit raw client messages, emails, or discovery transcripts for evidence-backed requirement extraction."}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-[#8b8e9f]">
                <span className="rounded-full border border-white/[0.09] bg-white/[0.025] px-3 py-1">
                  Next version: v{project.requestsTotal + 1}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
              {/* Left Main Column: Editor OR Processing/Provider-Unavailable Result */}
              <div className="lg:col-span-8 space-y-5">
                {phase === "analyzing_request" && savedRequest ? (
                  <div className="glass-panel rounded-xl p-8 text-center space-y-4">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-violet-400/35 bg-violet-500/[0.1] text-violet-300">
                      <Loader2 className="w-5 h-5 animate-spin" />
                    </div>
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-cyan-300">
                        Request v{savedRequest.version} Saved Verbatim
                      </p>
                      <h2 className="font-[family-name:var(--font-display)] text-[1.1rem] font-medium text-[#f4f4f8]">
                        Running Evidence-Verified Analysis...
                      </h2>
                      <p className="mx-auto max-w-md text-[12.5px] leading-[1.6] text-[#8b8e9f]">
                        Submitting request{" "}
                        <span className="font-mono text-[#c7c9d8]">
                          {savedRequest.id.slice(0, 8)}
                        </span>{" "}
                        to <code className="font-mono">POST /api/analyze</code>{" "}
                        for classification into Confirmed, Unclear, and Missing
                        requirements.
                      </p>
                    </div>
                  </div>
                ) : phase === "analysis_blocked" &&
                  savedRequest &&
                  analysisFailure ? (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]"
                  >
                    <div
                      aria-hidden="true"
                      className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/65 via-[#8b5cf6]/65 to-[#22d3ee]/65"
                    />

                    {/* Saved Request Confirmation Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] bg-cyan-400/[0.04] px-5 py-3.5">
                      <div className="flex items-center gap-2.5 text-[12.5px] text-cyan-100">
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-cyan-300" />
                        <span>
                          Original client request{" "}
                          <strong className="font-mono">
                            v{savedRequest.version}
                          </strong>{" "}
                          saved verbatim in SQLite (ID:{" "}
                          <span className="font-mono text-[11.5px] text-cyan-200">
                            {savedRequest.id}
                          </span>
                          ).
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowVerbatimSaved((prev) => !prev)}
                        className="font-mono text-[11px] text-cyan-300 hover:text-cyan-200 cursor-pointer"
                      >
                        {showVerbatimSaved
                          ? "Hide verbatim text"
                          : "Inspect verbatim text"}
                      </button>
                    </div>

                    {showVerbatimSaved && (
                      <div className="border-b border-white/[0.06] bg-[#040408] px-5 py-4">
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#7a7e93]">
                          Stored Verbatim Text (
                          {savedRequest.original_text.length.toLocaleString()}{" "}
                          chars)
                        </p>
                        <pre className="mt-2 whitespace-pre-wrap font-sans text-[12.5px] leading-[1.65] text-[#d3d5e2]">
                          {savedRequest.original_text}
                        </pre>
                      </div>
                    )}

                    {/* Honest Provider-Unavailable / Failure Details */}
                    <div className="p-6 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-400/30 bg-violet-500/[0.09] text-violet-300">
                          <ServerCrash className="w-4 h-4" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[#f4f4f8]">
                              {analysisFailure.backendCode ===
                                "ai_provider_unavailable" ||
                              analysisFailure.status === 503
                                ? "AI Analysis Provider Not Connected"
                                : "Analysis Request Failed"}
                            </h2>
                            <span className="rounded border border-violet-400/30 bg-violet-500/[0.08] px-2 py-0.5 font-mono text-[10.5px] text-violet-200">
                              HTTP {analysisFailure.status || "Error"}
                              {analysisFailure.backendCode
                                ? ` · ${analysisFailure.backendCode}`
                                : ""}
                            </span>
                          </div>
                          <p className="text-[13px] leading-[1.6] text-[#c7c9d8]">
                            {analysisFailure.message}
                          </p>
                          <p className="text-[12px] leading-[1.6] text-[#83869b]">
                            Your client request has already been safely
                            persisted. Once the live Gemini provider adapter is
                            wired in{" "}
                            <code className="font-mono text-[#a2a5b8]">
                              backend/app/integrations/factory.py
                            </code>
                            , click Retry Analysis below—no simulated or fake
                            results have been generated.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 border-t border-white/[0.06] pt-4">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => void runAnalysisForRequest(savedRequest)}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry Analysis</span>
                        </Button>
                        <Button
                          href={workspaceHref}
                          variant="secondary"
                          size="sm"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Back to Project Workspace</span>
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleNewDraft}
                        >
                          Submit Another Request Version
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ) : (
                  <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]"
                  >
                    <div
                      aria-hidden="true"
                      className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/60 via-[#8b5cf6]/60 to-[#22d3ee]/60"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <FileText className="w-3.5 h-3.5 text-violet-300" />
                        <label
                          htmlFor="client-request-editor"
                          className="text-[13px] font-medium text-[#f4f4f8]"
                        >
                          Original Client Request
                        </label>
                      </div>
                      <span className="font-mono text-[11px] text-[#7a7e93]">
                        Stored verbatim · No auto-rewriting
                      </span>
                    </div>

                    <div className="p-5 space-y-4">
                      {submitError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/[0.08] p-3 text-[12px] leading-[1.55] text-fuchsia-100"
                        >
                          <div className="flex items-start gap-2.5">
                            <AlertCircle className="mt-0.5 w-4 h-4 shrink-0 text-fuchsia-300" />
                            <div>
                              <p className="font-medium">
                                Failed to submit client request
                              </p>
                              <p className="mt-0.5 text-white/75">
                                {submitError}
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <div>
                        <textarea
                          id="client-request-editor"
                          name="original_text"
                          value={originalText}
                          onChange={(e) => {
                            setOriginalText(e.target.value);
                            if (validationError) setValidationError(null);
                          }}
                          disabled={isBusy}
                          placeholder="Paste raw client emails, Slack threads, meeting transcripts, or voice memo notes here exactly as received..."
                          aria-invalid={Boolean(validationError)}
                          aria-describedby={
                            validationError
                              ? "client-request-error"
                              : "client-request-helper"
                          }
                          className={`min-h-[260px] w-full resize-y rounded-xl border bg-[#040408] p-4 text-[13.5px] leading-[1.7] text-[#f4f4f8] placeholder-[#525566] outline-none transition-colors disabled:opacity-60 ${
                            validationError
                              ? "border-fuchsia-400/60 focus:border-fuchsia-400"
                              : "border-white/[0.09] focus:border-violet-400/55"
                          }`}
                        />

                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                          {validationError ? (
                            <p
                              id="client-request-error"
                              role="alert"
                              className="text-fuchsia-300"
                            >
                              {validationError}
                            </p>
                          ) : (
                            <p
                              id="client-request-helper"
                              className="text-[#7a7e93]"
                            >
                              Line breaks, punctuation, and wording are
                              preserved verbatim for evidence quotation matching.
                            </p>
                          )}

                          <span
                            className={`font-mono tabular-nums ${
                              originalText.length > MAX_REQUEST_CHARS
                                ? "text-fuchsia-300"
                                : "text-[#7a7e93]"
                            }`}
                          >
                            {originalText.length.toLocaleString()} /{" "}
                            {MAX_REQUEST_CHARS.toLocaleString()} chars
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleClear}
                          disabled={isBusy || originalText.length === 0}
                        >
                          <Eraser className="w-3.5 h-3.5" />
                          <span>Clear input</span>
                        </Button>

                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          disabled={isBusy}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {phase === "saving_request"
                              ? "Saving Request..."
                              : "Submit for Analysis"}
                          </span>
                          {!isBusy && <ArrowRight className="w-3.5 h-3.5" />}
                        </Button>
                      </div>
                    </div>
                  </form>
                )}
              </div>

              {/* Right Column: Saved Requests for Direct Analysis */}
              <aside className="lg:col-span-4 space-y-5">
                <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <Radar className="w-3.5 h-3.5 text-cyan-300" />
                      <h2 className="text-[13px] font-medium text-[#f4f4f8]">
                        Saved Client Requests
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-[#6e7287]">
                      {project.requests.length}
                    </span>
                  </div>

                  {project.requests.length === 0 ? (
                    <div className="px-5 py-6 text-[12.5px] leading-[1.6] text-[#83869b]">
                      No saved client requests yet. Submit your first request on
                      the left to store version v1 and trigger analysis.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {project.requests.map((req) => {
                        const isHighlighted = savedRequest?.id === req.id;
                        return (
                          <div
                            key={req.id}
                            className={`p-4 space-y-2 transition-colors ${
                              isHighlighted ? "bg-violet-500/[0.05]" : ""
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                              <span className="rounded border border-white/[0.09] bg-white/[0.03] px-1.5 py-0.5 text-violet-300">
                                v{req.version}
                              </span>
                              <span className="text-[#6e7287]">
                                {formatDateTime(req.created_at)}
                              </span>
                            </div>
                            <p className="line-clamp-3 text-[12.5px] leading-[1.55] text-[#c7c9d8]">
                              {req.original_text}
                            </p>
                            <div className="pt-1">
                              <Button
                                type="button"
                                variant={isHighlighted ? "primary" : "secondary"}
                                size="sm"
                                disabled={isBusy}
                                onClick={() => void runAnalysisForRequest(req)}
                                className="w-full"
                              >
                                <Sparkles className="w-3 h-3 text-cyan-300" />
                                <span>Analyze v{req.version}</span>
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                <div className="rounded-xl border border-white/[0.06] bg-[#06060b] p-4 text-[12px] leading-[1.6] text-[#83869b] space-y-1.5">
                  <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-[#989bae]">
                    Evidence Rules
                  </p>
                  <p>
                    Analysis verifies every evidence quote as an exact substring
                    of the saved request text. Missing requirements never carry
                    fabricated quotes.
                  </p>
                </div>
              </aside>
            </div>
          </motion.div>
        ) : null}
      </main>
    </div>
  );
}
