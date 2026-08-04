'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import SectionHeader from '../components/SectionHeader';

/* 文本讲解：板书行逐行出现 */
function VisualText({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full">
      {[0, 1, 2, 3].map((i) => (
        <motion.rect
          key={i}
          x="8"
          y={8 + i * 14}
          height="5"
          rx="2.5"
          fill={color}
          initial={{ width: 0, opacity: 0.35 }}
          animate={{ width: [0, i % 2 === 0 ? 96 : 68, i % 2 === 0 ? 96 : 68, 0], opacity: 0.35 }}
          transition={{ duration: 5, times: [0, 0.25, 0.8, 1], repeat: Infinity, delay: i * 0.35 }}
        />
      ))}
    </svg>
  );
}

/* 手写公式：笔触循环绘制 */
function VisualFormula({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full">
      <motion.path
        d="M14 44 C 24 20, 34 20, 40 36 S 56 52, 64 30 M 72 34 L 96 34 M 72 42 L 96 42 M 100 26 l 10 16 M 110 26 l -10 16"
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: [0, 1, 1, 0] }}
        transition={{ duration: 5, times: [0, 0.4, 0.8, 1], repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

/* 交互图形：曲线生成 */
function VisualGraph({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full">
      <line x1="12" y1="6" x2="12" y2="56" stroke={color} strokeWidth="1" opacity="0.35" />
      <line x1="12" y1="56" x2="112" y2="56" stroke={color} strokeWidth="1" opacity="0.35" />
      <motion.path
        d="M14 50 C 40 50, 48 14, 72 14 S 100 40, 110 24"
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: [0, 1, 1, 0] }}
        transition={{ duration: 5, times: [0, 0.4, 0.8, 1], repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

/* 动画视频：扫描线 + 播放键 */
function VisualVideo({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full">
      <rect x="18" y="10" width="84" height="44" rx="4" fill="none" stroke={color} strokeWidth="1.6" opacity="0.6" />
      <path d="M52 24 L70 32 L52 40 Z" fill={color} opacity="0.85" />
      <motion.line
        x1="18" x2="102" stroke={color} strokeWidth="1.2" opacity="0.5"
        animate={{ y1: [12, 52, 12], y2: [12, 52, 12] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

/* 导出分享：卡片进入文件夹 */
function VisualShare({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 120 64" className="w-full h-full">
      <path d="M60 40 h40 a4 4 0 0 1 4 4 v8 a4 4 0 0 1 -4 4 h-40 a4 4 0 0 1 -4 -4 v-8 a4 4 0 0 1 4 -4 z M56 40 v-4 a4 4 0 0 1 4 -4 h8 l6 8"
        fill="none" stroke={color} strokeWidth="1.6" opacity="0.6" transform="translate(0,-4)" />
      <motion.rect
        x="20" width="26" height="18" rx="2"
        fill="none" stroke={color} strokeWidth="1.8"
        animate={{ y: [10, 34, 34, 10], opacity: [1, 1, 0, 1] }}
        transition={{ duration: 4, times: [0, 0.45, 0.7, 1], repeat: Infinity, ease: 'easeInOut' }}
      />
    </svg>
  );
}

const capabilities = [
  { index: '01', title: '文本讲解', en: 'Text', description: '从审题到结论，像老师板书一样清晰拆解每一步。', visual: VisualText, color: '#2563eb' },
  { index: '02', title: '手写公式', en: 'Formula', description: '公式逐笔生成，推导的轨迹清晰可见。', visual: VisualFormula, color: '#1f7a8c' },
  { index: '03', title: '交互图形', en: 'Graph', description: '坐标轴展开，函数曲线在眼前生长。', visual: VisualGraph, color: '#0891b2' },
  { index: '04', title: '动画视频', en: 'Video', description: '实验与模型动起来，抽象变成直观。', visual: VisualVideo, color: '#16a34a' },
  { index: '05', title: '导出分享', en: 'Share', description: '知识卡片可导出、可分享、可复用。', visual: VisualShare, color: '#ca8a04' },
];

export default function Multimodal() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <section id="multimodal" ref={ref} className="relative w-full bg-ink py-28 md:py-36 grain overflow-hidden">
      {/* 背景描边字 */}
      <div className="absolute top-10 right-0 overflow-hidden pointer-events-none select-none">
        <p className="text-outline font-display font-bold text-[100px] md:text-[160px] leading-none pr-6 opacity-50">
          多模态
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          dark
          index="03"
          eyebrow="Multimodal · 多模态能力"
          title={
            <>
              用多模态表达，
              <br />
              把知识变成<span className="text-[#7fb3d5]">可理解的内容</span>
            </>
          }
        />

        <div className="grid grid-cols-2 lg:grid-cols-5 border-t border-l border-white/10">
          {capabilities.map((cap, i) => (
            <motion.div
              key={cap.index}
              initial={{ opacity: 0, y: 40 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.1, ease: [0.25, 0.1, 0.25, 1] }}
              className={`group relative border-r border-b border-white/10 p-6 md:p-7 flex flex-col min-h-[260px] md:min-h-[300px] hover:bg-white/[0.04] transition-colors duration-500 ${
                i === capabilities.length - 1 ? 'col-span-2 lg:col-span-1' : ''
              }`}
            >
              <span className="label-mono text-white/30 group-hover:text-white/60 transition-colors duration-500 mb-6">
                {cap.index}
              </span>

              <div className="h-16 md:h-20 mb-6" style={{ color: cap.color }}>
                <cap.visual color="#8ab8e6" />
              </div>

              <h3 className="font-display text-xl md:text-2xl font-semibold text-white mb-1">
                {cap.title}
              </h3>
              <p className="font-accent italic text-sm text-white/40 mb-3">{cap.en}</p>
              <p className="text-[13px] text-white/55 font-body leading-[1.8] mt-auto">
                {cap.description}
              </p>

              {/* hover 底部色条 */}
              <span
                className="absolute bottom-0 left-0 h-[2px] w-0 group-hover:w-full transition-all duration-500"
                style={{ backgroundColor: cap.color }}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
