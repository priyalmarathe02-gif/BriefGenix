"use client";

import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BriefGenixLogo } from "@/components/brand/BriefGenixLogo";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  subtitleNode: ReactNode;
  children: ReactNode;
}

export function AuthShell({
  eyebrow,
  title,
  subtitleNode,
  children,
}: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-clip bg-[#030306] px-4 py-6 text-[#f4f4f8] sm:px-6 sm:py-10">
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-10 w-full max-w-[940px] overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#07070d] p-2.5 shadow-[0_32px_100px_-24px_rgba(0,0,0,0.95)] sm:p-3"
      >
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-12">
          {/* Left Visual Panel: Custom BriefGenix Signal-to-Structure Artwork */}
          <div className="relative hidden min-h-[580px] flex-col justify-between overflow-hidden rounded-[18px] border border-white/[0.07] bg-[#030306] lg:col-span-6 lg:flex">
            <Image
              src="/images/briefgenix-auth-visual.jpg"
              alt="BriefGenix abstract visual showing unstructured client streams organizing into structured specifications"
              fill
              priority
              sizes="(min-width: 1024px) 460px, 100vw"
              className="object-cover object-center"
            />

            {/* Soft edge vignette for legibility */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "linear-gradient(to bottom, rgba(3,3,6,0.72) 0%, rgba(3,3,6,0.08) 28%, rgba(3,3,6,0.12) 68%, rgba(3,3,6,0.88) 100%)",
              }}
            />

            {/* Top Center Logo Mark */}
            <div className="relative z-10 flex items-center justify-center pt-7">
              <BriefGenixLogo href="/" size="md" />
            </div>

            {/* Bottom Minimal Caption */}
            <div className="relative z-10 p-6">
              <div className="rounded-xl border border-white/[0.08] bg-[#05050a]/75 px-4 py-3 backdrop-blur-md">
                <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-cyan-300">
                  Requirement Intelligence
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.55] text-[#c7c9d8]">
                  Turn fragmented client threads into confirmed, evidence-backed
                  engineering briefs before you build.
                </p>
              </div>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="flex flex-col justify-center rounded-[18px] bg-[#07070d] px-4 py-6 sm:px-8 sm:py-8 lg:col-span-6">
            {/* Compact Top Utility Row */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Link
                  href="/"
                  aria-label="Back to BriefGenix home"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.09] bg-white/[0.025] text-[#989bae] transition-colors hover:border-white/[0.18] hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                </Link>
                <div className="lg:hidden">
                  <BriefGenixLogo href="/" size="sm" />
                </div>
              </div>

              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[#7a7e93]">
                {eyebrow}
              </span>
            </div>

            {/* Heading + Inline Switch Link */}
            <div className="mt-6">
              <h1 className="font-[family-name:var(--font-display)] text-[1.35rem] font-medium tracking-[-0.022em] text-[#f4f4f8] sm:text-[1.45rem]">
                {title}
              </h1>
              <div className="mt-1.5 text-[12.5px] text-[#8b8e9f]">
                {subtitleNode}
              </div>
            </div>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
