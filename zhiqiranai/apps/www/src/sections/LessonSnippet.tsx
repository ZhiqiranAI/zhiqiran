'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import SectionHeader from '../components/SectionHeader';

const derivationSteps = [
  { label: 'Step 1', formula: '2(x + 3) = 14', note: '原式' },
  { label: 'Step 2', formula: '2x + 6 = 14', note: '展开括号' },
  { label: 'Step 3', formula: '2x = 8', note: '两边同时减去 6' },
  { label: 'Step 4', formula: 'x = 4', note: '两边同时除以 2' },
];

export default function LessonSnippet() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section ref={ref} className="relative w-full bg-brand-bg grain py-28 md:py-36 overflow-hidden">
      {/* 背景描边字 */}
      <div className="absolute top-12 left-0 overflow-hidden pointer-events-none select-none">
        <p className="text-outline-dark whitespace-nowrap font-accent italic text-[110px] md:text-[150px] leading-none pl-6 opacity-60">
          Step by step
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16 items-center">
        {/* 左：文案 */}
        <div className="lg:col-span-5">
          <SectionHeader
            index="02.5"
            eyebrow="Live Snippet · 真实讲解片段"
            title={
              <>
                它真的在
                <br />
                <span className="text-brand-blue">一步一步教你</span>
              </>
            }
            description="这不是效果图。右侧的每一个字符，都对应知其然真实输出中的一次推导、一次验算、一次批注。"
            className="mb-8"
          />
          <div className="flex items-center gap-4">
            <span className="h-px w-12 bg-brand-blue" />
            <p className="font-accent italic text-text-muted">
              Watch the thinking, not just the answer.
            </p>
          </div>
        </div>

        {/* 右：讲解面板 */}
        <motion.div
          initial={{ opacity: 0, y: 48 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.25, 0.1, 0.25, 1] }}
          className="lg:col-span-7"
        >
          <div className="bg-ink grain border border-ink shadow-[0_40px_90px_rgba(16,28,48,0.3)]">
            {/* 面板头部 */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <span
                  className="w-2 h-2 rounded-full bg-brand-blue"
                  style={{ animation: 'pulse-dot 2s ease-in-out infinite' }}
                />
                <span className="label-mono text-white/50">正在讲解</span>
              </div>
              <span className="label-mono text-[#7fb3d5]">七年级 · 一元一次方程</span>
            </div>

            <div className="p-6 md:p-8">
              {/* 问题 */}
              <div className="border-l-2 border-brand-blue pl-4 mb-8">
                <p className="label-mono text-white/35 mb-2">Question</p>
                <p className="font-display text-lg md:text-xl text-white">
                  解方程：2(x + 3) = 14
                </p>
              </div>

              {/* 推导步骤：逐行打字机式出现 */}
              <div className="flex flex-col gap-0">
                {derivationSteps.map((step, i) => (
                  <motion.div
                    key={step.label}
                    initial={{ opacity: 0, x: -24 }}
                    animate={isInView ? { opacity: 1, x: 0 } : {}}
                    transition={{ duration: 0.6, delay: 0.5 + i * 0.45, ease: [0.25, 0.1, 0.25, 1] }}
                    className="group flex items-baseline gap-5 py-4 border-b border-white/8 last:border-0"
                  >
                    <span className="label-mono text-[#7fb3d5] w-14 shrink-0">{step.label}</span>
                    <span className="font-accent text-2xl md:text-[28px] text-white tracking-wide w-40 md:w-48">
                      {step.formula}
                    </span>
                    <span className="text-sm font-body text-white/45 ml-auto text-right">
                      {step.note}
                    </span>
                  </motion.div>
                ))}
              </div>

              {/* 批注 */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.6, delay: 2.5 }}
                className="mt-7 bg-white/[0.05] border border-white/10 p-4 flex items-start gap-3"
              >
                <span className="label-mono text-[#7fb3d5] mt-0.5 shrink-0">批注</span>
                <p className="text-[13px] md:text-sm font-body text-white/65 leading-relaxed">
                  关键动作是「去括号」——这是本题唯一的运算难点。
                  验算：把 x = 4 代回原式，左边 = 2×(4+3) = 14 = 右边，成立。
                </p>
              </motion.div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
