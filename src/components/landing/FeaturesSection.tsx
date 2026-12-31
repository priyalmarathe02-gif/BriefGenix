"use client";

import {
  Check,
  FileCode2,
  GitBranch,
  Layers3,
  MessageSquareWarning,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/ui/Reveal";
import { SpotlightCard } from "@/components/ui/SpotlightCard";

const FEATURES = [
  {
    title: "Confirmed / Unclear / Missing Triage",
    description:
      "Immediate confidence classification surfaces assumptions and missing edge cases before estimates are signed.",
    icon: ShieldCheck,
    glow: "group-hover:text-cyan-300",
    spotlight: "rgba(34, 211, 238, 0.12)",
  },
  {
    title: "Structured Requirement Matrix",
    description:
      "Organizes goals, user flows, constraints, and non-goals into scannable technical sections.",
    icon: Layers3,
    glow: "group-hover:text-violet-300",
    spotlight: "rgba(139, 92, 246, 0.14)",
  },
  {
    title: "Client Clarification Prompts",
    description:
      "Generates concise follow-up questions tied directly to unresolved lines in the original thread.",
    icon: MessageSquareWarning,
    glow: "group-hover:text-[#e839a8]",
    spotlight: "rgba(232, 57, 168, 0.12)",
  },
  {
    title: "Versioned Brief Evolution",
    description:
      "Track how scope tightens as client responses arrive, keeping engineering and design aligned.",
    icon: GitBranch,
    glow: "group-hover:text-cyan-300",
    spotlight: "rgba(34, 211, 238, 0.12)",
  },
  {
    title: "Scope Boundary Guardrails",
    description:
      "Explicitly flags deferred items and out-of-scope requests so v1 boundaries remain defensible.",
    icon: SlidersHorizontal,
    glow: "group-hover:text-violet-300",
    spotlight: "rgba(139, 92, 246, 0.14)",
  },
  {
    title: "Clean Specification Export",
    description:
      "Structured output prepared for architecture docs, issue trackers, and client sign-off.",
    icon: FileCode2,
    glow: "group-hover:text-[#e839a8]",
    spotlight: "rgba(232, 57, 168, 0.12)",
  },
];

const AD_HOC_POINTS = [
  "Requirements buried across emails, Slack threads, and call recordings",
  "Unquestioned assumptions discovered halfway through sprint execution",
  "Missing compliance or payment details holding up production sign-off",
  "Manual document reformatting before engineering estimation can start",
];

const BRIEFGENIX_POINTS = [
  "Single structured brief consolidating all client communication channels",
  "Immediate Confirmed, Unclear, and Missing certainty classification",
  "Targeted client follow-up prompts ready before any code is written",
  "Consistent, build-ready architecture briefs tracked across revisions",
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="border-t border-white/[0.06] bg-[#030306] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal direction="up" distance={20} className="max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a7e93]">
            03 · Capabilities
          </p>
          <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
            Built for precision discovery, not noisy templates.
          </h2>
          <p className="mt-1.5 text-[13px] leading-[1.6] text-[#8b8e9f]">
            Focused tooling engineered to give product leads and developers
            certainty before kickoff.
          </p>
        </Reveal>

        {/* Cursor-spotlight architectural hairline grid */}
        <StaggerGroup
          staggerDelay={0.06}
          className="mt-8 grid grid-cols-1 overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.06] gap-[1px] sm:grid-cols-2 lg:grid-cols-3"
        >
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <StaggerItem key={feature.title} className="bg-[#050509]">
                <SpotlightCard
                  spotlightColor={feature.spotlight}
                  className="group h-full p-5 sm:p-6 transition-colors duration-200 hover:bg-[#080811]"
                >
                  <Icon
                    className={`w-4 h-4 text-[#8b8e9f] transition-colors duration-200 ${feature.glow}`}
                  />
                  <h3 className="mt-3.5 text-[14px] font-medium tracking-[-0.01em] text-[#f4f4f8]">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-[12.5px] leading-[1.6] text-[#83869b]">
                    {feature.description}
                  </p>
                </SpotlightCard>
              </StaggerItem>
            );
          })}
        </StaggerGroup>

        {/* Unified Single Split Comparison Table */}
        <Reveal delay={0.08} distance={20} className="mt-10">
          <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b] divide-y divide-white/[0.07] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#7a7e93]">
                  Without BriefGenix
                </span>
                <span className="font-mono text-[10.5px] text-fuchsia-300/80">
                  Ad-hoc Intake
                </span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {AD_HOC_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-[12.5px] leading-[1.6] text-[#83869b]"
                  >
                    <X className="mt-1 w-3.5 h-3.5 shrink-0 text-fuchsia-400/75" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#080811] p-5 sm:p-6">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cyan-200">
                  With BriefGenix
                </span>
                <span className="font-mono text-[10.5px] text-cyan-300">
                  Structured Clarity
                </span>
              </div>
              <ul className="mt-4 space-y-2.5">
                {BRIEFGENIX_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-[12.5px] leading-[1.6] text-[#d5d7e4]"
                  >
                    <Check className="mt-1 w-3.5 h-3.5 shrink-0 text-cyan-300" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
