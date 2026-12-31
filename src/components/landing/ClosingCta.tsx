"use client";

import { ArrowRight, ArrowUpRight, Layers } from "lucide-react";
import Link from "next/link";
import { WireframeMesh } from "@/components/brand/WireframeMesh";
import { Button } from "@/components/ui/Button";
import { Reveal } from "@/components/ui/Reveal";

const WORKSPACE_FLOW = [
  {
    step: "01",
    title: "Initialize Project",
    detail: "Create a structured project container before client intake begins.",
    tag: "POST /api/projects",
  },
  {
    step: "02",
    title: "Preserve Verbatim Requests",
    detail: "Store versioned client messages without modifying original text.",
    tag: "POST /requests",
  },
  {
    step: "03",
    title: "Triage & Confirm Brief",
    detail: "Review Confirmed, Unclear, and Missing requirements with evidence.",
    tag: "Stage 4–7 Pipeline",
  },
];

export function ClosingCta() {
  return (
    <section className="relative overflow-hidden border-t border-white/[0.06] bg-[#030306] py-20 sm:py-28">
      <div className="pointer-events-none absolute inset-0 opacity-70">
        <WireframeMesh variant="ambient" className="h-full w-full" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal direction="up" distance={18} className="mb-5">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#7a7e93]">
            04 · Workspace
          </p>
          <h2 className="mt-1.5 font-[family-name:var(--font-display)] text-[1.25rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.45rem]">
            Every brief tracked in one dark workspace.
          </h2>
        </Reveal>

        {/* Clean Workspace Architecture Bridge */}
        <Reveal distance={22} className="mb-20">
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#06060b]/95">
            <div className="flex flex-col gap-2 border-b border-white/[0.06] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-violet-300" />
                <span className="text-[13px] font-medium text-[#e4e5ef]">
                  BriefGenix Project Pipeline
                </span>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300 transition-colors hover:text-cyan-200"
              >
                <span>Open dashboard</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-1 divide-y divide-white/[0.06] md:grid-cols-3 md:divide-x md:divide-y-0">
              {WORKSPACE_FLOW.map((item) => (
                <div key={item.step} className="px-5 py-4">
                  <div className="flex items-center justify-between font-mono text-[10.5px]">
                    <span className="text-[#66697d]">{item.step}</span>
                    <span className="text-violet-300">{item.tag}</span>
                  </div>
                  <p className="mt-2 text-[13.5px] font-medium text-[#f4f4f8]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-[12px] leading-[1.55] text-[#83869b]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        {/* Closing Horizon CTA */}
        <Reveal distance={18} className="mx-auto max-w-xl text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#8b8e9f]">
            Ready for Clarity
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-[1.3rem] font-medium tracking-[-0.02em] text-[#f4f4f8] sm:text-[1.55rem]">
            Stop building from guesswork.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-[1.65] text-[#989bae]">
            Open the BriefGenix workspace or create an account to organize
            client discovery into unambiguous specifications.
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button href="/dashboard" variant="primary" size="md">
              <span>Start Building</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
            <Button href="/signup" variant="secondary" size="md">
              Create Account
            </Button>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
