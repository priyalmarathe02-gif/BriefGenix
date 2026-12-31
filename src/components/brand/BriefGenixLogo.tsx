import Link from "next/link";
import { useId } from "react";

interface BriefGenixLogoProps {
  href?: string;
  size?: "sm" | "md";
  showWordmark?: boolean;
}

export function BriefGenixLogo({
  href = "/",
  size = "md",
  showWordmark = true,
}: BriefGenixLogoProps) {
  const gradId = useId();
  const markSize = size === "sm" ? 22 : 26;

  const content = (
    <span className="inline-flex items-center gap-2.5 select-none group">
      <svg
        width={markSize}
        height={markSize}
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 transition-transform duration-300 group-hover:scale-[1.04]"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="2"
            y1="4"
            x2="26"
            y2="24"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#e839a8" />
            <stop offset="52%" stopColor="#8b5cf6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="25"
          height="25"
          rx="6.5"
          fill="rgba(255,255,255,0.025)"
          stroke="rgba(255,255,255,0.12)"
        />
        {/* Interlocking precision signal planes */}
        <path
          d="M7.5 18.5C10.5 12.2 13.8 9.2 20.5 9.2"
          stroke={`url(#${gradId})`}
          strokeWidth="1.65"
          strokeLinecap="round"
        />
        <path
          d="M7.5 14.2C11.2 14.2 14.2 12.4 18.2 7.5"
          stroke={`url(#${gradId})`}
          strokeWidth="1.35"
          strokeOpacity="0.72"
          strokeLinecap="round"
        />
        <path
          d="M9.8 20.5C14.2 19.8 17.5 17.3 20.5 13.2"
          stroke={`url(#${gradId})`}
          strokeWidth="1.35"
          strokeOpacity="0.58"
          strokeLinecap="round"
        />
        <circle cx="20.5" cy="9.2" r="1.65" fill="#22d3ee" />
        <circle cx="7.5" cy="18.5" r="1.45" fill="#e839a8" />
      </svg>

      {showWordmark && (
        <span
          className={`font-[family-name:var(--font-display)] tracking-[-0.02em] font-medium text-[#f4f4f8] ${
            size === "sm" ? "text-[14px]" : "text-[15px]"
          }`}
        >
          Brief<span className="text-[#989bae] font-normal">Genix</span>
        </span>
      )}
    </span>
  );

  if (!href) return content;

  return (
    <Link
      href={href}
      aria-label="BriefGenix Home"
      className="inline-flex items-center focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-violet-400/60 rounded-md"
    >
      {content}
    </Link>
  );
}
