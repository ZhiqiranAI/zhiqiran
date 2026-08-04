'use client';

import { useRef, useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const steps = [
  {
    title: '问题',
    en: 'Question',
    description: '把模糊的问题，转化为清晰的已知与未知。',
    detail: '学生输入一道数学题，AI 先理解题目在问什么、涉及哪些条件。',
    color: '#2563eb',
  },
  {
    title: '理解',
    en: 'Understand',
    description: '识别知识点，定位关键概念。',
    detail: 'AI 分析题目背后的函数、几何或方程思想，帮助学生建立关联。',
    color: '#1f7a8c',
  },
  {
    title: '推导',
    en: 'Derive',
    description: '从已知出发，逐步展开逻辑。',
    detail: '通过公式推导、图形变化和动画演示，展示每一步的因果。',
    color: '#0891b2',
  },
  {
    title: '验证',
    en: 'Verify',
    description: '检查结果，确认每一步都成立。',
    detail: 'AI 反向验证答案，并指出可能的错误来源与修正方法。',
    color: '#16a34a',
  },
  {
    title: '沉淀',
    en: 'Retain',
    description: '把讲解变成可复习的知识资产。',
    detail: '生成知识卡片、视频和笔记，让学生随时回顾与分享。',
    color: '#ca8a04',
  },
];

export default function TeachingProcess() {
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [active, setActive] = useState(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      const els = stepRefs.current.filter(Boolean) as HTMLDivElement[];

      // 初始：只有第一步可见
      els.forEach((el, i) => {
        gsap.set(el, { opacity: i === 0 ? 1 : 0, y: i === 0 ? 0 : 48 });
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 120px',
          end: 'bottom bottom',
          scrub: 0.5,
          onUpdate: (self) => {
            const idx = Math.min(steps.length - 1, Math.floor(self.progress * steps.length));
            setActive((prev) => (prev === idx ? prev : idx));
          },
        },
      });

      steps.forEach((_, i) => {
        const at = i;
        const el = els[i];
        if (i > 0) {
          tl.to(els[i - 1], { opacity: 0, y: -48, duration: 0.4, ease: 'power2.in' }, at);
          tl.fromTo(
            el,
            { opacity: 0, y: 48 },
            { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
            at + 0.2
          );
        }
        tl.to({}, { duration: 0.4 });
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section id="process" ref={sectionRef} className="relative min-h-[2200px] w-full bg-brand-bg grain">
      <div className="sticky top-[80px] h-[calc(100vh-80px)] w-full max-w-[1200px] mx-auto section-padding flex items-center">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-16 w-full items-center">
          {/* 左侧：标题 + 步骤导轨 */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-4 mb-6">
              <span className="label-mono text-brand-blue">02</span>
              <span className="h-px w-10 bg-ink/20" />
              <span className="label-mono text-text-muted">Learning Process · 教学过程</span>
            </div>
            <h2 className="text-3xl md:text-[40px] font-display font-semibold text-ink leading-[1.2] mb-10">
              一次讲解，
              <br />
              如何变成一次学习？
            </h2>

            <div className="hidden md:flex flex-col">
              {steps.map((step, i) => (
                <div
                  key={step.title}
                  className={`flex items-center gap-4 py-3 border-l-2 pl-5 transition-all duration-500 ${
                    active === i ? 'border-brand-blue' : 'border-ink/10'
                  }`}
                >
                  <span
                    className={`label-mono transition-colors duration-500 ${
                      active === i ? 'text-brand-blue' : 'text-text-muted/60'
                    }`}
                  >
                    0{i + 1}
                  </span>
                  <span
                    className={`font-display text-lg transition-all duration-500 ${
                      active === i ? 'text-ink font-semibold translate-x-1' : 'text-text-muted'
                    }`}
                  >
                    {step.title}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 右侧：步骤内容 */}
          <div className="relative md:col-span-7 h-[360px] md:h-[420px]">
            {steps.map((step, i) => (
              <div
                key={step.title}
                ref={(el) => {
                  stepRefs.current[i] = el;
                }}
                className="absolute inset-0 flex flex-col justify-center opacity-0"
              >
                <p className="font-accent italic text-xl mb-3" style={{ color: step.color }}>
                  {step.en}
                </p>
                <h3
                  className="font-display font-semibold text-ink leading-none mb-6 text-[64px] md:text-[96px]"
                >
                  {step.title}
                </h3>
                <p className="text-lg md:text-xl text-ink/80 font-body mb-4 max-w-md leading-relaxed">
                  {step.description}
                </p>
                <p className="text-sm md:text-[15px] text-text-muted font-body max-w-md leading-[1.9]">
                  {step.detail}
                </p>
                <div
                  className="mt-8 h-[3px] w-16 rounded-full"
                  style={{ backgroundColor: step.color }}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
