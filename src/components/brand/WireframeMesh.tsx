"use client";

import { useEffect, useRef } from "react";

interface WireframeMeshProps {
  variant?: "hero" | "ambient";
  className?: string;
}

/**
 * Renders an original multi-ribbon harmonic wireframe mesh with magenta-violet-cyan
 * spectral gradients and drifting intersection pulses on pure obsidian black.
 */
export function WireframeMesh({
  variant = "hero",
  className = "",
}: WireframeMeshProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduceMotion = motionQuery.matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let pointerX = 0.5;
    let pointerY = 0.5;
    let targetX = 0.5;
    let targetY = 0.5;
    let scrollFactor = 0;

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduceMotion) {
        drawFrame(0);
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (reduceMotion) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        targetX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        targetY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      }
    };

    const handleScroll = () => {
      if (reduceMotion) return;
      scrollFactor = Math.min(1.5, window.scrollY / 700);
    };

    const drawFrame = (timeMs: number) => {
      const t = timeMs * 0.00072;
      pointerX += (targetX - pointerX) * 0.05;
      pointerY += (targetY - pointerY) * 0.05;

      ctx.clearRect(0, 0, width, height);

      const ribbonCount = variant === "hero" ? 30 : 18;
      const cols = variant === "hero" ? 80 : 54;
      const baseAlpha = variant === "hero" ? 0.68 : 0.28;

      const grid: Array<Array<{ x: number; y: number }>> = [];
      const pointerShiftX = (pointerX - 0.5) * 0.65;
      const pointerShiftY = (pointerY - 0.5) * 22;

      for (let r = 0; r < ribbonCount; r++) {
        const rowNorm = r / (ribbonCount - 1);
        const rowPoints: Array<{ x: number; y: number }> = [];

        const perspective = 0.4 + rowNorm * 0.92;
        const baseY =
          variant === "hero"
            ? height * (0.28 + rowNorm * 0.64) +
              pointerShiftY * (rowNorm - 0.3) +
              scrollFactor * 16 * (1 - rowNorm)
            : height * (0.26 + rowNorm * 0.64);

        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const x =
            width * (-0.06 + u * 1.12) +
            (u - 0.5) * rowNorm * (variant === "hero" ? 150 : 80);

          const wave1 =
            Math.sin(
              u * 4.5 - t * 1.35 + rowNorm * 3.1 + pointerShiftX + scrollFactor * 0.6,
            ) *
            (28 + rowNorm * 24);
          const wave2 =
            Math.cos(u * 8.2 + t * 0.95 - rowNorm * 2.2) *
            (12 + rowNorm * 11);
          const ridgeLift =
            Math.pow(Math.sin(u * Math.PI * 1.12 - 0.16), 2) *
            (variant === "hero" ? -56 : -30) *
            (1 - rowNorm * 0.35);
          const rightCrest =
            Math.exp(-Math.pow((u - 0.82) * 3.6, 2)) *
            (variant === "hero" ? -88 : -44) *
            (0.48 + Math.sin(rowNorm * Math.PI) * 0.72);
          const leftCrest =
            Math.exp(-Math.pow((u - 0.15) * 3.9, 2)) *
            (variant === "hero" ? -56 : -28) *
            (0.5 + rowNorm * 0.65);

          const y =
            baseY +
            (wave1 + wave2 + ridgeLift + rightCrest + leftCrest) * perspective;

          rowPoints.push({ x, y });
        }

        grid.push(rowPoints);
      }

      // Longitudinal harmonic curves
      for (let r = 0; r < ribbonCount; r++) {
        const rowNorm = r / (ribbonCount - 1);
        const pts = grid[r];

        const lineGrad = ctx.createLinearGradient(0, 0, width, 0);
        const edgeFade = Math.sin(rowNorm * Math.PI);
        const alpha = baseAlpha * (0.28 + 0.72 * edgeFade);

        lineGrad.addColorStop(0.0, `rgba(232, 57, 168, ${(alpha * 0.12).toFixed(3)})`);
        lineGrad.addColorStop(0.22, `rgba(232, 57, 168, ${alpha.toFixed(3)})`);
        lineGrad.addColorStop(0.52, `rgba(139, 92, 246, ${(alpha * 0.92).toFixed(3)})`);
        lineGrad.addColorStop(0.82, `rgba(34, 211, 238, ${alpha.toFixed(3)})`);
        lineGrad.addColorStop(1.0, `rgba(34, 211, 238, ${(alpha * 0.14).toFixed(3)})`);

        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let c = 1; c < pts.length; c++) {
          const prev = pts[c - 1];
          const curr = pts[c];
          const cx = (prev.x + curr.x) * 0.5;
          const cy = (prev.y + curr.y) * 0.5;
          ctx.quadraticCurveTo(prev.x, prev.y, cx, cy);
        }
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = variant === "hero" ? 0.9 + rowNorm * 0.5 : 0.78;
        ctx.stroke();
      }

      // Transverse architectural lattice ribs
      const colStep = variant === "hero" ? 2 : 3;
      for (let c = 0; c <= cols; c += colStep) {
        const u = c / cols;
        const ribAlpha = (variant === "hero" ? 0.2 : 0.09) * Math.sin(u * Math.PI);
        if (ribAlpha <= 0.01) continue;

        const strokeColor =
          u < 0.36
            ? `rgba(232, 57, 168, ${ribAlpha.toFixed(3)})`
            : u < 0.66
              ? `rgba(139, 92, 246, ${ribAlpha.toFixed(3)})`
              : `rgba(34, 211, 238, ${ribAlpha.toFixed(3)})`;

        ctx.beginPath();
        ctx.moveTo(grid[0][c].x, grid[0][c].y);
        for (let r = 1; r < ribbonCount; r++) {
          ctx.lineTo(grid[r][c].x, grid[r][c].y);
        }
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }

      // Subtle glowing pulse nodes gliding along crest ribbons on hero
      if (variant === "hero") {
        const pulseIndices = [
          { r: 8, offset: 0.12, color: "232, 57, 168" },
          { r: 14, offset: 0.45, color: "139, 92, 246" },
          { r: 20, offset: 0.78, color: "34, 211, 238" },
        ];
        for (const p of pulseIndices) {
          const uPos = (p.offset + t * 0.12) % 1;
          const colIdx = Math.min(cols, Math.max(0, Math.floor(uPos * cols)));
          const pt = grid[p.r]?.[colIdx];
          if (!pt) continue;
          const glow = Math.sin(uPos * Math.PI);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.color}, ${(0.75 * glow).toFixed(3)})`;
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      drawFrame(now);
      if (!reduceMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reduceMotion = e.matches;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (reduceMotion) {
        drawFrame(0);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    handleResize();
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    motionQuery.addEventListener("change", onMotionChange);

    if (reduceMotion) {
      drawFrame(0);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("scroll", handleScroll);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, [variant]);

  return (
    <div
      className={`pointer-events-none select-none overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <div
        className="absolute inset-x-0 bottom-0 h-[72%] opacity-75"
        style={{
          background:
            variant === "hero"
              ? "radial-gradient(ellipse 55% 48% at 20% 92%, rgba(232,57,168,0.16), transparent 62%), radial-gradient(ellipse 52% 44% at 82% 88%, rgba(34,211,238,0.15), transparent 62%), radial-gradient(ellipse 48% 42% at 50% 86%, rgba(139,92,246,0.12), transparent 64%)"
              : "radial-gradient(ellipse 50% 40% at 25% 90%, rgba(232,57,168,0.09), transparent 62%), radial-gradient(ellipse 50% 40% at 78% 88%, rgba(34,211,238,0.09), transparent 62%)",
        }}
      />
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(to bottom, #030306 0%, transparent 26%, transparent 78%, #030306 100%), linear-gradient(to right, #030306 0%, transparent 12%, transparent 88%, #030306 100%)",
        }}
      />
    </div>
  );
}
