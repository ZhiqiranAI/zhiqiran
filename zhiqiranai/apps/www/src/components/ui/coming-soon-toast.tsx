"use client";

type ComingSoonToastProps = {
  visible: boolean;
  message?: string;
};

export function ComingSoonToast({
  visible,
  message = "即将上线",
}: ComingSoonToastProps) {
  if (!visible) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
      <div
        role="status"
        aria-live="polite"
        className="rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/96 px-5 py-3 text-sm font-semibold text-[color:var(--ink)] shadow-[0_18px_48px_rgba(11,22,49,0.18)] backdrop-blur-xl"
      >
        {message}
      </div>
    </div>
  );
}
