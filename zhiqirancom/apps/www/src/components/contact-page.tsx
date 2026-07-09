import { ArrowRight, CirclePlay, Mail } from "lucide-react";

import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { AnimatedBorderTrail } from "@/components/ui/animated-border-trail";
import { SectionHeading } from "@/components/ui/section-heading";
import { contactMethods, faqItems } from "@/lib/site-content";

export function ContactPage() {
  return (
    <ScrollReveal>
      <main className="px-5 pb-16 pt-12 sm:px-8 lg:px-10 lg:pb-24 lg:pt-16">
        <section data-animate="section" className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Contact"
            title="体验、演示与合作，从这里开始"
            description="联系页承接官网主站的最终转化动作，在保持首页视觉语言一致的前提下，提供更明确的体验与合作方式。"
          />
        </section>

        <section className="mx-auto mt-8 grid max-w-7xl gap-5 lg:grid-cols-3">
          {contactMethods.map((item, index) => (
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
                  {item.title}
                </p>
                <p className="mt-4 text-sm leading-7 text-[color:var(--muted-ink)]">
                  {item.detail}
                </p>
                <a
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-[color:var(--surface-alt)] px-4 py-2 text-sm font-semibold text-[color:var(--accent-strong)]"
                  href={item.href}
                >
                  <Mail className="size-4" />
                  {item.value}
                </a>
              </article>
            </AnimatedBorderTrail>
          ))}
        </section>

        <section className="mx-auto mt-8 max-w-7xl rounded-[36px] border border-[color:var(--border-soft)] bg-[color:var(--surface)]/90 p-6 shadow-[0_20px_60px_var(--shadow-color)] sm:p-8">
          <div className="grid gap-8 xl:grid-cols-[0.92fr_1.08fr]">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
                FAQ
              </p>
              <h2 className="mt-3 font-serif-display text-3xl text-[color:var(--ink)]">
                常见问题
              </h2>
            </div>
            <div className="grid gap-4">
              {faqItems.map((item) => (
                <article
                  key={item.question}
                  data-animate="card"
                  className="rounded-[28px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-5"
                >
                  <h3 className="text-base font-semibold text-[color:var(--ink)]">
                    {item.question}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted-ink)]">
                    {item.answer}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto mt-8 max-w-7xl">
          <AnimatedBorderTrail
            data-animate="card"
            trailColor="color-mix(in srgb, var(--accent) 76%, white)"
            trailSize="lg"
            className="w-full"
            contentClassName="bg-[linear-gradient(180deg,var(--panel-top),var(--panel-bottom))]"
          >
            <div className="grid gap-10 px-6 py-8 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:px-10 lg:py-10">
              <div className="space-y-5">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--accent-strong)]">
                  Call To Action
                </p>
                <h2 className="max-w-2xl font-serif-display text-4xl leading-tight text-[color:var(--ink)] sm:text-5xl">
                  从知道答案，
                  <br />
                  到真正理解答案
                </h2>
                <p className="max-w-2xl text-sm leading-8 text-[color:var(--muted-ink)] sm:text-base">
                  保持与首页完全一致的视觉收口方式，把体验、演示与合作三条路径收束到最明确的行动入口。
                </p>
              </div>

              <div className="grid gap-3 self-end">
                <a
                  href="mailto:hello@zhiqiran.ai"
                  className="inline-flex items-center justify-between rounded-[24px] bg-[color:var(--accent)] px-5 py-4 text-sm font-semibold text-slate-950 transition-transform duration-300 hover:-translate-y-0.5"
                >
                  立即体验
                  <ArrowRight className="size-4" />
                </a>
                <a
                  href="/#demos"
                  className="inline-flex items-center justify-between rounded-[24px] border border-[color:var(--border-strong)] bg-[color:var(--surface-raised-strong)] px-5 py-4 text-sm font-semibold text-[color:var(--ink)] transition-colors duration-300 hover:bg-[color:var(--surface-raised)]"
                >
                  观看演示
                  <CirclePlay className="size-4" />
                </a>
                <a
                  href="mailto:bd@zhiqiran.ai?subject=%E7%9F%A5%E5%85%B6%E7%84%B6%E5%AE%98%E7%BD%91%E5%90%88%E4%BD%9C%E5%92%A8%E8%AF%A2"
                  className="inline-flex items-center justify-between rounded-[24px] border border-[color:var(--border-strong)] bg-[color:var(--surface-raised)] px-5 py-4 text-sm font-semibold text-[color:var(--ink)] transition-colors duration-300 hover:bg-[color:var(--surface-raised-strong)]"
                >
                  联系合作
                  <Mail className="size-4" />
                </a>
              </div>
            </div>
          </AnimatedBorderTrail>
        </section>
      </main>
    </ScrollReveal>
  );
}
