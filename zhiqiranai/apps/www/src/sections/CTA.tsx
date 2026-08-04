'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { Link } from '@tanstack/react-router';
import { ButtonLink } from '../components/Button';

export default function CTA() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section id="cta" ref={ref} className="relative w-full bg-paper grain py-32 md:py-44 overflow-hidden">
      {/* 背景描边字 */}
      <div className="absolute inset-x-0 bottom-8 overflow-hidden pointer-events-none select-none">
        <p className="text-outline-dark whitespace-nowrap text-center font-accent italic text-[120px] md:text-[180px] leading-none">
          Start understanding
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto section-padding text-center">
        <motion.div
          initial={{ opacity: 0 }}
          animate={isInView ? { opacity: 1 } : {}}
          transition={{ duration: 0.8 }}
          className="flex items-center justify-center gap-4 mb-12"
        >
          <span className="label-mono text-brand-blue">08</span>
          <span className="h-px w-10 bg-ink/20" />
          <span className="label-mono text-text-muted">Get Started · 开始体验</span>
        </motion.div>

        <motion.h2
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.15, ease: [0.25, 0.1, 0.25, 1] }}
          className="font-display font-semibold text-ink leading-[1.2] text-[36px] md:text-[56px] lg:text-[64px] mb-8"
        >
          从知道答案，
          <br />
          到真正<span className="text-brand-blue">理解答案</span>
        </motion.h2>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.35 }}
          className="text-[15px] md:text-lg text-text-body font-body leading-[2] mb-12 max-w-xl mx-auto"
        >
          和知其然一起，
          让每一次提问，都成为一次真正有收获的学习。
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.5 }}
          className="flex flex-wrap items-center justify-center gap-6"
        >
          <ButtonLink to="/pricing" variant="primary" size="lg" withArrow>
            立即体验
          </ButtonLink>
          <Link
            to="/product"
            className="group text-[15px] font-body text-ink/70 hover:text-brand-blue transition-colors"
          >
            观看 2 分钟演示
            <span className="block h-px w-full bg-ink/20 group-hover:bg-brand-blue transition-colors mt-0.5" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
