import { cn } from "@/lib/utils";

type BlurryBlobProps = {
  className?: string;
};

export function BlurryBlobBackground({ className }: BlurryBlobProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none fixed inset-0 z-0 overflow-hidden",
        className,
      )}
    >
      <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--background),color-mix(in_srgb,var(--background)_70%,var(--surface-alt))_52%,var(--background)_100%)]" />
      <div
        className="blob-pop absolute -right-24 top-8 h-80 w-80 rounded-full opacity-45 blur-3xl"
        style={{ backgroundColor: "var(--blob-first)" }}
      />
      <div
        className="blob-pop absolute -left-32 top-24 h-[24rem] w-[24rem] rounded-full opacity-40 blur-3xl [animation-delay:-1.8s]"
        style={{ backgroundColor: "var(--blob-second)" }}
      />
      <div
        className="blob-pop absolute bottom-24 left-1/2 h-[22rem] w-[22rem] -translate-x-1/2 rounded-full opacity-25 blur-3xl [animation-delay:-3.2s]"
        style={{ backgroundColor: "var(--blob-third)" }}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.45),transparent_34%)]" />
    </div>
  );
}
