'use client';

import { useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { ButtonLink } from '../components/Button';

const thinkSteps = ['审题', '识别', '建模'];

/* 确定性伪随机浮点（避免 hydration 不一致） */
const dots = Array.from({ length: 14 }).map((_, i) => ({
  id: i,
  x: ((i * 47 + 13) % 97) + 1,
  y: ((i * 31 + 29) % 89) + 3,
  size: 2 + ((i * 7) % 3),
  duration: 5 + ((i * 3) % 5),
  delay: (i % 6) * 0.7,
}));

export default function Hero() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section
      id="hero"
      ref={ref}
      className="grain relative min-h-screen w-full overflow-hidden bg-brand-dark pt-20"
    >
      {/* 微弱坐标网格 */}
      <div className="absolute inset-0 opacity-[0.13] pointer-events-none">
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(rgba(96,165,250,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(96,165,250,0.5) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        />
      </div>
      {/* 光晕 */}
      <div
        className="absolute -top-40 -right-40 w-[560px] h-[560px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.16) 0%, transparent 65%)' }}
      />
      <div
        className="absolute -bottom-52 -left-40 w-[520px] h-[520px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(circle, rgba(31,122,140,0.14) 0%, transparent 65%)' }}
      />

      {/* 呼吸光点 */}
      {dots.map((dot) => (
        <motion.span
          key={dot.id}
          className="absolute rounded-full bg-[#7fb3d5] pointer-events-none"
          style={{
            left: `${dot.x}%`,
            top: `${dot.y}%`,
            width: dot.size,
            height: dot.size,
          }}
          animate={{ opacity: [0.08, 0.55, 0.08] }}
          transition={{ duration: dot.duration, repeat: Infinity, delay: dot.delay, ease: 'easeInOut' }}
        />
      ))}

      {/* 背景描边大字 */}
      <div className="absolute bottom-6 left-0 right-0 overflow-hidden pointer-events-none select-none">
        <p className="text-outline whitespace-nowrap font-display font-bold text-[120px] md:text-[180px] leading-none tracking-widest opacity-60 pl-6">
          知其然 · 见其所以然
        </p>
      </div>

      <div className="relative z-10 max-w-[1200px] mx-auto min-h-[calc(100vh-80px)] grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center px-5 md:px-12 lg:px-0 py-16 lg:py-0">
        {/* 左：文字 */}
        <div className="lg:col-span-7 flex flex-col items-start">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="flex items-center gap-4 mb-8"
          >
            <span className="label-mono text-[#7fb3d5]">Zhiqiran AI</span>
            <span className="h-px w-8 bg-white/25" />
            <span className="label-mono text-white/40">多模态教学引擎</span>
          </motion.div>

          <h1 className="font-display text-white leading-[1.08] mb-6">
            <motion.span
              className="block text-[52px] md:text-[72px] lg:text-[84px] font-semibold"
              initial={{ opacity: 0, filter: 'blur(12px)' }}
              animate={isInView ? { opacity: 1, filter: 'blur(0px)' } : {}}
              transition={{ duration: 1, delay: 0.3, ease: 'easeOut' }}
            >
              知其然
            </motion.span>
            <span className="relative block text-[52px] md:text-[72px] lg:text-[84px] font-semibold">
              <motion.span
                className="relative z-10"
                initial={{ opacity: 0 }}
                animate={isInView ? { opacity: 1 } : {}}
                transition={{ duration: 0.8, delay: 0.9 }}
              >
                见其<span className="text-[#7fb3d5]">所以然</span>
              </motion.span>
              {/* 手写下划线 */}
              <svg
                className="absolute left-0 -bottom-2 w-[86%] h-[18px]"
                viewBox="0 0 300 18"
                fill="none"
                preserveAspectRatio="none"
              >
                <motion.path
                  d="M4 12 C 60 4, 120 16, 180 10 S 280 8, 296 10"
                  stroke="#2563eb"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={isInView ? { pathLength: 1 } : {}}
                  transition={{ duration: 1.1, delay: 1.3, ease: 'easeInOut' }}
                />
              </svg>
            </span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 1.2 }}
            className="font-accent italic text-xl md:text-2xl text-white/55 mb-5"
          >
            Not just answers — understanding.
          </motion.p>

          <motion.p
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 1.35 }}
            className="text-[15px] md:text-base text-white/65 max-w-[460px] font-body leading-[1.9] mb-10"
          >
            面向初高中的多模态 AI 教育助手。不止回答问题，
            更通过文本讲解、手写公式、交互图形与动画视频，
            把答案转化为真正适合学习的内容。
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={isInView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.7, delay: 1.5 }}
            className="flex flex-wrap gap-4 mb-12"
          >
            <ButtonLink to="/contact" variant="primary" size="md" withArrow>
              立即体验
            </ButtonLink>
            <ButtonLink to="/product" variant="secondary" size="md">
              观看演示
            </ButtonLink>
          </motion.div>

          {/* 数据行 */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={isInView ? { opacity: 1 } : {}}
            transition={{ duration: 0.8, delay: 1.7 }}
            className="flex items-center gap-8 md:gap-10"
          >
            {[
              ['05', '学科方向'],
              ['04', '内容模态'],
              ['06', '教学闭环'],
            ].map(([num, label], i) => (
              <div key={label} className="flex items-center gap-8 md:gap-10">
                {i > 0 && <span className="h-8 w-px bg-white/15" />}
                <div>
                  <p className="font-display text-2xl md:text-3xl text-white font-semibold">{num}</p>
                  <p className="label-mono text-white/40 mt-1">{label}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        {/* 右：板书演示 */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.9, delay: 0.8 }}
          className="lg:col-span-5 w-full max-w-[460px] mx-auto lg:mx-0 lg:justify-self-end"
        >
          <div className="animate-float-soft rounded-lg border border-white/12 bg-[#0f1e38]/90 shadow-[0_40px_80px_rgba(0,0,0,0.45)]">
            {/* 板书头部 */}
            <div className="flex items-center justify-between px-5 py-3.5 hairline-b-light">
              <span className="label-mono text-white/45">板书 · Board 01</span>
              <span className="label-mono text-[#7fb3d5]">函数的变化</span>
            </div>

            <div className="p-5 md:p-6">
              {/* 问题 */}
              <p className="font-display text-[15px] md:text-base text-white/90 leading-relaxed mb-5">
                Q：为什么函数图像会这样变化？
              </p>

              {/* 思考步骤 */}
              <div className="flex items-center gap-3 mb-6">
                {thinkSteps.map((step, i) => (
                  <div key={step} className="flex items-center gap-3">
                    <span
                      className="inline-block w-1.5 h-1.5 rounded-full bg-brand-blue"
                      style={{ animation: `pulse-dot 2.4s ease-in-out ${i * 0.8}s infinite` }}
                    />
                    <span className="text-xs font-body text-white/55 tracking-wider">{step}</span>
                    {i < thinkSteps.length - 1 && <span className="h-px w-5 bg-white/20" />}
                  </div>
                ))}
              </div>

              {/* 坐标曲线 */}
              <div className="rounded border border-white/10 bg-[#0b1830] p-4 mb-5">
                <svg viewBox="0 0 320 190" className="w-full">
                  {/* 网格 */}
                  {[40, 80, 120, 160].map((x) => (
                    <line key={x} x1={x} y1="12" x2={x} y2="170" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                  ))}
                  {[50, 90, 130].map((y) => (
                    <line key={y} x1="24" y1={y} x2="306" y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
                  ))}
                  {/* 坐标轴 */}
                  <line x1="24" y1="12" x2="24" y2="170" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
                  <line x1="24" y1="170" x2="306" y2="170" stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
                  <text x="300" y="184" fill="rgba(255,255,255,0.4)" fontSize="10" fontFamily="Inter, sans-serif">x</text>
                  <text x="12" y="20" fill="rgba(255,255,255,0.4)" fontSize="10" fontFamily="Inter, sans-serif">y</text>
                  {/* 函数曲线：循环绘制 */}
                  <motion.path
                    d="M28 158 C 90 150, 130 120, 170 84 S 260 34, 302 26"
                    fill="none"
                    stroke="#60a5fa"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: [0, 1, 1, 0] }}
                    transition={{ duration: 7, times: [0, 0.35, 0.8, 1], repeat: Infinity, ease: 'easeInOut' }}
                  />
                  {/* 曲线上的点 */}
                  <motion.circle
                    cx="170" cy="84" r="3.5" fill="#fbbf24"
                    initial={{ opacity: 0, scale: 0 }}
                    animate={{ opacity: [0, 1, 1, 0], scale: [0, 1, 1, 0] }}
                    transition={{ duration: 7, times: [0, 0.4, 0.8, 1], repeat: Infinity }}
                  />
                </svg>
              </div>

              {/* 公式与批注 */}
              <div className="flex items-end justify-between">
                <p className="font-accent text-2xl md:text-[26px] text-white tracking-wide">
                  y = a·x + b
                </p>
                <p className="text-[11px] font-body text-white/45 leading-relaxed text-right">
                  a 决定倾斜程度
                  <br />b 决定起始位置
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* 底部滚动提示 */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={isInView ? { opacity: 1 } : {}}
        transition={{ duration: 0.8, delay: 2.2 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2"
      >
        <span className="label-mono text-white/35">Scroll</span>
        <motion.span
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ArrowDown size={15} className="text-white/40" />
        </motion.span>
      </motion.div>
    </section>
  );
}
