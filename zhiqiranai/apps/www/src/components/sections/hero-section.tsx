import { badgeItems, heroStats } from "@/data/home-content";
import { RippleButton } from "@/components/ui/ripple-button";
import { SlideArrowButton } from "@/components/ui/slide-arrow-button";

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
              让答案不止有结果，
              <span className="text-[color:var(--accent-strong)]"> 更有所以然</span>
            </h1>
            <p
              data-stagger-item
              className="max-w-2xl text-base leading-8 text-[color:var(--muted-ink)] sm:text-lg"
            >
              面向初高中的多模态 AI 教育助手，用文本讲解、手写公式、交互图形和动画视频，把答案变成真正适合教学的内容。
            </p>
          </div>

          <div data-stagger-item className="flex flex-col gap-4 sm:flex-row">
            <RippleButton
              href="#contact"
              size="lg"
              className="min-w-[10rem]"
            >
              立即体验
            </RippleButton>
            <SlideArrowButton
              href="#demos"
              className="min-h-14"
              primaryColor="var(--accent-strong)"
            >
              观看演示
            </SlideArrowButton>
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
