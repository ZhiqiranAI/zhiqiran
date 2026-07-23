"use client";

import type { MouseEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CirclePlay, Mail } from "lucide-react";

import { AnimatedBorderTrail } from "@/components/ui/animated-border-trail";
import { ComingSoonToast } from "@/components/ui/coming-soon-toast";

export function CtaSection() {
  const [showComingSoon, setShowComingSoon] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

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

  return (
    <section
      id="contact"
      data-animate="section"
      className="px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-18"
    >
      <div className="mx-auto max-w-7xl">
        <AnimatedBorderTrail
          data-animate="card"
          trailColor="color-mix(in srgb, var(--accent) 76%, white)"
          trailSize="lg"
          className="w-full"
          contentClassName="bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))]"
        >
          <div className="grid gap-10 px-6 py-8 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10 lg:py-10">
            <div className="space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
                Call To Action
              </p>
              <h2 className="max-w-2xl font-serif-display text-4xl leading-tight text-[color:var(--ink)] sm:text-5xl">
                从知道答案，
                <br />
                到真正理解答案
              </h2>
              <p className="max-w-2xl text-sm leading-8 text-[color:var(--muted-ink)] sm:text-base">
                和知其然一起，把每一次提问都变成一次真正有收获的学习。首页首版优先承接体验、演示与合作三条转化路径。
              </p>
            </div>

            <div className="grid gap-3 self-end">
              <a
                href="mailto:hello@zhiqiran.ai"
                onClick={handleComingSoonClick}
                className="inline-flex items-center justify-between rounded-[24px] bg-[color:var(--accent)] px-5 py-4 text-sm font-semibold text-slate-950 transition-transform duration-300 hover:-translate-y-0.5"
              >
                立即体验
                <ArrowRight className="size-4" />
              </a>
              <a
                href="#demos"
                onClick={handleComingSoonClick}
                className="inline-flex items-center justify-between rounded-[24px] border border-[color:var(--border-strong)] bg-[color:var(--surface-raised-strong)] px-5 py-4 text-sm font-semibold text-[color:var(--ink)] transition-colors duration-300 hover:bg-[color:var(--surface-raised)]"
              >
                观看演示
                <CirclePlay className="size-4" />
              </a>
              <a
                href="mailto:hello@zhiqiran.ai?subject=%E7%9F%A5%E5%85%B6%E7%84%B6%E5%AE%98%E7%BD%91%E5%90%88%E4%BD%9C%E5%92%A8%E8%AF%A2"
                onClick={handleComingSoonClick}
                className="inline-flex items-center justify-between rounded-[24px] border border-[color:var(--border-strong)] bg-[color:var(--surface-raised)] px-5 py-4 text-sm font-semibold text-[color:var(--ink)] transition-colors duration-300 hover:bg-[color:var(--surface-raised-strong)]"
              >
                联系合作
                <Mail className="size-4" />
              </a>
            </div>
          </div>
        </AnimatedBorderTrail>
      </div>
      <ComingSoonToast visible={showComingSoon} />
    </section>
  );
}
