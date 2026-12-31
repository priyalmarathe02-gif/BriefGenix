"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "secondary" | "ghost";
type ButtonSize = "sm" | "md";

interface BaseProps {
  variant?: ButtonVariant;
  size?: ButtonSize;
  shape?: "default" | "pill";
  children: ReactNode;
  className?: string;
}

type ButtonAsButton = BaseProps &
  ButtonHTMLAttributes<HTMLButtonElement> & {
    href?: undefined;
  };

type ButtonAsLink = BaseProps & {
  href: string;
  onClick?: () => void;
  ariaLabel?: string;
  prefetch?: boolean;
};

type ButtonProps = ButtonAsButton | ButtonAsLink;

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-[12.5px] gap-1.5",
  md: "h-10 px-5 text-[13px] gap-2",
};

const shapeClasses: Record<"default" | "pill", string> = {
  default: "rounded-lg",
  pill: "rounded-full",
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "relative isolate overflow-hidden bg-[#12101e] text-[#f8f8fc] border border-white/[0.16] shadow-[0_0_24px_-8px_rgba(139,92,246,0.55)] hover:border-violet-400/50 hover:shadow-[0_0_32px_-6px_rgba(232,57,168,0.45)] before:absolute before:inset-0 before:-z-10 before:bg-gradient-to-r before:from-[#e839a8]/22 before:via-[#8b5cf6]/25 before:to-[#22d3ee]/22 before:opacity-80 hover:before:opacity-100 before:transition-opacity before:duration-300",
  secondary:
    "bg-white/[0.035] text-[#e4e5ef] border border-white/[0.1] hover:bg-white/[0.065] hover:border-white/[0.18] hover:text-white",
  ghost:
    "bg-transparent text-[#989bae] border border-transparent hover:text-[#f4f4f8] hover:bg-white/[0.04]",
};

export function Button(props: ButtonProps) {
  const {
    variant = "primary",
    size = "md",
    shape = "default",
    className = "",
    children,
  } = props;

  const classes = `inline-flex items-center justify-center font-medium leading-none tracking-[-0.01em] transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400/60 active:scale-[0.985] ${sizeClasses[size]} ${shapeClasses[shape]} ${variantClasses[variant]} ${className}`;

  if ("href" in props && props.href !== undefined) {
    return (
      <Link
        href={props.href}
        onClick={props.onClick}
        aria-label={props.ariaLabel}
        prefetch={props.prefetch}
        className={classes}
      >
        {children}
      </Link>
    );
  }

  const {
    type = "button",
    variant: _v,
    size: _s,
    shape: _sh,
    className: _c,
    children: _ch,
    ...rest
  } = props as ButtonAsButton;

  void _v;
  void _s;
  void _sh;
  void _c;
  void _ch;

  return (
    <button type={type} className={classes} {...rest}>
      {children}
    </button>
  );
}
