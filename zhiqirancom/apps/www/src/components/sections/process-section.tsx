"use client";

import { useRef } from "react";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { flowSteps } from "@/data/home-content";
import { SectionHeading } from "@/components/ui/section-heading";

gsap.registerPlugin(ScrollTrigger, useGSAP);

export function ProcessSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (
        !sectionRef.current ||
        !viewportRef.current ||
        !trackRef.current ||
        !progressRef.current ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        return;
      }

      const viewport = viewportRef.current;
      const track = trackRef.current;
      const progress = progressRef.current;

      const mm = gsap.matchMedia();

      gsap.set(track, { x: 0 });
      gsap.set(progress, { scaleX: 0, transformOrigin: "left center" });

      mm.add("(min-width: 1024px)", () => {
        const getTravelDistance = () =>
          Math.max(track.scrollWidth - viewport.clientWidth, 0);
        const getEndDistance = () => getTravelDistance() + window.innerHeight * 0.85;

        const tween = gsap.to(track, {
          x: () => -getTravelDistance(),
          ease: "none",
        });

        const progressTween = gsap.to(progress, {
          scaleX: 1,
          ease: "none",
          transformOrigin: "left center",
        });

        ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top top",
          end: () => `+=${getEndDistance()}`,
          scrub: 1,
          pin: viewport,
          anticipatePin: 1,
          animation: tween,
          invalidateOnRefresh: true,
        });

        ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top top",
          end: () => `+=${getEndDistance()}`,
          scrub: 1,
          animation: progressTween,
          invalidateOnRefresh: true,
        });
      });

      mm.add("(max-width: 1023px)", () => {
        gsap.set(track, { x: 0 });
        gsap.set(progress, { scaleX: 1, transformOrigin: "left center" });
      });

      requestAnimationFrame(() => ScrollTrigger.refresh());

      return () => {
        mm.revert();
      };
    },
    { scope: sectionRef },
  );

  return (
    <section className="py-12 lg:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
        <SectionHeading
          eyebrow="Teaching Flow"
          title="从提问到理解，形成完整的教学交付链路"
          description="知其然输出的不是一条答复，而是从问题理解到方法总结的完整讲解流程。页面用路径感和节奏感把这件事讲清楚。"
        />
      </div>

      <div ref={sectionRef} className="relative mt-6 min-h-[200vh] lg:mt-8 lg:min-h-[300vh]">
        <div
          ref={viewportRef}
          className="overflow-hidden lg:sticky lg:top-0 lg:flex lg:min-h-screen lg:items-center"
        >
          <div className="relative left-1/2 w-[108vw] -translate-x-1/2 overflow-hidden py-6 lg:w-[112vw] lg:py-0">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute left-[8%] top-[14%] h-56 w-56 rounded-full bg-[color:var(--accent)]/10 blur-3xl lg:h-72 lg:w-72" />
              <div
                className="absolute right-[10%] top-[22%] h-64 w-64 rounded-full blur-3xl lg:h-80 lg:w-80"
                style={{ backgroundColor: "color-mix(in srgb, var(--blob-second) 42%, transparent)" }}
              />
              <div
                className="absolute bottom-[18%] left-[32%] h-56 w-56 rounded-full blur-3xl lg:h-72 lg:w-72"
                style={{ backgroundColor: "color-mix(in srgb, var(--blob-third) 52%, transparent)" }}
              />
            </div>

            <div className="relative px-5 sm:px-8 lg:px-12 xl:px-20">
              <div className="mb-5 flex items-center justify-between gap-4 lg:mb-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[color:var(--muted-ink)] lg:text-xs">
                  Scroll horizontally by vertical scrolling
                </p>
                <div className="hidden h-px flex-1 bg-[linear-gradient(90deg,transparent,var(--border-soft),transparent)] lg:block" />
              </div>

              <div className="relative mb-8 h-16 lg:mb-12">
                <div className="absolute left-0 right-0 top-1/2 h-px -translate-y-1/2 bg-[color:var(--border-strong)]/40" />
                <div
                  ref={progressRef}
                  className="absolute left-0 top-1/2 h-[4px] w-full -translate-y-1/2 origin-left scale-x-0 rounded-full bg-[color:var(--accent)] shadow-[0_0_28px_color-mix(in_oklab,var(--accent)_50%,transparent)]"
                />
              </div>

              <div
                ref={trackRef}
                className="flex w-max gap-7 pr-[18vw] will-change-transform sm:gap-9 lg:gap-12 xl:gap-14"
              >
                {flowSteps.map((step, index) => (
                  <article
                    key={step.title}
                    className="relative w-[88vw] shrink-0 pt-8 sm:w-[38rem] lg:w-[46rem] lg:pt-10 xl:w-[50rem]"
                  >
                    <div className="absolute left-0 right-0 top-0 h-px bg-[color:var(--border-strong)]/35" />
                    <div className="absolute left-10 top-0 size-5 -translate-y-1/2 rounded-full border-[4px] border-[color:var(--background)] bg-[color:var(--accent)] shadow-[0_0_0_10px_color-mix(in_oklab,var(--accent)_14%,transparent)]" />

                    <div className="min-h-[26rem] rounded-[36px] border border-[color:var(--border-soft)]/55 bg-[color:var(--surface-raised-strong)]/88 p-7 shadow-[0_34px_90px_var(--shadow-color)] backdrop-blur-md sm:min-h-[31rem] sm:p-9 lg:min-h-[37rem] lg:rounded-[46px] lg:p-12">
                      <div className="mb-12 flex items-center gap-5 lg:mb-16">
                        <span className="inline-flex size-12 items-center justify-center rounded-full bg-[color:var(--accent)] text-sm font-bold text-slate-950 shadow-sm lg:size-16 lg:text-lg">
                          0{index + 1}
                        </span>
                        <div className="h-px flex-1 bg-[color:var(--border-soft)]/75" />
                      </div>

                      <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[color:var(--muted-ink)] lg:text-xs">
                        Step {index + 1}
                      </p>
                      <h3 className="mt-5 max-w-[12ch] font-serif-display text-3xl leading-tight text-[color:var(--ink)] sm:text-[3.4rem] lg:text-[4.2rem]">
                        {step.title}
                      </h3>
                      <p className="mt-7 max-w-[29rem] text-base leading-8 text-[color:var(--muted-ink)] lg:text-[1.35rem] lg:leading-10">
                        {step.detail}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
