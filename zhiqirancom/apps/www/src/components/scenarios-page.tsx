import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { SectionHeading } from "@/components/ui/section-heading";
import { audiences, scenarioJourney } from "@/lib/site-content";

export function ScenariosPage() {
  return (
    <ScrollReveal>
      <main className="px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-16">
        <section data-animate="section" className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Scenarios"
            title="服务真实教学场景，而不只是回答问题"
            description="这一页聚焦不同角色的实际收益，让官网主站不仅有品牌表达，也有更具体的使用代入与转化路径。"
          />
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 md:grid-cols-2 xl:grid-cols-4">
          {audiences.map((audience) => {
            const Icon = audience.icon;
            return (
              <article
                key={audience.role}
                data-animate="card"
                className="rounded-[30px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-6 transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-[color:var(--surface-alt)] text-[color:var(--accent-strong)]">
                  <Icon className="size-5" />
                </span>
                <h2 className="mt-6 font-serif-display text-3xl text-[color:var(--ink)]">
                  {audience.role}
                </h2>
                <p className="mt-4 text-base font-semibold text-[color:var(--ink)]">
                  {audience.payoff}
                </p>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {audience.summary}
                </p>
              </article>
            );
          })}
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 lg:grid-cols-[0.9fr_1.1fr]">
          <article
            data-animate="card"
            className="rounded-[34px] border border-[color:var(--border-soft)] bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] p-7 shadow-[0_24px_80px_var(--shadow-color)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
              典型链路
            </p>
            <h2 className="mt-5 font-serif-display text-4xl text-[color:var(--ink)]">
              从提问到复用
            </h2>
            <p className="mt-5 text-sm leading-8 text-[color:var(--muted-ink)]">
              官网主站要讲清楚的不只是品牌感，更是产品如何在真实学习和教学链路中发挥作用。
            </p>
          </article>

          <div className="grid gap-4">
            {scenarioJourney.map((step, index) => (
              <article
                key={step}
                data-animate="card"
                className="rounded-[28px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] p-5 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <span className="inline-flex size-10 items-center justify-center rounded-full bg-[color:var(--accent)] text-sm font-bold text-slate-950">
                    0{index + 1}
                  </span>
                  <p className="text-sm font-semibold text-[color:var(--ink)]">{step}</p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
    </ScrollReveal>
  );
}
