"use client";

import { motion } from "framer-motion";
import { ChevronRight, Clock } from "lucide-react";
import Link from "next/link";
import { formatRelativeTime } from "@/lib/utils/date";
import type { BackendProject } from "@/types/project";

export function ProjectRow({
  project,
  index,
}: {
  project: BackendProject;
  index: number;
}) {
  const projectHref = `/dashboard/projects/${encodeURIComponent(project.id)}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.28,
        delay: Math.min(index * 0.04, 0.2),
        ease: [0.22, 1, 0.36, 1],
      }}
      className="group relative transition-colors duration-200 hover:bg-white/[0.025]"
    >
      {/* Left accent rail on hover */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2 bottom-2 left-0 w-[2px] rounded-r-full bg-gradient-to-b from-[#e839a8] via-[#8b5cf6] to-[#22d3ee] opacity-0 transition-opacity duration-200 group-hover:opacity-100"
      />

      <Link
        href={projectHref}
        className="flex flex-col gap-3 px-4 py-4 text-left focus-visible:outline-none focus-visible:bg-white/[0.035] sm:flex-row sm:items-center sm:justify-between sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h3 className="truncate text-[14px] font-medium text-[#f4f4f8] group-hover:text-white">
              {project.name}
            </h3>
            <span className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[10px] text-[#7a7e93]">
              {project.id.slice(0, 8)}
            </span>
          </div>
          <p className="mt-1 truncate text-[12.5px] text-[#83869b]">
            {project.description ?? "No project description provided."}
          </p>
        </div>

        <div className="flex items-center justify-between gap-4 sm:justify-end shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/20 bg-cyan-400/[0.07] px-2.5 py-0.5 text-[11px] font-medium text-cyan-200">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
            <span>Active Workspace</span>
          </span>

          <div className="flex items-center gap-2 text-[11.5px] text-[#7a7e93]">
            <Clock className="w-3 h-3 text-[#5e6175]" />
            <span className="whitespace-nowrap font-mono text-[11px]">
              {formatRelativeTime(project.updated_at)}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-[#5e6175] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-[#c7c9d8]" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}
