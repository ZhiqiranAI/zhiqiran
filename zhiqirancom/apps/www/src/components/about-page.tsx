import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { AnimatedBorderTrail } from "@/components/ui/animated-border-trail";
import { SectionHeading } from "@/components/ui/section-heading";
import { aboutPrinciples, aboutTimeline } from "@/lib/site-content";

export function AboutPage() {
  return (
    <ScrollReveal>
      <main className="px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-16">
        <section data-animate="section" className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="About"
            title="重新定义 AI 时代的教学表达"
            description="知其然的价值不在于更快给出结论，而在于把知识讲得更清楚，把过程呈现得更直观，把内容沉淀得更可验证、可导出、可分享、可复用。"
          />
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 lg:grid-cols-2">
          {aboutPrinciples.map((item, index) => (
            <AnimatedBorderTrail
              key={item.title}
              data-animate="card"
              trailColor={
                index % 2 === 0
                  ? "color-mix(in srgb, var(--accent) 82%, white)"
                  : "color-mix(in srgb, var(--blob-second) 78%, white)"
              }
              className="h-full"
            >
              <article className="h-full p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
                  Principle
                </p>
                <h2 className="mt-4 font-serif-display text-3xl text-[color:var(--ink)]">
                  {item.title}
                </h2>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {item.detail}
                </p>
              </article>
            </AnimatedBorderTrail>
          ))}
        </section>

        <section className="mx-auto mt-8 max-w-7xl">
          <article
            data-animate="card"
            className="rounded-[36px] border border-[color:var(--border-soft)] bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] p-7 shadow-[0_24px_80px_var(--shadow-color)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
              Timeline
            </p>
            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              {aboutTimeline.map((item) => (
                <article
                  key={item.phase}
                  className="rounded-[28px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-5"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--accent-strong)]">
                    {item.phase}
                  </p>
                  <h3 className="mt-3 font-serif-display text-2xl text-[color:var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                    {item.detail}
                  </p>
                </article>
              ))}
            </div>
          </article>
        </section>
      </main>
    </ScrollReveal>
  );
}
