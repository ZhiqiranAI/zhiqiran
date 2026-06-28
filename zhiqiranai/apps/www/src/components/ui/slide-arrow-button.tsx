import type { AnchorHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type SlideArrowButtonProps = Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  "children" | "className"
> & {
  children: ReactNode;
  className?: string;
  primaryColor?: string;
  inverted?: boolean;
};

export function SlideArrowButton({
  children,
  className,
  primaryColor = "var(--fill-strong)",
  inverted = false,
  ...props
}: SlideArrowButtonProps) {
  return (
    <a
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-full border px-6 py-3 text-sm font-semibold",
        inverted
          ? "border-[color:var(--border-soft)] bg-[color:var(--surface-glass)]/70 text-[color:var(--ink)] backdrop-blur-sm"
          : "border-[color:var(--border-strong)] bg-[color:var(--surface-raised-strong)] text-[color:var(--ink)]",
        className,
      )}
      style={!inverted ? { borderColor: primaryColor } : undefined}
      {...props}
    >
      <span className="whitespace-nowrap">{children}</span>
    </a>
  );
}
