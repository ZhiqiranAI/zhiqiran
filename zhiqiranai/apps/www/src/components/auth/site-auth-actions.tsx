"use client";

import type { MouseEvent } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import {
  createLoginHref,
  createLogoutHref,
  fetchSiteAuthSession,
  getSiteTargets,
} from "@/lib/auth";
import { ComingSoonToast } from "@/components/ui/coming-soon-toast";
import type { SiteAuthSession } from "@/lib/auth";

interface SiteAuthActionsProps {
  variant?: "header" | "hero";
}

export function SiteAuthActions({ variant = "header" }: SiteAuthActionsProps) {
  const [session, setSession] = useState<SiteAuthSession | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const targets = useMemo(() => getSiteTargets(), []);

  useEffect(() => {
    let active = true;

    void fetchSiteAuthSession()
      .then((nextSession) => {
        if (active) {
          setSession(nextSession);
        }
      })
      .catch(() => {
        if (active) {
          setSession(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const loginHref = createLoginHref(targets.shuAppUrl);
  const logoutHref = createLogoutHref(targets.homeUrl);
  const wenHref = `${targets.wenAppUrl.replace(/\/+$/, "")}/app`;
  const shuHref = `${targets.shuAppUrl.replace(/\/+$/, "")}/app/sessions`;

  function handleComingSoonClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    setShowComingSoon(true);

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }

    toastTimerRef.current = window.setTimeout(() => {
      setShowComingSoon(false);
      toastTimerRef.current = null;
    }, 2000);
  }

  if (variant === "hero") {
    return (
      <div className="flex flex-col gap-4 sm:flex-row">
        <a
          href={session?.authenticated ? shuHref : loginHref}
          onClick={session?.authenticated ? undefined : handleComingSoonClick}
          className="inline-flex min-w-[10rem] items-center justify-center rounded-full bg-[color:var(--accent)] px-6 py-4 text-base font-semibold text-slate-950 transition hover:opacity-90"
        >
          {session?.authenticated ? "进入知其数" : loaded ? "统一登录后体验" : "立即体验"}
        </a>
        <a
          href={session?.authenticated ? wenHref : targets.wenAppUrl}
          className="inline-flex min-h-14 items-center justify-center rounded-full border border-[color:var(--border-strong)] px-6 py-4 text-base font-semibold text-[color:var(--ink)] transition hover:bg-[color:var(--surface-raised)]"
        >
          {session?.authenticated ? "进入知其文" : "查看语文产品"}
        </a>
        <ComingSoonToast visible={showComingSoon} />
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {session?.authenticated ? (
        <>
          <a
            href={shuHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/78 px-5 text-sm font-semibold text-[color:var(--ink)] transition hover:bg-[color:var(--surface-raised)]"
          >
            进入知其数
          </a>
          <a
            href={wenHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--accent)] px-5 text-sm font-semibold text-slate-950 transition hover:opacity-90"
          >
            进入知其文
          </a>
          <a
            href={logoutHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--border-strong)] px-5 text-sm font-semibold text-[color:var(--muted-ink)] transition hover:text-[color:var(--ink)]"
          >
            退出
          </a>
        </>
      ) : (
        <a
          href={loginHref}
          onClick={handleComingSoonClick}
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--accent)] px-5 text-sm font-semibold text-slate-950 transition hover:opacity-90"
        >
          {loaded ? "统一登录" : "立即体验"}
        </a>
      )}
      <ComingSoonToast visible={showComingSoon} />
    </div>
  );
}
