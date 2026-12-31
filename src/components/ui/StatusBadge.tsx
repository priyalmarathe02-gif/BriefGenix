import { AlertCircle, CheckCircle2, MinusCircle } from "lucide-react";
import type { RequirementConfidence } from "@/types/project";

const confidenceStyles: Record<
  RequirementConfidence,
  { label: string; classes: string; dot: string; icon: typeof CheckCircle2 }
> = {
  confirmed: {
    label: "Confirmed",
    classes: "bg-cyan-400/[0.08] text-cyan-300 border-cyan-400/25",
    dot: "bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]",
    icon: CheckCircle2,
  },
  unclear: {
    label: "Unclear",
    classes: "bg-violet-400/[0.09] text-violet-300 border-violet-400/25",
    dot: "bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.8)]",
    icon: AlertCircle,
  },
  missing: {
    label: "Missing",
    classes: "bg-fuchsia-500/[0.09] text-fuchsia-300 border-fuchsia-400/25",
    dot: "bg-[#e839a8] shadow-[0_0_8px_rgba(232,57,168,0.8)]",
    icon: MinusCircle,
  },
};

export function ConfidenceBadge({
  confidence,
  compact = false,
}: {
  confidence: RequirementConfidence;
  compact?: boolean;
}) {
  const cfg = confidenceStyles[confidence];
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono tracking-tight ${
        compact ? "px-2 py-0.5 text-[10.5px]" : "px-2.5 py-0.5 text-[11px]"
      } ${cfg.classes}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{cfg.label}</span>
    </span>
  );
}
