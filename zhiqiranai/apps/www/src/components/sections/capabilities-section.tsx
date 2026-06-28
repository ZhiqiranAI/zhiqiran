import { AnimatedBorderTrail } from "@/components/ui/animated-border-trail";
import { SectionHeading } from "@/components/ui/section-heading";
import { capabilities } from "@/data/home-content";

export function CapabilitiesSection() {
  return (
    <section
      id="capabilities"
      data-animate="section"
      className="px-5 py-12 sm:px-8 lg:px-10 lg:py-18"
    >
      <div className="mx-auto max-w-7xl space-y-8">
        <SectionHeading
          eyebrow="Capabilities"
          title="用多模态表达，把知识变成可理解的内容"
          description="能力展示不只列功能名，而是让用户感知到每一种表达方式如何服务于“看见过程”这一核心主张。"
        />

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {capabilities.map((capability, index) => {
            const Icon = capability.icon;

            return (
              <AnimatedBorderTrail
                key={capability.title}
                data-animate="card"
                trailColor={
                  index % 2 === 0
                    ? "color-mix(in srgb, var(--accent) 82%, white)"
                    : "color-mix(in srgb, var(--blob-second) 78%, white)"
                }
                trailSize="sm"
                duration={`${8 + index}s`}
                className="h-full"
                contentClassName="h-full bg-[linear-gradient(180deg,var(--surface-raised-strong),var(--surface-raised-soft))]"
              >
                <article className="flex h-full flex-col gap-6 p-6">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-[color:var(--accent-strong)]">
                        {capability.eyebrow}
                      </p>
                      <h3 className="mt-3 font-serif-display text-2xl text-[color:var(--ink)]">
                        {capability.title}
                      </h3>
                    </div>
                    <span className="flex size-12 items-center justify-center rounded-2xl bg-[color:var(--fill-strong)] text-[color:var(--accent)]">
                      <Icon className="size-5" />
                    </span>
                  </div>
                  <p className="text-sm leading-7 text-[color:var(--muted-ink)]">
                    {capability.description}
                  </p>
                  <div className="mt-auto rounded-[22px] border border-[color:var(--border-soft)] bg-[color:var(--surface-raised-strong)] p-4">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[color:var(--muted-ink)]">
                      <span className="size-2 rounded-full bg-[color:var(--accent)]" />
                      过程展开感
                    </div>
                    <div className="mt-4 grid grid-cols-4 gap-2">
                      {Array.from({ length: 4 }).map((_, itemIndex) => (
                        <span
                          key={`${capability.title}-${itemIndex}`}
                          className="block h-14 rounded-2xl bg-[linear-gradient(180deg,rgba(97,126,168,0.34),rgba(90,162,255,0.18))]"
                          style={{
                            opacity: 0.5 + itemIndex * 0.12,
                            transform: `translateY(${itemIndex * 2}px)`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </article>
              </AnimatedBorderTrail>
            );
          })}
        </div>
      </div>
    </section>
  );
}
