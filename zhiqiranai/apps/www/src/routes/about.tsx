import { useRef } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { motion, useInView } from 'framer-motion';
import SectionHeader from '../components/SectionHeader';
import { ButtonLink } from '../components/Button';

const values = [
  { title: '清晰', en: 'Clarity', description: '任何一步推导都必须说清楚为什么成立，不允许「显然可得」。' },
  { title: '理性', en: 'Rationality', description: '用证据和逻辑说话，而不是用话术和包装。' },
  { title: '温暖', en: 'Warmth', description: '教育首先是人与人的事，AI 应当像一位有耐心的老师。' },
  { title: '可信', en: 'Trust', description: '每个结论都可回溯、可验证，让家长和老师放心。' },
];

const milestones = [
  { phase: '起点', title: '一个朴素的问题', description: '为什么 AI 能给出答案，学生却依然不会？我们从这个问题出发。' },
  { phase: '探索', title: '多模态教学引擎', description: '文本、公式、图形、动画——我们开始让知识的形成过程被看见。' },
  { phase: '现在', title: '知其然学科矩阵', description: '文、数、理、化、史五大学科上线，每一科都有自己的表达语言。' },
  { phase: '未来', title: '教学表达基础设施', description: '让每一位老师与学生，都能用知其然的方式表达和理解知识。' },
];

function AboutPage() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <main ref={ref} className="relative bg-paper grain">
      {/* 深色使命区 */}
      <section className="bg-brand-primary grain pt-40 md:pt-52 pb-28 md:pb-36 relative overflow-hidden">
        <div className="absolute inset-x-0 bottom-0 overflow-hidden pointer-events-none select-none">
          <p className="text-outline whitespace-nowrap text-center font-accent italic text-[110px] md:text-[170px] leading-none opacity-40">
            Understanding matters.
          </p>
        </div>
        <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
          <div className="flex items-center gap-4 mb-8">
            <span className="label-mono text-[#7fb3d5]">About</span>
            <span className="h-px w-10 bg-white/25" />
            <span className="label-mono text-white/50">关于我们</span>
          </div>
          <h1 className="font-display font-semibold text-white leading-[1.25] text-[34px] md:text-[56px] max-w-3xl mb-8">
            我们相信，
            <br />
            AI 的价值是<span className="text-[#7fb3d5]">让理解发生</span>
          </h1>
          <p className="text-base md:text-lg text-white/65 font-body leading-[2] max-w-2xl">
            知其然（ZhiqiranAI）是一支专注于 AI 教育表达的团队。
            我们不做「更快给出答案」的工具，
            而是研究如何让一个问题从模糊到清晰、从结论到过程、从过程到沉淀——
            最终成为学生自己的东西。
          </p>
        </div>
      </section>

      {/* 价值观 */}
      <section className="py-24 md:py-32">
        <div className="max-w-[1200px] mx-auto section-padding">
          <SectionHeader
            index="Values"
            eyebrow="我们的价值观"
            title="做教育产品，先立规矩"
            className="mb-14"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-t border-l border-ink/10">
            {values.map((v, i) => (
              <motion.div
                key={v.title}
                initial={{ opacity: 0, y: 32 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.08 }}
                className="relative border-r border-b border-ink/10 p-7 md:p-8 group hover:bg-ink/[0.02] transition-colors overflow-hidden"
              >
                <p className="label-mono text-text-muted mb-5">0{i + 1}</p>
                <h3 className="font-display text-2xl md:text-[28px] font-semibold text-ink mb-1.5 group-hover:text-brand-blue transition-colors duration-300">
                  {v.title}
                </h3>
                <p className="font-accent italic text-sm text-text-muted mb-4">{v.en}</p>
                <p className="text-sm text-text-body font-body leading-[1.9]">{v.description}</p>
                <span className="absolute bottom-0 left-0 h-[2px] w-0 bg-brand-blue group-hover:w-full transition-all duration-500" />
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 历程 */}
      <section className="pb-28 md:pb-36">
        <div className="max-w-[1200px] mx-auto section-padding">
          <SectionHeader
            index="Journey"
            eyebrow="我们走过的路"
            title="从一个问题，到一套基础设施"
            className="mb-14"
          />
          <div className="border-t border-ink/10">
            {milestones.map((m, i) => (
              <motion.div
                key={m.phase}
                initial={{ opacity: 0, y: 32 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.6, delay: 0.15 + i * 0.1 }}
                className="grid grid-cols-12 gap-4 md:gap-8 py-8 md:py-10 hairline-b items-baseline hover:bg-white/60 transition-colors duration-500 px-4 -mx-4"
              >
                <span className="col-span-3 md:col-span-2 label-mono text-brand-blue">{m.phase}</span>
                <h3 className="col-span-9 md:col-span-4 font-display text-xl md:text-2xl font-semibold text-ink">
                  {m.title}
                </h3>
                <p className="col-span-12 md:col-span-6 text-[15px] text-text-body font-body leading-[1.9]">
                  {m.description}
                </p>
              </motion.div>
            ))}
          </div>

          <div className="mt-16 text-center">
            <p className="font-accent italic text-xl text-text-muted mb-8">
              知其然 · 见其所以然
            </p>
            <ButtonLink to="/contact" variant="primary" size="md" withArrow>
              与我们同行
            </ButtonLink>
          </div>
        </div>
      </section>
    </main>
  );
}

export const Route = createFileRoute('/about')({
  component: AboutPage,
});
