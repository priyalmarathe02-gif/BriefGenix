"use client";

import { motion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useRef } from "react";
import { WireframeMesh } from "@/components/brand/WireframeMesh";
import { Button } from "@/components/ui/Button";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const HERO_SIGNALS = [
  "Confirmed Requirement Extraction",
  "Ambiguity & Hedging Detection",
  "Missing Prerequisite Alerts",
  "Automated Client Follow-ups",
  "Scope Boundary Guardrails",
  "Engineering-Ready Briefs",
];

export function HeroSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const contentY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0.18]);
  const meshY = useTransform(scrollYProgress, [0, 1], [0, 44]);
  const meshScale = useTransform(scrollYProgress, [0, 1], [1, 1.05]);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-between overflow-hidden border-b border-white/[0.06] bg-[#030306]"
    >
      {/* Parallax animated abstract wireframe horizon */}
      <motion.div
        style={{ y: meshY, scale: meshScale }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[360px] sm:h-[420px] md:h-[460px]"
      >
        <WireframeMesh variant="hero" className="h-full w-full" />
      </motion.div>

      {/* Main Centered Hero Content */}
      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pt-16 pb-20 text-center sm:px-6 sm:pt-20 sm:pb-24"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.52, ease: EASE }}
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.1] bg-white/[0.03] px-3.5 py-1 text-[11.5px] text-[#c0c3d4] backdrop-blur-md"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
          <span className="font-mono tracking-tight">
            BriefGenix · Requirement Intelligence
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.62, delay: 0.08, ease: EASE }}
          className="mx-auto mt-6 max-w-2xl font-[family-name:var(--font-display)] text-[1.75rem] leading-[1.2] font-medium tracking-[-0.028em] text-[#f4f4f8] sm:text-[2.15rem] md:text-[2.45rem]"
        >
          Know what the client wants{" "}
          <span className="gradient-text-brand animate-gradient-shift sm:block">
            before you build.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.62, delay: 0.16, ease: EASE }}
          className="mx-auto mt-4 max-w-xl text-[13.5px] leading-[1.7] text-[#989bae] sm:text-[14.5px]"
        >
          BriefGenix synthesizes messy client emails, discovery notes, and chat
          threads into structured project briefs—separating confirmed scope from
          unclear assumptions and missing decisions.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.62, delay: 0.24, ease: EASE }}
          className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row"
        >
          <Button href="/dashboard" variant="primary" size="md">
            <span>Start Building</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Button>
          <Button href="#how-it-works" variant="secondary" size="md">
            <span>Explore How It Works</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#989bae]" />
          </Button>
        </motion.div>
      </motion.div>

      {/* Bottom sliding signal ticker grounding the hero */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.7, delay: 0.35 }}
        className="relative z-10 border-t border-white/[0.06] bg-[#030306]/65 backdrop-blur-md"
      >
        <div
          className="mx-auto max-w-6xl overflow-hidden py-3"
          style={{
            maskImage:
              "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
            WebkitMaskImage:
              "linear-gradient(to right, transparent, black 10%, black 90%, transparent)",
          }}
        >
          <div className="animate-marquee items-center gap-8">
            {[...HERO_SIGNALS, ...HERO_SIGNALS].map((item, idx) => (
              <div
                key={`${item}-${idx}`}
                className="inline-flex shrink-0 items-center gap-2.5 text-[11.5px] font-mono text-[#83869b]"
              >
                <span
                  className={`h-1 w-1 rounded-full ${
                    idx % 3 === 0
                      ? "bg-cyan-400"
                      : idx % 3 === 1
                        ? "bg-violet-400"
                        : "bg-[#e839a8]"
                  }`}
                />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </section>
  );
}
