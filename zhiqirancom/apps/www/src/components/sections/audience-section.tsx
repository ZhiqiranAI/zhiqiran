import { audiences } from "@/data/home-content";

import { SectionHeading } from "@/components/ui/section-heading";

export function AudienceSection() {
  return (
    <section
      id="audiences"
      data-animate="section"
      className="px-5 py-12 sm:px-8 lg:px-10 lg:py-18"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <SectionHeading
          eyebrow="Scenarios"
          title="服务学生、家长、教师与机构的真实教学场景"
          description="页面不是只讲抽象能力，而要帮助不同用户在自己的使用场景里快速对号入座。"
        />

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {audiences.map((audience) => {
            const Icon = audience.icon;

            return (
              <article
                key={audience.role}
                data-animate="card"
                className="group rounded-[30px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-6 transition-transform duration-300 hover:-translate-y-1"
              >
                <span className="flex size-12 items-center justify-center rounded-2xl bg-[color:var(--surface-alt)] text-[color:var(--accent-strong)]">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-6 font-serif-display text-3xl text-[color:var(--ink)]">
                  {audience.role}
                </h3>
                <p className="mt-4 text-base font-semibold text-[color:var(--ink)]">
                  {audience.payoff}
                </p>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {audience.summary}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
