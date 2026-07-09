import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SectionHeadingProps = {
  eyebrow: string;
  title: ReactNode;
  description: string;
  align?: "left" | "center";
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: SectionHeadingProps) {
  return (
    <div
      className={cn(
        "max-w-3xl space-y-4",
        align === "center" ? "mx-auto text-center" : "",
      )}
    >
      <span className="inline-flex items-center rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] px-4 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
        {eyebrow}
      </span>
      <h2 className="font-serif-display text-3xl leading-tight text-[color:var(--ink)] sm:text-4xl lg:text-[2.8rem]">
        {title}
      </h2>
      <p className="max-w-2xl text-sm leading-7 text-[color:var(--muted-ink)] sm:text-base">
        {description}
      </p>
    </div>
  );
}
