"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  MessageSquareText,
  Quote,
  Sparkles,
} from "lucide-react";
import { useState } from "react";
import { Reveal } from "@/components/ui/Reveal";
import { ConfidenceBadge } from "@/components/ui/StatusBadge";
import { TRANSFORMATION_SAMPLES } from "@/lib/data/landing-demo";
import type { RequirementConfidence } from "@/types/project";

const highlightClasses: Record<RequirementConfidence, string> = {
  confirmed:
    "bg-cyan-400/[0.08] text-cyan-100 decoration-cyan-400/55 underline underline-offset-4",
  unclear:
    "bg-violet-400/[0.11] text-violet-100 decoration-violet-400/60 underline decoration-dashed underline-offset-4",
  missing:
    "bg-fuchsia-500/[0.1] text-fuchsia-100 decoration-fuchsia-400/60 underline decoration-dotted underline-offset-4",
};

const TRIAGE_LEGEND = [
  {
    confidence: "confirmed" as const,
    title: "Explicit & Actionable",
    detail:
      "Clear deliverable statements with unambiguous scope ready for build estimation.",
    example: "\"Clients upload invoices & approve quotes on mobile.\"",
  },
  {
    confidence: "unclear" as const,
    title: "Hedged or Conditional",
    detail:
      "Soft qualifiers and tentative options flagged before estimates lock.",
    example: "\"Support Stripe—or maybe PayPal too?\"",
  },
  {
    confidence: "missing" as const,
    title: "Omitted Prerequisites",
    detail:
      "Missing timelines, compliance owners, or API dependencies surfaced early.",
    example: "\"Once legal clears retention rules · SLA pending.\"",
  },
];

export function TransformationDemo() {
  const [selectedId, setSelectedId] = useState(TRANSFORMATION_SAMPLES[0].id);
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);

  const current =
    TRANSFORMATION_SAMPLES.find((s) => s.id === selectedId) ??
    TRANSFORMATION_SAMPLES[0];

  const handleSelectScenario = (id: string) => {
    setSelectedId(id);
    setExpandedReqId(null);
  };

  return (
    <section id="product" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Structured Section Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <Reveal direction="right" distance={20} className="max-w-xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a7e93]">
              01 · Signal Extraction
            </p>
            <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
              Unstructured client notes, resolved into clarity.
            </h2>
            <p className="mt-1.5 text-[13px] leading-[1.6] text-[#8b8e9f]">
              Select a channel to inspect how raw discovery messages convert into
              triaged requirement rows.
            </p>
          </Reveal>

          <Reveal direction="left" distance={20}>
            <div
              role="tablist"
              aria-label="Client message scenarios"
              className="inline-flex flex-wrap rounded-lg border border-white/[0.08] bg-[#07070c] p-0.5 self-start"
            >
              {TRANSFORMATION_SAMPLES.map((sample) => {
                const active = sample.id === current.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => handleSelectScenario(sample.id)}
                    className={`relative rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[#f4f4f8]"
                        : "text-[#7a7e93] hover:text-[#c7c9d8]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="demo-tab-indicator"
                        transition={{
                          type: "spring",
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-md border border-white/[0.1] bg-white/[0.06]"
                      />
                    )}
                    <span className="relative z-10">{sample.label}</span>
                  </button>
                );
              })}
            </div>
          </Reveal>
        </div>

        {/* Sleek Flat Split Console (No nested boxes) */}
        <Reveal delay={0.06} distance={22} className="mt-7">
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]/95">
            {/* Scanning top hairline */}
            <motion.div
              key={`scan-${current.id}`}
              initial={{ scaleX: 0, opacity: 0.9 }}
              animate={{ scaleX: 1, opacity: 0.65 }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              aria-hidden="true"
              className="h-[1px] w-full origin-left bg-gradient-to-r from-[#e839a8] via-[#8b5cf6] to-[#22d3ee]"
            />

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="grid grid-cols-1 divide-y divide-white/[0.07] lg:grid-cols-12 lg:divide-x lg:divide-y-0"
              >
                {/* Left: Raw Client Message + Suggested Prompt */}
                <div className="lg:col-span-5 flex flex-col justify-between bg-[#050509] p-5">
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/[0.06]">
                      <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#989bae]">
                        <MessageSquareText className="w-3.5 h-3.5 text-violet-400" />
                        <span>{current.sourceChannel}</span>
                      </div>
                      <span className="font-mono text-[10.5px] text-[#66697d]">
                        {current.sender.split(",")[0]}
                      </span>
                    </div>

                    <p className="mt-3.5 text-[13px] leading-[1.75] text-[#d3d5e2]">
                      {current.highlightedSegments.map((seg, idx) =>
                        seg.confidence ? (
                          <span
                            key={idx}
                            className={`rounded-[2px] px-0.5 ${highlightClasses[seg.confidence]}`}
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={idx}>{seg.text}</span>
                        ),
                      )}
                    </p>
                  </div>

                  {/* Compact Follow-up Line */}
                  <div className="mt-5 flex items-start gap-2 border-t border-white/[0.06] pt-3.5 text-[12px] leading-[1.55] text-[#a5a8ba]">
                    <ArrowRight className="mt-0.5 w-3.5 h-3.5 shrink-0 text-violet-300" />
                    <div>
                      <span className="font-mono text-[10.5px] text-violet-300 mr-1.5">
                        Follow-up:
                      </span>
                      {current.suggestedFollowUp}
                    </div>
                  </div>
                </div>

                {/* Right: Clean Hairline-Divided Requirement Rows */}
                <div className="lg:col-span-7 flex flex-col">
                  <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-3">
                    <div className="flex items-center gap-2 text-[11.5px] font-mono text-[#c7c9d8]">
                      <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Structured Brief Output</span>
                    </div>
                    <span className="font-mono text-[10.5px] text-[#6e7287]">
                      Click row to inspect quote
                    </span>
                  </div>

                  <div className="divide-y divide-white/[0.06]">
                    {current.extracted.map((item, idx) => {
                      const isOpen = expandedReqId === item.id;
                      return (
                        <motion.div
                          key={item.id}
                          initial={{ opacity: 0, x: 14 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.28,
                            delay: idx * 0.06,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="transition-colors hover:bg-white/[0.02]"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedReqId(isOpen ? null : item.id)
                            }
                            aria-expanded={isOpen}
                            className="w-full px-5 py-3.5 text-left cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="font-mono text-[10.5px] text-[#66697d]">
                                  {item.id}
                                </span>
                                <span className="text-[11px] text-[#7e8297]">
                                  {item.domain}
                                </span>
                                <span className="text-[#404354]">·</span>
                                <span className="truncate text-[13.5px] font-medium text-[#f4f4f8]">
                                  {item.title}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <ConfidenceBadge
                                  confidence={item.confidence}
                                  compact
                                />
                                <ChevronDown
                                  className={`w-3.5 h-3.5 text-[#5e6175] transition-transform duration-200 ${
                                    isOpen ? "rotate-180 text-[#c7c9d8]" : ""
                                  }`}
                                />
                              </div>
                            </div>
                            <p className="mt-1 text-[12.5px] text-[#888c9f]">
                              {item.detail}
                            </p>
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="mx-5 mb-3.5 space-y-1 border-l border-violet-400/40 pl-3 text-[12px]">
                                  <p className="flex items-start gap-1.5 text-[#989bae]">
                                    <Quote className="mt-0.5 w-3 h-3 shrink-0 text-violet-300" />
                                    <span className="italic">
                                      {item.sourceQuote}
                                    </span>
                                  </p>
                                  <p className="font-mono text-[11px] text-[#b8bbd0]">
                                    → {item.actionNote}
                                  </p>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </Reveal>

        {/* Clean Hairline Triage Legend Strip (No bulky cards) */}
        <Reveal delay={0.1} distance={18} className="mt-7">
          <div className="grid grid-cols-1 divide-y divide-white/[0.06] border-y border-white/[0.07] md:grid-cols-3 md:divide-x md:divide-y-0">
            {TRIAGE_LEGEND.map((item) => (
              <div
                key={item.confidence}
                className="py-4 md:px-5 first:md:pl-0 last:md:pr-0"
              >
                <div className="flex items-center justify-between gap-2">
                  <ConfidenceBadge confidence={item.confidence} compact />
                  <span className="text-[12.5px] font-medium text-[#e4e5ef]">
                    {item.title}
                  </span>
                </div>
                <p className="mt-2 text-[12.5px] leading-[1.6] text-[#83869b]">
                  {item.detail}
                </p>
                <p className="mt-1.5 font-mono text-[11px] text-[#5e6175]">
                  {item.example}
                </p>
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
