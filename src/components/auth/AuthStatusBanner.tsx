import { AlertCircle, CheckCircle2, ServerCrash } from "lucide-react";

interface AuthStatusBannerProps {
  tone: "error" | "warning" | "success";
  title: string;
  message: string;
}

const TONE_CLASSES = {
  error: {
    container: "border-fuchsia-400/30 bg-fuchsia-500/[0.08] text-fuchsia-100",
    icon: AlertCircle,
    iconColor: "text-fuchsia-300",
  },
  warning: {
    container: "border-violet-400/30 bg-violet-500/[0.08] text-violet-100",
    icon: ServerCrash,
    iconColor: "text-violet-300",
  },
  success: {
    container: "border-cyan-400/30 bg-cyan-400/[0.08] text-cyan-100",
    icon: CheckCircle2,
    iconColor: "text-cyan-300",
  },
};

export function AuthStatusBanner({
  tone,
  title,
  message,
}: AuthStatusBannerProps) {
  const cfg = TONE_CLASSES[tone];
  const Icon = cfg.icon;

  return (
    <div
      role={tone === "success" ? "status" : "alert"}
      className={`rounded-lg border p-3 text-[12px] leading-[1.55] ${cfg.container}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`mt-0.5 w-4 h-4 shrink-0 ${cfg.iconColor}`} />
        <div>
          <p className="font-medium">{title}</p>
          <p className="mt-0.5 text-white/75">{message}</p>
        </div>
      </div>
    </div>
  );
}
