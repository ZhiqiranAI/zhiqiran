import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { AnimatedBorderTrail } from "@/components/ui/animated-border-trail";
import { SectionHeading } from "@/components/ui/section-heading";
import { subjectProfiles, subjects } from "@/lib/site-content";

export function ProductsPage() {
  return (
    <ScrollReveal>
      <main className="px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-16">
        <section data-animate="section" className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Product Matrix"
            title="知其然学科产品矩阵"
            description="主站延续首页的杂志化视觉与卡片系统，用统一语言介绍母品牌与三个学科子产品的能力定位。"
          />
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 xl:grid-cols-[1fr_1.5fr]">
          <article
            data-animate="card"
            className="rounded-[34px] border border-[color:var(--border-soft)] bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] p-7 shadow-[0_24px_80px_var(--shadow-color)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
              母品牌
            </p>
            <h1 className="mt-5 font-serif-display text-4xl text-[color:var(--ink)]">
              知其然
            </h1>
            <p className="mt-5 text-sm leading-8 text-[color:var(--muted-ink)]">
              知其然以教学表达为核心，把文本讲解、公式、图形、动画、验证和复用沉淀成统一底座，再向不同学科场景扩展出更细分的表达方式。
            </p>
          </article>

          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {subjects.map((subject) => {
              const Icon = subject.icon;
              return (
                <article
                  key={subject.name}
                  data-animate="card"
                  className="rounded-[30px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-6 shadow-[0_18px_44px_var(--shadow-color)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-[color:var(--fill-strong)] text-[color:var(--accent)]">
                      <Icon className="size-5" />
                    </span>
                    <span className="rounded-full bg-[color:var(--surface-alt)] px-3 py-1 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-[color:var(--accent-strong)]">
                      {subject.state}
                    </span>
                  </div>
                  <h2 className="mt-6 font-serif-display text-3xl text-[color:var(--ink)]">
                    {subject.name}
                  </h2>
                  <p className="mt-2 text-xs uppercase tracking-[0.26em] text-[color:var(--muted-ink)]">
                    {subject.english}
                  </p>
                  <p className="mt-5 text-sm leading-7 text-[color:var(--muted-ink)]">
                    {subject.tagline}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 lg:grid-cols-2">
          {subjectProfiles.map((profile, index) => (
            <AnimatedBorderTrail
              key={profile.name}
              data-animate="card"
              trailColor={
                index % 2 === 0
                  ? "color-mix(in srgb, var(--accent) 82%, white)"
                  : "color-mix(in srgb, var(--blob-second) 78%, white)"
              }
              className="h-full"
              contentClassName="h-full bg-[linear-gradient(180deg,var(--surface-raised-strong),var(--surface-raised-soft))]"
            >
              <article className="h-full p-6">
                <h3 className="font-serif-display text-3xl text-[color:var(--ink)]">
                  {profile.name}
                </h3>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {profile.summary}
                </p>
                <div className="mt-5 flex flex-wrap gap-2">
                  {profile.details.map((detail) => (
                    <span
                      key={detail}
                      className="rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] px-3 py-1.5 text-xs text-[color:var(--muted-ink)]"
                    >
                      {detail}
                    </span>
                  ))}
                </div>
              </article>
            </AnimatedBorderTrail>
          ))}
        </section>
      </main>
    </ScrollReveal>
  );
}
