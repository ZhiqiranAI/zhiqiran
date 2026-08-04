'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import SectionHeader from '../components/SectionHeader';

const steps = [
  { index: '01', label: '生成', en: 'Create', description: '讲解结束，自动生成结构化知识卡片', color: '#2563eb' },
  { index: '02', label: '保存', en: 'Save', description: '按学科与知识点归档，随时调取', color: '#1f7a8c' },
  { index: '03', label: '分享', en: 'Share', description: '一键分享给同学或老师', color: '#0891b2' },
  { index: '04', label: '复习', en: 'Review', description: '考前快速回顾，温故而知新', color: '#16a34a' },
];

export default function KnowledgeAssets() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section id="assets" ref={ref} className="relative w-full bg-paper grain py-28 md:py-36 overflow-hidden">
      <div className="max-w-[1200px] mx-auto section-padding grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-10 items-center">
        {/* 左：文案 */}
        <div className="lg:col-span-5">
          <SectionHeader
            index="06"
            eyebrow="Assets · 内容资产"
            title={
              <>
                一次讲解，
                <br />
                成为<span className="text-brand-blue">长期学习资产</span>
              </>
            }
            className="mb-8"
          />
          <p className="text-[15px] md:text-base text-text-body font-body leading-[1.9] mb-8 max-w-md">
            每一次讲解都会被完整保留：公式、图形、推导与批注。
            它们不再是聊完即忘的对话，而是可以导出、分享与反复复习的学习资料。
          </p>
          <div className="flex items-center gap-6">
            {['可导出', '可分享', '可复用'].map((tag) => (
              <span
                key={tag}
                className="border border-ink/15 px-4 py-1.5 text-[13px] font-body text-ink/70 tracking-wider"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* 右：索引卡叠放 */}
        <div className="lg:col-span-7 relative h-[380px] md:h-[420px]">
          {steps.map((step, i) => (
            <motion.div
              key={step.label}
              initial={{ opacity: 0, y: 70, rotateZ: i % 2 === 0 ? -5 : 4 }}
              animate={isInView ? { opacity: 1, y: 0, rotateZ: i % 2 === 0 ? -1.5 : 1.2 } : {}}
              transition={{ duration: 0.75, delay: 0.15 + i * 0.16, ease: [0.25, 0.1, 0.25, 1] }}
              whileHover={{ y: -10, rotateZ: 0, transition: { duration: 0.25 } }}
              className="absolute w-[270px] md:w-[340px] bg-[#fffdf6] border border-ink/10 shadow-[0_18px_50px_rgba(16,28,48,0.10)]"
              style={{
                top: `${8 + i * 56}px`,
                left: `calc(${i * 12}% + ${i * 8}px)`,
                zIndex: i + 1,
              }}
            >
              {/* 卡片头部：打孔线索引 */}
              <div className="flex items-center justify-between px-5 md:px-6 pt-4 pb-3 hairline-b">
                <span className="label-mono" style={{ color: step.color }}>
                  Card {step.index}
                </span>
                <span className="font-accent italic text-xs text-text-muted">{step.en}</span>
              </div>
              <div className="px-5 md:px-6 py-4 md:py-5 flex items-baseline gap-4">
                <h4 className="font-display text-2xl md:text-[28px] font-semibold text-ink">
                  {step.label}
                </h4>
                <p className="text-xs md:text-[13px] text-text-body font-body leading-snug">
                  {step.description}
                </p>
              </div>
              {/* 横线纹 */}
              <div className="px-5 md:px-6 pb-4 space-y-2">
                <div className="h-px bg-ink/8" />
                <div className="h-px bg-ink/8 w-4/5" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
