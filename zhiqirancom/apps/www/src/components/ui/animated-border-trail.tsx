import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/utils";

type TrailSize = "sm" | "md" | "lg";

type AnimatedBorderTrailProps = HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  contentClassName?: string;
  duration?: string;
  trailColor?: string;
  trailSize?: TrailSize;
};

const sizes: Record<TrailSize, number> = {
  sm: 6,
  md: 10,
  lg: 16,
};

export function AnimatedBorderTrail({
  children,
  className,
  contentClassName,
  duration = "10s",
  trailColor = "color-mix(in srgb, var(--accent) 82%, white)",
  trailSize = "md",
  ...props
}: AnimatedBorderTrailProps) {
  return (
    <div
      {...props}
      className={cn(
        "relative overflow-hidden rounded-[28px] bg-[color:var(--surface-raised)] p-px shadow-[0_20px_80px_var(--shadow-color,rgba(12,28,58,0.12))]",
        className,
      )}
    >
      <style>
        {`
          @property --border-trail-angle {
            syntax: "<angle>";
            initial-value: 0deg;
            inherits: false;
          }

          @keyframes border-trail {
            0% {
              --border-trail-angle: 0deg;
            }
            100% {
              --border-trail-angle: 360deg;
            }
          }
        `}
      </style>
      <div
        className="absolute inset-0"
        style={{
          animation: `border-trail ${duration} linear infinite`,
          background: `conic-gradient(from var(--border-trail-angle) at 50% 50%, transparent ${100 - sizes[trailSize]}%, ${trailColor})`,
        }}
      />
      <div
        className={cn(
          "relative overflow-hidden rounded-[27px] bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] backdrop-blur-md",
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}
