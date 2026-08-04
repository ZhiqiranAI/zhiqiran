'use client';

import { useRef, useEffect } from 'react';
import { motion, useInView } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SectionHeader from '../components/SectionHeader';

gsap.registerPlugin(ScrollTrigger);

const rightSteps = ['理解问题', '拆解过程', '图形表达', '验证结果', '沉淀复用'];

export default function Comparison() {
  const sectionRef = useRef<HTMLElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const isInView = useInView(sectionRef, { once: true, margin: '-100px' });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const section = sectionRef.current;
    if (!section) return;

    const ctx = gsap.context(() => {
      // 右侧步骤与连接线随滚动逐段点亮
      stepRefs.current.filter(Boolean).forEach((el, i) => {
        gsap.fromTo(
          el,
          { opacity: 0.2, x: 12 },
          {
            opacity: 1,
            x: 0,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: `top+=${i * 90} 62%`,
              end: `top+=${i * 90 + 160} 62%`,
              scrub: 1,
            },
          }
        );
      });
      lineRefs.current.filter(Boolean).forEach((el, i) => {
        gsap.fromTo(
          el,
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: `top+=${i * 90 + 40} 62%`,
              end: `top+=${i * 90 + 130} 62%`,
              scrub: 1,
            },
          }
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section id="comparison" ref={sectionRef} className="relative w-full bg-brand-bg grain py-28 md:py-36">
      <div className="max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          index="05"
          eyebrow="Difference · 与传统 AI 的区别"
          title={
            <>
              为什么知其然<span className="text-brand-blue">不同</span>？
            </>
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-2 border-t border-l border-ink/10">
          {/* 传统 AI */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8 }}
            className="border-r border-b border-ink/10 p-8 md:p-12 bg-[#f1f3f6]"
          >
            <div className="flex items-baseline justify-between mb-10">
              <h3 className="font-display text-2xl md:text-3xl font-semibold text-ink/45">
                传统 AI
              </h3>
              <span className="font-accent italic text-text-muted">answer-only</span>
            </div>

            <div className="flex flex-col items-center gap-5 py-4">
              <div className="w-full max-w-[240px] border border-ink/15 bg-white px-6 py-4 text-center text-[15px] font-body text-ink/55">
                输入问题
              </div>
              <svg width="16" height="42" viewBox="0 0 16 42" className="text-ink/30">
                <line x1="8" y1="0" x2="8" y2="32" stroke="currentColor" strokeWidth="1.4" strokeDasharray="3 4" />
                <path d="M3 28 L8 36 L13 28" fill="none" stroke="currentColor" strokeWidth="1.4" />
              </svg>
              <div className="w-full max-w-[240px] border border-ink/15 bg-white px-6 py-4 text-center text-[15px] font-body text-ink/55">
                得到答案
              </div>
            </div>

            <p className="mt-10 text-center text-sm font-body text-ink/40">
              只给结果，不给过程 ——
              <span className="line-through decoration-ink/30">学生依然不会</span>
            </p>
          </motion.div>

          {/* 知其然 */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.8, delay: 0.15 }}
            className="relative border-r border-b border-ink/10 p-8 md:p-12 bg-brand-primary overflow-hidden"
          >
            <div className="flex items-baseline justify-between mb-10">
              <h3 className="font-display text-2xl md:text-3xl font-semibold text-white">
                知其然
              </h3>
              <span className="font-accent italic text-white/50">understanding-first</span>
            </div>

            <div className="flex flex-col py-2">
              {rightSteps.map((step, i) => (
                <div key={step} className="flex flex-col">
                  <div
                    ref={(el) => {
                      stepRefs.current[i] = el;
                    }}
                    className="flex items-center gap-4 py-2.5"
                  >
                    <span className="label-mono text-[#7fb3d5]">0{i + 1}</span>
                    <span className="h-px flex-1 bg-white/15" />
                    <span className="font-display text-lg md:text-xl text-white font-medium tracking-wide">
                      {step}
                    </span>
                  </div>
                  {i < rightSteps.length - 1 && (
                    <span
                      ref={(el) => {
                        lineRefs.current[i] = el;
                      }}
                      className="ml-[5px] h-4 w-px bg-[#7fb3d5] origin-top"
                      style={{ transform: 'scaleY(0)' }}
                    />
                  )}
                </div>
              ))}
            </div>

            <p className="mt-10 text-sm font-body text-white/55 text-center">
              问题 → 理解 → 推导 → 表达 → 验证 → 复用
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
