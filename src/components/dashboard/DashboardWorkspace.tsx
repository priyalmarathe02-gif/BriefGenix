"use client";

import { motion } from "framer-motion";
import { Plus, RefreshCw, Search, Wifi, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { CreateProjectModal } from "@/components/dashboard/CreateProjectModal";
import { EmptyProjectsState } from "@/components/dashboard/EmptyProjectsState";
import { ProjectRow } from "@/components/dashboard/ProjectRow";
import { ProjectsOverviewBar } from "@/components/dashboard/ProjectsOverviewBar";
import { Button } from "@/components/ui/Button";
import { projectsService } from "@/lib/api/projects";
import type { BackendProject } from "@/types/project";

export function DashboardWorkspace() {
  const [projects, setProjects] = useState<BackendProject[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [backendConnected, setBackendConnected] = useState(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setConnectionError(null);
    const res = await projectsService.listProjects();
    setLoading(false);

    if (res.ok) {
      setProjects(res.data.items);
      setBackendConnected(true);
      return;
    }

    setProjects([]);
    setBackendConnected(false);
    setConnectionError(res.error.message);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadProjects();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadProjects]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (project) =>
        project.name.toLowerCase().includes(q) ||
        (project.description ?? "").toLowerCase().includes(q) ||
        project.id.toLowerCase().includes(q),
    );
  }, [projects, searchQuery]);

  const hasActiveFilters = searchQuery.trim().length > 0;

  const handleCreatedProject = (created: BackendProject) => {
    setProjects((prev) => [created, ...prev]);
    setBackendConnected(true);
    setConnectionError(null);
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      {/* Compact Dashboard Header */}
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <span className="font-mono text-[11.5px] leading-none text-[#8b8e9f]">
              Workspace
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:inline-flex h-7 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 text-[11px] font-mono leading-none text-[#8b8e9f]">
              {loading ? (
                <>
                  <RefreshCw className="w-3 h-3 animate-spin text-violet-300" />
                  <span>Syncing API</span>
                </>
              ) : backendConnected ? (
                <>
                  <Wifi className="w-3 h-3 text-cyan-400" />
                  <span className="text-cyan-200">API Connected</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3 text-fuchsia-300" />
                  <span className="text-fuchsia-200">Backend Offline</span>
                </>
              )}
            </div>

            <AuthHeaderAccount />

            <Button
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Project</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-7"
        >
          {/* Page Header */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a7e93]">
                Projects Overview
              </p>
              <h1 className="mt-1 font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.4rem]">
                Project Briefs
              </h1>
              <p className="mt-1 text-[13px] text-[#8b8e9f]">
                Manage live client discovery workspaces persisted in your
                BriefGenix FastAPI backend.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void loadProjects()}
                disabled={loading}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
                />
                <span>Refresh</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Project</span>
              </Button>
            </div>
          </div>

          {/* Projects Overview Stats */}
          <ProjectsOverviewBar
            projects={projects}
            backendConnected={backendConnected}
          />

          {/* Recent Projects Section */}
          <section aria-label="Recent projects" className="space-y-3.5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-[14px] font-medium text-[#e4e5ef]">
                  Projects
                </h2>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-[#7a7e93]">
                  {filteredProjects.length}
                </span>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#66697d]" />
                <input
                  id="dashboard-project-filter"
                  name="projectFilter"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter projects..."
                  aria-label="Filter projects"
                  className="h-8 w-full rounded-lg border border-white/[0.08] bg-[#07070d] pr-3 pl-8 text-[12.5px] text-[#f4f4f8] placeholder-[#5e6175] outline-none transition-colors focus:border-violet-400/50 sm:w-64"
                />
              </div>
            </div>

            {loading ? (
              <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#07070d] divide-y divide-white/[0.06]">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div key={idx} className="px-5 py-4 space-y-2 animate-pulse">
                    <div className="h-4 w-56 rounded bg-white/[0.08]" />
                    <div className="h-3 w-80 max-w-full rounded bg-white/[0.04]" />
                  </div>
                ))}
              </div>
            ) : connectionError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center rounded-xl border border-fuchsia-400/25 bg-[#080810] px-6 py-12 text-center"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-300">
                  <WifiOff className="w-4 h-4" />
                </div>
                <h3 className="mt-4 font-[family-name:var(--font-display)] text-[14.5px] font-medium text-[#f4f4f8]">
                  Unable to load projects from backend
                </h3>
                <p className="mt-1.5 max-w-md text-[12.5px] leading-[1.6] text-[#989bae]">
                  {connectionError}
                </p>
                <div className="mt-5 flex items-center gap-2.5">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => void loadProjects()}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Connection</span>
                  </Button>
                  <Button
                    href="/dashboard/projects/new"
                    variant="secondary"
                    size="sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Project</span>
                  </Button>
                </div>
              </div>
            ) : filteredProjects.length === 0 ? (
              <EmptyProjectsState
                hasFilters={hasActiveFilters}
                onCreateNew={() => setCreateOpen(true)}
                onClearFilters={() => setSearchQuery("")}
              />
            ) : (
              <div className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#07070d]/95 divide-y divide-white/[0.06]">
                {filteredProjects.map((project, idx) => (
                  <ProjectRow key={project.id} project={project} index={idx} />
                ))}
              </div>
            )}
          </section>
        </motion.div>
      </main>

      <CreateProjectModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={handleCreatedProject}
      />
    </div>
  );
}
