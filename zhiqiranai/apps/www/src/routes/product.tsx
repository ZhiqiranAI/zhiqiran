import { useRef } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { motion, useInView } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '../components/Button';

const features = [
  {
    index: '01',
    title: '多模态讲解引擎',
    en: 'Multimodal Engine',
    description:
      '同一道题，知其然会同时生成文本讲解、手写公式、交互图形与动画演示。学生可以选择自己最容易理解的方式，而不是被迫适应单一的文本回答。',
    points: ['文本板书级拆解', '公式逐笔生成', '图形交互探索', '实验动画演示'],
    visual: (
      <svg viewBox="0 0 300 180" className="w-full h-full" fill="none">
        <rect x="20" y="20" width="120" height="64" stroke="#2563eb" strokeWidth="1.4" opacity="0.7" />
        <rect x="32" y="34" width="70" height="5" rx="2.5" fill="#2563eb" opacity="0.5" />
        <rect x="32" y="48" width="90" height="5" rx="2.5" fill="#2563eb" opacity="0.3" />
        <rect x="32" y="62" width="56" height="5" rx="2.5" fill="#2563eb" opacity="0.4" />
        <rect x="160" y="20" width="120" height="64" stroke="#1f7a8c" strokeWidth="1.4" opacity="0.7" />
        <path d="M172 70 C 190 30, 210 70, 228 40 S 262 60, 272 34" stroke="#1f7a8c" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="20" y="104" width="120" height="56" stroke="#0891b2" strokeWidth="1.4" opacity="0.7" />
        <line x1="32" y1="116" x2="32" y2="150" stroke="#0891b2" strokeWidth="1" opacity="0.5" />
        <line x1="32" y1="150" x2="128" y2="150" stroke="#0891b2" strokeWidth="1" opacity="0.5" />
        <path d="M34 146 C 60 140, 80 122, 124 118" stroke="#0891b2" strokeWidth="1.8" strokeLinecap="round" />
        <rect x="160" y="104" width="120" height="56" stroke="#16a34a" strokeWidth="1.4" opacity="0.7" />
        <path d="M196 122 L216 132 L196 142 Z" fill="#16a34a" opacity="0.8" />
      </svg>
    ),
  },
  {
    index: '02',
    title: '板书级推导过程',
    en: 'Derivation Board',
    description:
      '知其然不会跳过任何一步。从审题、建模到求解、验算，每一步都有明确的依据说明——就像一位耐心的老师站在黑板前，而不是一个只会报答案的机器。',
    points: ['审题：还原题目语境', '建模：定位知识点', '求解：逐步推导', '验算：反向验证'],
    visual: (
      <svg viewBox="0 0 300 180" className="w-full h-full" fill="none">
        {['审题', '建模', '求解', '验算'].map((label, i) => (
          <g key={label}>
            <rect x={20 + i * 70} y="60" width="56" height="44" stroke="#1d3557" strokeWidth="1.4" opacity="0.75" />
            <text x={48 + i * 70} y="86" textAnchor="middle" fill="#1d3557" fontSize="13" fontFamily="serif">
              {label}
            </text>
            {i < 3 && (
              <line x1={76 + i * 70} y1="82" x2={88 + i * 70} y2="82" stroke="#2563eb" strokeWidth="1.6" strokeDasharray="3 3" />
            )}
          </g>
        ))}
        <path d="M20 130 C 80 122, 160 138, 280 126" stroke="#2563eb" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
        <text x="20" y="158" fill="#94a3b8" fontSize="11" fontFamily="Inter, sans-serif" letterSpacing="2">
          EVERY STEP EXPLAINED
        </text>
      </svg>
    ),
  },
  {
    index: '03',
    title: '知识资产库',
    en: 'Knowledge Assets',
    description:
      '每一次讲解都会自动沉淀为结构化的知识卡片：公式、图形、推导与批注完整保留。支持导出、分享与复习，让一次讲解成为长期资产。',
    points: ['自动结构化归档', '一键导出分享', '错题智能复习', '学习轨迹可见'],
    visual: (
      <svg viewBox="0 0 300 180" className="w-full h-full" fill="none">
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${40 + i * 60}, ${30 + i * 30}) rotate(${-4 + i * 3})`}>
            <rect width="150" height="52" fill="#fffdf6" stroke="#1d3557" strokeWidth="1.2" opacity={1 - i * 0.12} />
            <rect x="12" y="12" width="50" height="6" rx="3" fill="#2563eb" opacity="0.6" />
            <rect x="12" y="26" width="90" height="5" rx="2.5" fill="#1d3557" opacity="0.2" />
            <rect x="12" y="37" width="70" height="5" rx="2.5" fill="#1d3557" opacity="0.15" />
          </g>
        ))}
      </svg>
    ),
  },
];

const workflow = [
  { step: '01', title: '提问', description: '拍照或输入题目' },
  { step: '02', title: '讲解', description: '多模态过程展开' },
  { step: '03', title: '验证', description: '跟随推导检查结果' },
  { step: '04', title: '沉淀', description: '生成知识卡片复习' },
];

function ProductPage() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-80px' });

  return (
    <main ref={ref} className="relative bg-paper grain pt-32 md:pt-40 pb-28 overflow-hidden">
      {/* 背景光斑 */}
      <div
        className="absolute top-0 right-0 w-[640px] h-[480px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(37,99,235,0.08) 0%, transparent 65%)' }}
      />
      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        {/* Hero */}
        <div className="max-w-3xl mb-24 md:mb-32">
          <div className="flex items-center gap-4 mb-6">
            <span className="label-mono text-brand-blue">Product</span>
            <span className="h-px w-10 bg-ink/20" />
            <span className="label-mono text-text-muted">产品介绍</span>
          </div>
          <h1 className="font-display font-semibold text-ink leading-[1.15] text-4xl md:text-[56px] mb-6">
            不是聊天框，
            <br />
            是一间<span className="text-brand-blue">会上课的教室</span>
          </h1>
          <p className="font-accent italic text-xl md:text-2xl text-text-muted mb-6">
            A classroom, not a chat box.
          </p>
          <p className="text-base md:text-lg text-text-body font-body leading-[1.9] mb-10 max-w-xl">
            知其然把「讲一道题」拆成看得见的过程：理解、推导、表达、验证、沉淀。
            以下是它如何工作的。
          </p>
          <div className="flex flex-wrap gap-4">
            <ButtonLink to="/pricing" variant="primary" size="md" withArrow>
              查看定价
            </ButtonLink>
            <ButtonLink to="/subjects" variant="ghost" size="md" withArrow>
              浏览学科能力
            </ButtonLink>
          </div>
        </div>

        {/* 特性区块 */}
        <div className="flex flex-col gap-20 md:gap-28 mb-28">
          {features.map((feature, i) => (
            <motion.div
              key={feature.index}
              initial={{ opacity: 0, y: 56 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.8, delay: 0.2 + i * 0.15, ease: [0.25, 0.1, 0.25, 1] }}
              className={`grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center`}
            >
              <div className={`lg:col-span-5 ${i % 2 === 1 ? 'lg:order-2' : ''}`}>
                <div className="flex items-center gap-4 mb-5">
                  <span className="label-mono text-brand-blue">{feature.index}</span>
                  <span className="h-px w-8 bg-ink/20" />
                  <span className="font-accent italic text-text-muted">{feature.en}</span>
                </div>
                <h2 className="font-display text-3xl md:text-4xl font-semibold text-ink mb-5">
                  {feature.title}
                </h2>
                <p className="text-[15px] md:text-base text-text-body font-body leading-[1.9] mb-7">
                  {feature.description}
                </p>
                <ul className="grid grid-cols-2 gap-3">
                  {feature.points.map((p) => (
                    <li key={p} className="flex items-center gap-2.5 text-sm font-body text-ink/75">
                      <span className="w-1.5 h-1.5 bg-brand-blue shrink-0" />
                      {p}
                    </li>
                  ))}
                </ul>
              </div>
              <div className={`lg:col-span-7 ${i % 2 === 1 ? 'lg:order-1' : ''}`}>
                <div className="group border border-ink/10 bg-white p-6 md:p-8 h-[220px] md:h-[280px] transition-all duration-500 hover:border-brand-blue/30 hover:shadow-[0_24px_60px_rgba(16,28,48,0.08)]">
                  {feature.visual}
                </div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* 使用流程 */}
        <div className="bg-ink grain p-10 md:p-16 mb-28">
          <div className="flex items-center gap-4 mb-10">
            <span className="label-mono text-[#7fb3d5]">Workflow</span>
            <span className="h-px w-10 bg-white/20" />
            <span className="label-mono text-white/45">使用流程</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 md:gap-6">
            {workflow.map((w, i) => (
              <div key={w.step} className="relative">
                <p className="label-mono text-[#7fb3d5] mb-4">{w.step}</p>
                <h3 className="font-display text-xl md:text-2xl font-semibold text-white mb-2">
                  {w.title}
                </h3>
                <p className="text-sm text-white/55 font-body">{w.description}</p>
                {i < workflow.length - 1 && (
                  <ArrowRight
                    size={18}
                    className="hidden lg:block absolute top-1 -right-4 text-white/25"
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <h3 className="font-display text-3xl md:text-4xl font-semibold text-ink mb-6">
            让下一道题，被真正讲明白
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <ButtonLink to="/contact" variant="primary" size="lg" withArrow>
              立即体验
            </ButtonLink>
            <ButtonLink to="/pricing" variant="ghost" size="md" withArrow>
              查看定价方案
            </ButtonLink>
          </div>
        </div>
      </div>
    </main>
  );
}

export const Route = createFileRoute('/product')({
  component: ProductPage,
});
