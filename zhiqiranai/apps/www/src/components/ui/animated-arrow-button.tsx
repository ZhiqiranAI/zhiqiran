"use client";

import type { AnchorHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type AnimatedArrowButtonProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "children" | "className"
> & {
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
  size?: "default" | "lg";
  accentColor?: string;
};

export function AnimatedArrowButton({
  children,
  className,
  variant = "primary",
  size = "default",
  accentColor = "var(--accent)",
  ...props
}: AnimatedArrowButtonProps) {
  const textColor =
    variant === "primary" ? "text-[color:var(--accent)]" : "text-[color:var(--ink)]";
  const hoverTextColor =
    variant === "primary" ? "group-hover:text-slate-950" : "group-hover:text-slate-950";

  return (
    <a
      className={cn(
        "group relative inline-flex cursor-pointer items-center justify-center gap-1 overflow-hidden border-4 border-transparent bg-transparent font-semibold transition-all duration-700 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] hover:-translate-y-0.5 hover:rounded-2xl hover:shadow-[0_0_0_12px_transparent] active:scale-95",
        size === "lg" ? "rounded-[100px] px-8 py-4 text-base" : "rounded-[100px] px-6 py-3.5 text-sm",
        variant === "primary"
          ? "bg-[color:var(--surface-glass)]/50 backdrop-blur-sm"
          : "bg-[color:var(--surface-raised-strong)]/86 backdrop-blur-sm",
        className,
      )}
      style={{
        color: variant === "primary" ? accentColor : "var(--ink)",
        boxShadow:
          variant === "primary"
            ? `0 0 0 2px ${accentColor}`
            : "0 0 0 2px color-mix(in oklab, var(--border-strong) 80%, transparent)",
      }}
      {...props}
    >
      <ArrowSvg
        className={cn(
          "absolute -left-1/4 z-10 size-6 transition-all duration-[800ms] [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-hover:left-4",
          hoverTextColor,
          textColor,
        )}
      />
      <span
        className={cn(
          "relative z-10 inline-flex items-center gap-2 whitespace-nowrap transition-all duration-[800ms] [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-hover:translate-x-3",
          size === "lg" ? "-translate-x-3" : "-translate-x-2.5",
          hoverTextColor,
          textColor,
        )}
      >
        {children}
      </span>
      <span
        aria-hidden="true"
        className="absolute left-1/2 top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-0 transition-all duration-[800ms] [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-hover:size-[220px] group-hover:opacity-100"
        style={{ backgroundColor: accentColor }}
      />
      <ArrowSvg
        className={cn(
          "absolute right-4 z-10 size-6 transition-all duration-[800ms] [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] group-hover:-right-1/4",
          hoverTextColor,
          textColor,
        )}
      />
    </a>
  );
}

function ArrowSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("fill-current", className)}
    >
      <path d="M16.1716 10.9999L10.8076 5.63589L12.2218 4.22168L20 11.9999L12.2218 19.778L10.8076 18.3638L16.1716 12.9999H4V10.9999H16.1716Z" />
    </svg>
  );
}
