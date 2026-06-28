import { comparisonPoints } from "@/data/home-content";

import { SectionHeading } from "@/components/ui/section-heading";

export function ValueSection() {
  return (
    <section
      data-animate="section"
      className="px-5 py-12 sm:px-8 lg:px-10 lg:py-18"
    >
      <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[0.88fr_1.12fr]">
        <SectionHeading
          eyebrow="Brand Value"
          title={
            <>
              不只是给答案，
              <br />
              而是把答案讲明白
            </>
          }
          description="首页先建立认知，再解释能力。这里用结构化对比帮助用户迅速理解知其然为什么不是一个普通聊天问答工具。"
        />

        <div className="grid gap-4">
          <article
            data-animate="card"
            className="rounded-[30px] border border-[color:var(--border-soft)] bg-[linear-gradient(135deg,var(--surface-raised-strong),color-mix(in_srgb,var(--accent)_8%,var(--surface-raised-soft)))] p-7 shadow-[0_18px_45px_var(--shadow-color)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
              普通 AI VS 知其然
            </p>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {comparisonPoints.slice(0, 2).map((item) => (
                <div
                  key={item.title}
                  data-animate="card"
                  className="rounded-[24px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-5"
                >
                  <h3 className="font-serif-display text-2xl text-[color:var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </article>

          <article
            data-animate="card"
            className="rounded-[30px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] p-7 shadow-[0_18px_45px_var(--shadow-color)]"
          >
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
                  用户收益
                </p>
                <h3 className="mt-3 font-serif-display text-3xl text-[color:var(--ink)]">
                  理解更快，信任更强，内容更可复用
                </h3>
              </div>
              <span className="w-fit rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-alt)] px-4 py-2 text-xs font-semibold text-[color:var(--muted-ink)]">
                面向学生、家长、教师与机构
              </span>
            </div>
            <p className="mt-5 max-w-3xl text-sm leading-7 text-[color:var(--muted-ink)]">
              {comparisonPoints[2]?.detail}
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
