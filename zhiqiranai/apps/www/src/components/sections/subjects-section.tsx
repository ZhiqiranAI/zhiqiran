import { subjects } from "@/data/home-content";

import { SectionHeading } from "@/components/ui/section-heading";

export function SubjectsSection() {
  const productLinks: Record<string, string> = {
    知其文: "https://wen.zhiqiran.ai",
    知其数: "https://shu.zhiqiran.ai/app/sessions",
  };

  return (
    <section
      id="subjects"
      data-animate="section"
      className="px-5 py-12 sm:px-8 lg:px-10 lg:py-18"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <SectionHeading
          eyebrow="Subject Matrix"
          title="面向多学科，形成统一的教学表达平台"
          description="先用母品牌能力建立统一认知，再让学科子产品卡片承接不同场景下的表达方式与扩展性。"
        />

        <div className="grid gap-5 xl:grid-cols-[1.1fr_1.9fr]">
          <article
            data-animate="card"
            className="rounded-[34px] border border-[color:var(--border-soft)] bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))] p-7 shadow-[0_24px_80px_var(--shadow-color)]"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
              母品牌能力
            </p>
            <h3 className="mt-5 font-serif-display text-4xl text-[color:var(--ink)]">
              知其然
            </h3>
            <p className="mt-5 text-sm leading-8 text-[color:var(--muted-ink)]">
              把文本讲解、手写公式、交互图形、动画演示、验证与复用能力沉淀成统一底座，再按学科拆成更适合教学场景的表达方式。
            </p>
            <div className="mt-8 grid gap-3">
              {["教学表达", "看见过程", "可验证", "可复用"].map((item) => (
                <span
                  key={item}
                  className="inline-flex w-fit rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-[color:var(--muted-ink)]"
                >
                  {item}
                </span>
              ))}
            </div>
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
                  <h3 className="mt-6 font-serif-display text-3xl text-[color:var(--ink)]">
                    {subject.name}
                  </h3>
                  <p className="mt-2 text-xs uppercase tracking-[0.26em] text-[color:var(--muted-ink)]">
                    {subject.english}
                  </p>
                  <p className="mt-5 text-sm leading-7 text-[color:var(--muted-ink)]">
                    {subject.tagline}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {subject.keywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] px-3 py-1.5 text-xs text-[color:var(--muted-ink)]"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                  <a
                    href={productLinks[subject.name] ?? "/products"}
                    className="mt-6 inline-flex items-center text-sm font-semibold text-[color:var(--accent-strong)] transition hover:text-[color:var(--ink)]"
                  >
                    {subject.name === "知其数"
                      ? "进入知其数"
                      : subject.name === "知其文"
                        ? "查看知其文"
                        : "了解更多"}
                  </a>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
