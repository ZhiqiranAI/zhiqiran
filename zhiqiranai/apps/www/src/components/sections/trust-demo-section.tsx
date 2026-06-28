import { demoCases, trustPoints } from "@/data/home-content";

import { SectionHeading } from "@/components/ui/section-heading";

export function TrustDemoSection() {
  return (
    <section
      id="demos"
      data-animate="section"
      className="px-5 py-12 sm:px-8 lg:px-10 lg:py-18"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <div className="grid gap-8 xl:grid-cols-[0.92fr_1.08fr]">
          <SectionHeading
            eyebrow="Trust & Proof"
            title="为什么知其然不同"
            description="首版没有真实用户数据时，先通过机制和案例建立信任。让用户看到的不是空泛口号，而是“它具体怎么讲、怎么验证、怎么沉淀”。"
          />

          <div className="grid gap-4">
            {trustPoints.map((point) => (
              <article
                key={point.title}
                data-animate="card"
                className="rounded-[30px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] p-6"
              >
                <h3 className="font-serif-display text-2xl text-[color:var(--ink)]">
                  {point.title}
                </h3>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {point.detail}
                </p>
              </article>
            ))}
          </div>
        </div>

        <div className="rounded-[36px] border border-[color:var(--border-soft)] bg-[color:var(--surface)]/90 p-6 shadow-[0_20px_60px_var(--shadow-color)] sm:p-8">
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
                Demo Cases
              </p>
              <h3 className="mt-3 font-serif-display text-3xl text-[color:var(--ink)]">
                看见知其然如何把答案讲明白
              </h3>
            </div>
            <p className="max-w-xl text-sm leading-7 text-[color:var(--muted-ink)]">
              案例优先展示“过程”而不是“结论”，让首页的承诺真正被眼见为实地验证。
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {demoCases.map((demo) => (
              <article
                key={demo.subject}
                data-animate="card"
                className="rounded-[30px] border border-[color:var(--border-soft)] bg-[linear-gradient(180deg,var(--surface-raised-strong),var(--surface-raised-soft))] p-6"
              >
                <div className="flex items-center justify-between gap-4">
                  <span className="rounded-full bg-[color:var(--surface-alt)] px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.22em] text-[color:var(--accent-strong)]">
                    {demo.subject}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--muted-ink)]">
                    题目原文 → 知其然输出
                  </span>
                </div>
                <p className="mt-5 rounded-[22px] bg-[color:var(--surface)] px-4 py-4 text-sm leading-7 text-[color:var(--ink)]">
                  {demo.prompt}
                </p>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {demo.outcome}
                </p>
                <div className="mt-6 rounded-[22px] border border-dashed border-[color:var(--border-strong)] px-4 py-3 text-sm font-semibold text-[color:var(--accent-strong)]">
                  {demo.highlight}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
