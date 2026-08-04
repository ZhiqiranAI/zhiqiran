'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';

const sentence1 = 'AI 不只是会回答，'.split('');
const sentence2 = '更应该会教学。'.split('');

export default function About() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-120px' });

  return (
    <section
      id="about"
      ref={ref}
      className="relative w-full bg-brand-primary grain overflow-hidden py-32 md:py-44"
    >
      {/* 背景描边字 */}
      <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden pointer-events-none select-none">
        <p className="text-outline whitespace-nowrap text-center font-accent italic text-[140px] md:text-[220px] leading-none opacity-40">
          Teaching, not telling.
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding text-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8 }}
          className="flex items-center justify-center gap-4 mb-14"
        >
          <span className="label-mono text-[#7fb3d5]">07</span>
          <span className="h-px w-10 bg-white/25" />
          <span className="label-mono text-white/50">About · 品牌主张</span>
        </motion.div>

        <h2 className="font-display font-semibold text-white leading-[1.3] text-[34px] md:text-[56px] lg:text-[64px] mb-10">
          <span className="block">
            {sentence1.map((char, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
                animate={isInView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
                transition={{ duration: 0.6, delay: 0.2 + i * 0.05, ease: 'easeOut' }}
              >
                {char}
              </motion.span>
            ))}
          </span>
          <span className="block text-[#7fb3d5]">
            {sentence2.map((char, i) => (
              <motion.span
                key={i}
                className="inline-block"
                initial={{ opacity: 0, y: 24, filter: 'blur(6px)' }}
                animate={isInView ? { opacity: 1, y: 0, filter: 'blur(0px)' } : {}}
                transition={{ duration: 0.6, delay: 0.7 + i * 0.05, ease: 'easeOut' }}
              >
                {char}
              </motion.span>
            ))}
          </span>
        </h2>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 1.3 }}
          className="text-[15px] md:text-lg text-white/60 font-body leading-[2] max-w-2xl mx-auto"
        >
          知其然相信，AI 的价值不在于给出标准答案，
          而在于让「理解的过程」被看见。
          我们正在做的，不是又一个聊天机器人，
          而是一套让知识被展开、被验证、被沉淀的教学表达基础设施。
        </motion.p>

        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8, delay: 1.6 }}
          className="mt-14 flex items-center justify-center gap-4"
        >
          <span className="h-px w-16 bg-white/20" />
          <span className="font-accent italic text-lg text-white/50">知其然 · 见其所以然</span>
          <span className="h-px w-16 bg-white/20" />
        </motion.div>
      </div>
    </section>
  );
}
