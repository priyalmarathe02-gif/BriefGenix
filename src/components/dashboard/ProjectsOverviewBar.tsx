"use client";

import { useEffect, useState } from "react";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { parseBackendDate } from "@/lib/utils/date";
import type { BackendProject } from "@/types/project";

export function ProjectsOverviewBar({
  projects,
  backendConnected,
}: {
  projects: BackendProject[];
  backendConnected: boolean;
}) {
  const [cutoffMs, setCutoffMs] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setCutoffMs(Date.now() - 24 * 60 * 60 * 1000);
    }, 0);
    return () => clearTimeout(timer);
  }, [projects]);

  const total = projects.length;
  const withDescription = projects.filter(
    (p) => typeof p.description === "string" && p.description.trim().length > 0,
  ).length;

  const updatedRecently =
    cutoffMs === null
      ? "—"
      : String(
          projects.filter((p) => {
            const d = parseBackendDate(p.updated_at);
            return d !== null && d.getTime() >= cutoffMs;
          }).length,
        );

  const stats = [
    {
      label: "Total Projects",
      value: String(total),
      dotClass: "bg-[#c7c9d8]",
      spotlight: "rgba(255, 255, 255, 0.06)",
    },
    {
      label: "Scoped Descriptions",
      value: String(withDescription),
      dotClass: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]",
      spotlight: "rgba(34, 211, 238, 0.12)",
    },
    {
      label: "Updated (24h)",
      value: updatedRecently,
      dotClass: "bg-violet-400 shadow-[0_0_8px_rgba(139,92,246,0.65)]",
      spotlight: "rgba(139, 92, 246, 0.14)",
    },
    {
      label: "Backend Storage",
      value: backendConnected ? "FastAPI · SQLite" : "Disconnected",
      dotClass: backendConnected
        ? "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.65)]"
        : "bg-[#e839a8] shadow-[0_0_8px_rgba(232,57,168,0.65)]",
      spotlight: "rgba(232, 57, 168, 0.1)",
      textValue: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-white/[0.07] bg-white/[0.06] gap-[1px] sm:grid-cols-4">
      {stats.map((stat) => (
        <SpotlightCard
          key={stat.label}
          spotlightColor={stat.spotlight}
          className="bg-[#07070d]/95 px-4 py-3.5 transition-colors hover:bg-[#0b0b14]"
        >
          <div className="flex items-center gap-2">
            <span className={`h-1.5 w-1.5 rounded-full ${stat.dotClass}`} />
            <span className="text-[11.5px] text-[#8b8e9f]">{stat.label}</span>
          </div>
          <p
            className={`mt-2 font-[family-name:var(--font-mono)] font-medium text-[#f4f4f8] ${
              stat.textValue ? "text-[13px]" : "text-[18px] tabular-nums"
            }`}
          >
            {stat.value}
          </p>
        </SpotlightCard>
      ))}
    </div>
  );
}
