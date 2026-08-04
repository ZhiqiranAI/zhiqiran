import { useRef } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { motion, useInView } from 'framer-motion';
import { Check } from 'lucide-react';
import SectionHeader from '../components/SectionHeader';
import { ButtonLink } from '../components/Button';
import { DecoWen, DecoShu, DecoLi, DecoHua, DecoShi } from '../components/subject-decos';

const subjects = [
  {
    id: 'wen',
    name: '知其文',
    en: 'Language & Literature',
    color: '#B45309',
    bg: '#faf3e8',
    deco: DecoWen,
    description: '把阅读、写作和文本理解讲清楚。从段落到篇章，知其文拆解作者的表达逻辑，而不只是给出中心思想。',
    points: ['阅读理解逐段拆解', '作文结构与立意指导', '文言文字词句精讲'],
  },
  {
    id: 'shu',
    name: '知其数',
    en: 'Mathematics',
    color: '#2563EB',
    bg: '#eef3fd',
    deco: DecoShu,
    description: '让推导过程看得见。函数、几何、方程——每一步变形都有依据，每一条曲线都能看它如何生长。',
    points: ['公式推导逐笔呈现', '几何图形动态构造', '解题思路多路径对比'],
  },
  {
    id: 'li',
    name: '知其理',
    en: 'Physics',
    color: '#0891B2',
    bg: '#e9f6f9',
    deco: DecoLi,
    description: '把物理规律变成可视过程。受力分析、运动过程、能量转化，都用动画演示代替抽象描述。',
    points: ['受力分析动态演示', '运动过程逐帧还原', '实验模拟与变量控制'],
  },
  {
    id: 'hua',
    name: '知其化',
    en: 'Chemistry',
    color: '#16A34A',
    bg: '#ecf7ef',
    deco: DecoHua,
    description: '让反应和结构关系更直观。分子如何结合、电子如何转移，微观世界第一次变得可见。',
    points: ['分子结构 3D 展示', '反应方程式配平推导', '实验现象逐步解析'],
  },
  {
    id: 'shi',
    name: '知其史',
    en: 'History',
    color: '#CA8A04',
    bg: '#faf5e6',
    deco: DecoShi,
    description: '把历史从记忆变成理解。事件不再孤立，因果链条与时间线让它们彼此关联。',
    points: ['时间线脉络梳理', '事件因果关系推演', '材料题史料解读'],
  },
];

function SubjectsPage() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <main ref={ref} className="relative bg-paper grain pt-32 md:pt-40 pb-28 overflow-hidden">
      {/* 背景光斑 */}
      <div
        className="absolute -top-20 left-0 w-[560px] h-[420px] rounded-full pointer-events-none"
        style={{ background: 'radial-gradient(ellipse, rgba(202,138,4,0.07) 0%, transparent 65%)' }}
      />
      <div className="relative z-10 max-w-[1200px] mx-auto section-padding">
        <SectionHeader
          index="Subjects"
          eyebrow="学科能力"
          title={
            <>
              每一门学科，
              <br />
              都有它自己的<span className="text-brand-blue">语言</span>
            </>
          }
          description="知其然不是用一个模板讲所有题。针对文、数、理、化、史，我们设计了完全不同的表达与演示方式。"
          className="mb-20"
        />

        <div className="flex flex-col gap-8 md:gap-10 mb-24">
          {subjects.map((subject, i) => (
            <motion.div
              key={subject.id}
              initial={{ opacity: 0, y: 48 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.7, delay: 0.15 + i * 0.1, ease: [0.25, 0.1, 0.25, 1] }}
              className="group grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center p-8 md:p-12 border border-transparent hover:border-ink/15 hover:shadow-[0_24px_60px_rgba(16,28,48,0.08)] transition-all duration-500"
              style={{ backgroundColor: subject.bg }}
            >
              {/* 名称与视觉 */}
              <div className="lg:col-span-4">
                <div className="flex items-baseline gap-4 mb-6">
                  <span className="label-mono" style={{ color: subject.color }}>
                    0{i + 1}
                  </span>
                  <h2
                    className="font-display text-4xl md:text-5xl font-semibold"
                    style={{ color: subject.color }}
                  >
                    {subject.name}
                  </h2>
                </div>
                <p className="font-accent italic text-ink/45 mb-6">{subject.en}</p>
                <div className="h-[120px] md:h-[140px] max-w-[280px]">
                  <subject.deco color={subject.color} />
                </div>
              </div>

              {/* 描述 */}
              <div className="lg:col-span-5">
                <p className="text-base md:text-lg text-ink/75 font-body leading-[1.9]">
                  {subject.description}
                </p>
              </div>

              {/* 能力点 */}
              <ul className="lg:col-span-3 flex flex-col gap-3.5">
                {subject.points.map((p) => (
                  <li key={p} className="flex items-start gap-3">
                    <Check size={16} className="mt-1 shrink-0" style={{ color: subject.color }} />
                    <span className="text-[15px] font-body text-ink/75">{p}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ))}
        </div>

        {/* 底部 CTA */}
        <div className="text-center border-t border-ink/10 pt-16">
          <p className="label-mono text-text-muted mb-4">And more</p>
          <h3 className="font-display text-3xl md:text-4xl font-semibold text-ink mb-6">
            生物、地理与更多学科，正在路上
          </h3>
          <ButtonLink to="/contact" variant="primary" size="md" withArrow>
            预约新学科体验
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}

export const Route = createFileRoute('/subjects')({
  component: SubjectsPage,
});
