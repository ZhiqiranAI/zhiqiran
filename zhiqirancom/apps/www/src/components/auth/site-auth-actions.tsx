"use client";

import { useEffect, useMemo, useState } from "react";

import {
  createLoginHref,
  createLogoutHref,
  fetchSiteAuthSession,
  getSiteTargets,
} from "@/lib/auth";
import type { SiteAuthSession } from "@/lib/auth";

interface SiteAuthActionsProps {
  variant?: "header" | "hero";
}

export function SiteAuthActions({ variant = "header" }: SiteAuthActionsProps) {
  const [session, setSession] = useState<SiteAuthSession | null>(null);
  const [loaded, setLoaded] = useState(false);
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

  const productsHref = `${targets.homeUrl.replace(/\/+$/, "")}/products`;
  const loginHref = createLoginHref(productsHref);
  const logoutHref = createLogoutHref(targets.homeUrl);

  if (variant === "hero") {
    return (
      <div className="flex flex-col gap-4 sm:flex-row">
        <a
          href={session?.authenticated ? productsHref : loginHref}
          className="inline-flex min-w-[10rem] items-center justify-center rounded-full bg-[color:var(--accent)] px-6 py-4 text-base font-semibold text-slate-950 transition hover:opacity-90"
        >
          {session?.authenticated ? "查看产品矩阵" : loaded ? "统一登录后查看产品" : "立即体验"}
        </a>
        <a
          href={session?.authenticated ? logoutHref : productsHref}
          className="inline-flex min-h-14 items-center justify-center rounded-full border border-[color:var(--border-strong)] px-6 py-4 text-base font-semibold text-[color:var(--ink)] transition hover:bg-[color:var(--surface-raised)]"
        >
          {session?.authenticated ? "退出登录" : "查看产品矩阵"}
        </a>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {session?.authenticated ? (
        <>
          <a
            href={productsHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/78 px-5 text-sm font-semibold text-[color:var(--ink)] transition hover:bg-[color:var(--surface-raised)]"
          >
            产品矩阵
          </a>
          <a
            href={logoutHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--accent)] px-5 text-sm font-semibold text-slate-950 transition hover:opacity-90"
          >
            退出
          </a>
        </>
      ) : (
        <>
          <a
            href={productsHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--border-strong)] bg-[color:var(--surface)]/78 px-5 text-sm font-semibold text-[color:var(--ink)] transition hover:bg-[color:var(--surface-raised)]"
          >
            产品矩阵
          </a>
          <a
            href={loginHref}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[color:var(--accent)] px-5 text-sm font-semibold text-slate-950 transition hover:opacity-90"
          >
            {loaded ? "统一登录" : "立即体验"}
          </a>
        </>
      )}
    </div>
  );
}
