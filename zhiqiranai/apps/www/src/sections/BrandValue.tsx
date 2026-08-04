'use client';

import { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SectionHeader from '../components/SectionHeader';

gsap.registerPlugin(ScrollTrigger);

/* 手绘放大镜 */
function SketchLens() {
  return (
    <svg viewBox="0 0 96 96" className="w-full h-full">
      <circle cx="40" cy="40" r="24" fill="none" stroke="currentColor" strokeWidth="2" />
      <line x1="58" y1="58" x2="78" y2="78" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M30 40 a10 10 0 0 1 10 -10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
    </svg>
  );
}

/* 手绘路径节点 */
function SketchPath() {
  return (
    <svg viewBox="0 0 96 96" className="w-full h-full">
      <path d="M16 72 C 34 72, 34 24, 52 24 S 78 48, 82 30" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
      <circle cx="16" cy="72" r="5" fill="currentColor" />
      <circle cx="52" cy="24" r="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="82" cy="30" r="5" fill="currentColor" opacity="0.45" />
    </svg>
  );
}

/* 手绘对勾 */
function SketchCheck() {
  return (
    <svg viewBox="0 0 96 96" className="w-full h-full">
      <circle cx="48" cy="48" r="30" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.4" />
      <path d="M34 50 L44 60 L64 38" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const items = [
  {
    index: '01',
    title: '理解问题',
    en: 'Understand',
    content: '先知道问题是什么，再开始解决问题。知其然会先还原题目的语境与意图，而不是急着给出结论。',
    visual: SketchLens,
    color: '#2563eb',
  },
  {
    index: '02',
    title: '展开过程',
    en: 'Unfold',
    content: '展示每一步为什么成立。推导、画图、验算，像老师在黑板上一样，把思考的路径完整展开。',
    visual: SketchPath,
    color: '#1f7a8c',
  },
  {
    index: '03',
    title: '验证结果',
    en: 'Verify',
    content: '让答案可检查，让学习更可信。每一个结论都可以回溯到它的推导依据。',
    visual: SketchCheck,
    color: '#16a34a',
  },
];

export default function BrandValue() {
  const sectionRef = useRef<HTMLElement>(null);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      rowRefs.current.filter(Boolean).forEach((el) => {
        gsap.fromTo(
          el,
          { opacity: 0, y: 56 },
          {
            opacity: 1,
            y: 0,
            duration: 0.85,
            ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 82%', once: true },
          }
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section id="value" ref={sectionRef} className="grain relative w-full bg-paper py-28 md:py-36 overflow-hidden">
      {/* 背景描边字 */}
      <div className="absolute top-8 right-0 overflow-hidden pointer-events-none select-none">
        <p className="text-outline-dark whitespace-nowrap font-accent italic text-[100px] md:text-[140px] leading-none pr-6 opacity-50">
          Understand first
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          index="01"
          eyebrow="Brand Value · 品牌价值"
          title={
            <>
              不只是给答案，
              <br />
              而是把答案<span className="text-brand-blue">讲明白</span>
            </>
          }
        />

        <div className="border-t border-ink/10">
          {items.map((item, i) => (
            <div
              key={item.index}
              ref={(el) => {
                rowRefs.current[i] = el;
              }}
              className="group grid grid-cols-12 gap-6 md:gap-10 items-center py-10 md:py-14 hairline-b hover:bg-white/60 transition-colors duration-500 px-4 -mx-4"
            >
              {/* 编号 + 手绘图 */}
              <div className="col-span-12 md:col-span-3 flex items-center gap-6">
                <span className="font-display text-5xl md:text-6xl font-semibold text-ink/12 group-hover:text-ink/25 transition-colors duration-500">
                  {item.index}
                </span>
                <div
                  className="w-16 h-16 md:w-20 md:h-20 transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-3"
                  style={{ color: item.color }}
                >
                  <item.visual />
                </div>
              </div>

              {/* 标题 */}
              <div className="col-span-12 md:col-span-4">
                <h3 className="font-display text-3xl md:text-4xl font-semibold text-ink mb-1.5">
                  {item.title}
                </h3>
                <p className="font-accent italic text-lg text-text-muted">{item.en}</p>
              </div>

              {/* 描述 */}
              <p className="col-span-12 md:col-span-5 text-[15px] md:text-base text-text-body font-body leading-[1.9]">
                {item.content}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
