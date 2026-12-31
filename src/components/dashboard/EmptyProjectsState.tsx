"use client";

import { motion } from "framer-motion";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function EmptyProjectsState({
  hasFilters,
  onCreateNew,
  onClearFilters,
}: {
  hasFilters: boolean;
  onCreateNew: () => void;
  onClearFilters: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative flex flex-col items-center justify-center overflow-hidden rounded-xl border border-white/[0.07] bg-[#06060b] px-6 py-16 text-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-48 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[70px]"
        style={{
          background:
            "radial-gradient(circle, rgba(139,92,246,0.22), rgba(34,211,238,0.12), transparent 72%)",
        }}
      />

      <div className="relative mb-5 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.09] bg-white/[0.025]">
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 16C6.5 9.5 10.5 8 14 11.5C16.8 14.3 19.2 12.2 21 7.5"
            stroke="#22d3ee"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M3 12.5C6.8 12.5 9.5 16.5 13.5 14.5C16.5 13 18.5 15.5 21 15.5"
            stroke="#e839a8"
            strokeWidth="1.2"
            strokeOpacity="0.8"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <h3 className="relative font-[family-name:var(--font-display)] text-[15px] font-medium text-[#f4f4f8]">
        {hasFilters ? "No matching projects found" : "No projects yet"}
      </h3>
      <p className="relative mt-1.5 max-w-sm text-[13px] leading-[1.6] text-[#83869b]">
        {hasFilters
          ? "Adjust your search filter to view other projects saved in the BriefGenix database."
          : "Create your first project to organize client requests and synthesize evidence-backed briefs."}
      </p>

      <div className="relative mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {hasFilters ? (
          <Button variant="secondary" size="sm" onClick={onClearFilters}>
            Reset filter
          </Button>
        ) : (
          <Button variant="primary" size="sm" onClick={onCreateNew}>
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Project</span>
          </Button>
        )}
      </div>
    </motion.div>
  );
}
