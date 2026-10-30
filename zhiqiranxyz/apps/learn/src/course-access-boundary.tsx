import { useEffect, useState, type ReactNode } from "react";
// Remount the editor after revalidation; stale in-flight reads belong to the
// unmounted editor and cannot repopulate a newly authenticated user's view.
export function CourseAccessBoundary({
  recheck,
  children,
  label = "正在重新确认内容管理权限…",
}: {
  recheck: () => Promise<unknown>;
  children: ReactNode;
  label?: string;
}) {
  const [checking, setChecking] = useState(false);
  useEffect(() => {
    let active = true;
    let generation = 0;
    const clear = () => {
      generation++;
      setChecking(true);
    };
    const validate = () => {
      clear();
      const current = generation;
      void recheck()
        .then(() => {
          if (active && current === generation) setChecking(false);
        })
        .catch(() => {
          /* retain closed view */
        });
    };
    const visible = () => {
      if (document.visibilityState === "visible") validate();
      else clear();
    };
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) validate();
    };
    const storage = (e: StorageEvent) => {
      if (e.key === "zhiqiranxyz.auth.frontchannel-logout") validate();
    };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("focus", validate);
    window.addEventListener("pagehide", clear);
    window.addEventListener("pageshow", restored);
    window.addEventListener("storage", storage);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("focus", validate);
      window.removeEventListener("pagehide", clear);
      window.removeEventListener("pageshow", restored);
      window.removeEventListener("storage", storage);
    };
  }, [recheck]);
  return checking ? <main role="status">{label}</main> : children;
}
