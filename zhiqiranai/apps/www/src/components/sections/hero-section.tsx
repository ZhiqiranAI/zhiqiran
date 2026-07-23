import { badgeItems, heroStats } from "@/data/home-content";
import { SiteAuthActions } from "@/components/auth/site-auth-actions";

export function HeroSection() {
  return (
    <section
      id="hero"
      data-animate="section"
      className="relative overflow-hidden px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-16"
    >
      <div className="hero-grid pointer-events-none absolute inset-0 opacity-70" />
      <div className="hero-glow absolute left-[8%] top-8 h-56 w-56 rounded-full blur-3xl" />
      <div className="hero-glow hero-glow-secondary absolute right-[8%] top-24 h-72 w-72 rounded-full blur-3xl" />

      <div className="relative mx-auto max-w-7xl">
        <div className="space-y-8" data-animate="stagger">
          <div className="flex flex-wrap gap-3">
            {badgeItems.map(({ icon: Icon, label }) => (
              <span
                key={label}
                data-stagger-item
                className="inline-flex items-center gap-2 rounded-full border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] px-4 py-2 text-xs font-semibold text-[color:var(--ink)] shadow-sm"
              >
                <Icon className="size-3.5 text-[color:var(--accent-strong)]" />
                {label}
              </span>
            ))}
          </div>

          <div className="space-y-6">
            <p
              data-stagger-item
              className="text-sm font-semibold uppercase tracking-[0.32em] text-[color:var(--accent-strong)]"
            >
              知其然 · 见其所以然
            </p>
            <h1
              data-stagger-item
              className="max-w-4xl font-serif-display text-5xl leading-[1.04] text-[color:var(--ink)] sm:text-6xl lg:text-[5.2rem]"
            >
              让每一次求解，不止得到答案，
              <span className="text-[color:var(--accent-strong)]"> 更能见到所以然</span>
            </h1>
            <p
              data-stagger-item
              className="max-w-2xl text-base leading-8 text-[color:var(--muted-ink)] sm:text-lg"
            >
              知其然面向初高中学习场景，把文本讲解、手写板书、交互图形与动画演示整合成完整教学体验，让学生不只会做题，更能讲清思路。
            </p>
          </div>

          <div data-stagger-item>
            <SiteAuthActions variant="hero" />
          </div>

          <div data-stagger-item className="grid gap-3 sm:grid-cols-3">
            {heroStats.map((item) => (
              <div
                key={item.label}
                className="rounded-[24px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised)] p-4 shadow-sm"
              >
                <p className="font-serif-display text-3xl text-[color:var(--ink)]">
                  {item.value}
                </p>
                <p className="mt-1 text-sm text-[color:var(--muted-ink)]">{item.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
