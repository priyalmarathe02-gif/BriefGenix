"use client";

import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import {
  CheckCircle2,
  FileCheck2,
  Inbox,
  MailQuestion,
  Radar,
} from "lucide-react";
import { useRef, useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { ConfidenceBadge } from "@/components/ui/StatusBadge";

const STAGES = [
  {
    index: "01",
    title: "Multi-channel discovery intake",
    summary:
      "Ingest scattered emails, Slack threads, and call transcripts into one context stream without rigid client forms.",
    icon: Inbox,
    previewTitle: "Incoming Context Queue · 3 Sources Linked",
    previewItems: [
      {
        tag: "EMAIL",
        line: "Vendor portal mobile flow + dark theme requested",
      },
      {
        tag: "SLACK",
        line: "PayPal mentioned casually alongside Stripe baseline",
      },
      {
        tag: "CALL 14:20",
        line: "Retention rules deferred to client legal counsel",
      },
    ],
  },
  {
    index: "02",
    title: "Linguistic ambiguity detection",
    summary:
      "Parse intent strength—separating hard commitments from hedging language, conditionals, and missing constraints.",
    icon: Radar,
    previewTitle: "Certainty Classifier · 13 Clauses Evaluated",
    previewItems: [
      {
        tag: "CONFIRMED",
        line: "Invoice upload & quote approval UX (100% explicit)",
        confidence: "confirmed" as const,
      },
      {
        tag: "UNCLEAR",
        line: "Dual gateway requirement ('or maybe PayPal too?')",
        confidence: "unclear" as const,
      },
      {
        tag: "MISSING",
        line: "Legal data retention duration & target go-live date",
        confidence: "missing" as const,
      },
    ],
  },
  {
    index: "03",
    title: "Targeted client gap closure",
    summary:
      "Draft concise decision prompts tied directly to unresolved lines instead of repeating discovery meetings.",
    icon: MailQuestion,
    previewTitle: "Clarification Dispatch · 2 Open Decisions",
    previewItems: [
      {
        tag: "Q1 · SCOPE",
        line: "Is PayPal mandatory for v1 launch, or Stripe-only first?",
      },
      {
        tag: "Q2 · LEGAL",
        line: "What retention window (e.g., 5 vs 7 years) does compliance require?",
      },
      {
        tag: "STATUS",
        line: "Ready to copy or send before engineering sizing begins.",
      },
    ],
  },
  {
    index: "04",
    title: "Locked engineering specification",
    summary:
      "Move resolved items to Confirmed and export a clean, versioned brief ready for sprint execution.",
    icon: FileCheck2,
    previewTitle: "Specification v1.2 · Build Ready",
    previewItems: [
      {
        tag: "LOCKED",
        line: "11 / 11 requirements confirmed · 0 open ambiguities",
      },
      {
        tag: "BOUNDARY",
        line: "PayPal formally deferred to Phase 2 scope",
      },
      {
        tag: "SIGN-OFF",
        line: "Approved for sprint breakdown & architecture handoff",
      },
    ],
  },
];

export function WorkflowSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start 75%", "end 45%"],
  });

  const beamScaleY = useTransform(scrollYProgress, [0, 1], [0.15, 1]);
  const activeStage = STAGES[activeIndex] ?? STAGES[0];

  return (
    <section
      id="how-it-works"
      ref={containerRef}
      className="relative border-t border-white/[0.06] bg-[#040408] py-20 sm:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal direction="up" distance={20} className="max-w-xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a7e93]">
            02 · Workflow
          </p>
          <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
            Four disciplined stages from raw thread to locked scope.
          </h2>
          <p className="mt-1.5 text-[13px] leading-[1.6] text-[#8b8e9f]">
            Select any stage to trace how BriefGenix transforms unstructured
            client threads into build-ready clarity.
          </p>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Sleek Flat Editorial List with Scroll Rail */}
          <Reveal direction="right" distance={20} className="lg:col-span-6 relative">
            <div className="relative pl-6">
              <div
                aria-hidden="true"
                className="absolute top-3 bottom-3 left-1.5 w-[1.5px] bg-white/[0.08]"
              />
              <motion.div
                aria-hidden="true"
                style={{ scaleY: beamScaleY }}
                className="absolute top-3 bottom-3 left-1.5 w-[1.5px] origin-top bg-gradient-to-b from-[#e839a8] via-[#8b5cf6] to-[#22d3ee]"
              />

              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                {STAGES.map((stage, idx) => {
                  const Icon = stage.icon;
                  const active = idx === activeIndex;

                  return (
                    <button
                      key={stage.index}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`group relative w-full py-4 px-3.5 text-left transition-colors duration-200 cursor-pointer ${
                        active ? "bg-white/[0.03]" : "hover:bg-white/[0.015]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute top-5.5 -left-[22px] h-2.5 w-2.5 rounded-full border transition-all duration-200 ${
                          active
                            ? "border-cyan-300 bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.85)]"
                            : "border-white/25 bg-[#040408] group-hover:border-violet-300"
                        }`}
                      />

                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <Icon
                            className={`w-3.5 h-3.5 transition-colors ${
                              active ? "text-cyan-300" : "text-[#6e7287]"
                            }`}
                          />
                          <h3
                            className={`text-[14px] font-medium transition-colors ${
                              active
                                ? "text-[#f4f4f8]"
                                : "text-[#b8bbd0] group-hover:text-[#f4f4f8]"
                            }`}
                          >
                            {stage.title}
                          </h3>
                        </div>
                        <span className="font-mono text-[11px] text-[#5e6175]">
                          {stage.index}
                        </span>
                      </div>
                      <p className="mt-1.5 pl-6 text-[12.5px] leading-[1.6] text-[#83869b]">
                        {stage.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>

          {/* Right: Clean Hairline-Structured Stage Output Sheet */}
          <Reveal
            direction="left"
            distance={20}
            className="lg:col-span-6 lg:sticky lg:top-24"
          >
            <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]">
              <div
                aria-hidden="true"
                className="h-[1px] w-full bg-gradient-to-r from-[#e839a8]/60 via-[#8b5cf6]/60 to-[#22d3ee]/60"
              />

              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
                <span className="font-mono text-[11px] text-[#989bae]">
                  STAGE {activeStage.index} / 04
                </span>
                <div className="flex items-center gap-1.5">
                  {STAGES.map((st, idx) => (
                    <button
                      key={st.index}
                      type="button"
                      aria-label={`View stage ${st.index}`}
                      onClick={() => setActiveIndex(idx)}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === activeIndex
                          ? "w-5 bg-gradient-to-r from-[#e839a8] to-[#22d3ee]"
                          : "w-1.5 bg-white/15 hover:bg-white/30"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeStage.index}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3.5">
                    <p className="text-[13.5px] font-medium text-[#f4f4f8]">
                      {activeStage.previewTitle}
                    </p>
                    <CheckCircle2 className="w-4 h-4 text-cyan-400/80" />
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {activeStage.previewItems.map((entry, idx) => (
                      <motion.div
                        key={entry.line}
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          duration: 0.24,
                          delay: idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="px-5 py-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10.5px] text-violet-300">
                            {entry.tag}
                          </span>
                          {"confidence" in entry && entry.confidence && (
                            <ConfidenceBadge
                              confidence={entry.confidence}
                              compact
                            />
                          )}
                        </div>
                        <p className="mt-1 text-[13px] leading-[1.55] text-[#d3d5e2]">
                          {entry.line}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-3 text-[11px] font-mono text-[#6e7287]">
                <span>Pipeline state synced</span>
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((prev) => (prev + 1) % STAGES.length)
                  }
                  className="text-cyan-300 hover:text-cyan-200 transition-colors cursor-pointer"
                >
                  Next stage →
                </button>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
