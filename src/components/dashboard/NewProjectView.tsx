"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthHeaderAccount } from "@/components/auth/AuthHeaderAccount";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";
import { CreateProjectForm } from "@/components/dashboard/CreateProjectForm";
import type { BackendProject } from "@/types/project";

export function NewProjectView() {
  const router = useRouter();

  const handleSuccess = (created: BackendProject) => {
    router.push(`/dashboard/projects/${encodeURIComponent(created.id)}`);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#030306] text-[#f4f4f8]">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#030306]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BriefGenixLogo href="/" size="sm" />
            <span className="h-4 w-[1px] bg-white/[0.1]" aria-hidden="true" />
            <span className="font-mono text-[11.5px] leading-none text-[#8b8e9f]">
              New Project
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 text-[12.5px] leading-none text-[#989bae] transition-colors hover:text-[#f4f4f8]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>
            <AuthHeaderAccount />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
          className="glass-panel overflow-hidden rounded-xl shadow-[0_24px_80px_-28px_rgba(0,0,0,0.9)]"
        >
          <div
            aria-hidden="true"
            className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/60 via-[#8b5cf6]/60 to-[#22d3ee]/60"
          />
          <div className="border-b border-white/[0.06] px-6 py-5">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#7a7e93]">
              Project Initialization
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-display)] text-[1.2rem] font-medium tracking-[-0.02em] text-[#f4f4f8]">
              Create Project
            </h1>
            <p className="mt-1 text-[12.5px] leading-[1.55] text-[#8b8e9f]">
              Set up a project container before collecting client requirements
              and running analysis.
            </p>
          </div>

          <div className="p-6">
            <CreateProjectForm
              onSuccess={handleSuccess}
              onCancel={() => router.push("/dashboard")}
            />
          </div>
        </motion.div>
      </main>
    </div>
  );
}
