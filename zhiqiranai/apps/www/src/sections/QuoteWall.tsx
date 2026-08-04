'use client';

import { motion } from 'framer-motion';

const rowA = [
  { text: '原来函数图像是这么长出来的', role: '初三学生' },
  { text: '第一次看懂了电子转移', role: '高二学生' },
  { text: '比参考答案讲得还细', role: '家长' },
  { text: '孩子开始主动问为什么', role: '家长' },
  { text: '推导过程终于能讲清楚了', role: '数学老师' },
];

const rowB = [
  { text: '知其然 · 见其所以然', role: '' },
  { text: '让理解过程被看见', role: '' },
  { text: '不是答案机器，是课堂', role: '' },
  { text: '每一步，都有依据', role: '' },
  { text: 'Teaching, not telling', role: '' },
];

function QuoteChip({ text, role }: { text: string; role: string }) {
  return (
    <div className="flex items-center gap-4 border border-ink/12 bg-white px-7 py-5 mx-3 shrink-0 hover:border-brand-blue/50 transition-colors duration-300">
      <p className="font-display text-lg md:text-xl text-ink whitespace-nowrap">“{text}”</p>
      {role && (
        <span className="label-mono text-text-muted whitespace-nowrap">— {role}</span>
      )}
    </div>
  );
}

export default function QuoteWall() {
  return (
    <section className="relative w-full bg-paper grain py-24 md:py-32 overflow-hidden">
      <div className="max-w-[1200px] mx-auto section-padding mb-14 text-center">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <div className="flex items-center justify-center gap-4 mb-5">
            <span className="label-mono text-brand-blue">Voices</span>
            <span className="h-px w-10 bg-ink/20" />
            <span className="label-mono text-text-muted">他们的声音</span>
          </div>
          <h2 className="font-display font-semibold text-ink text-3xl md:text-[44px] leading-tight">
            「听懂」是一种<span className="text-brand-blue">真实的感受</span>
          </h2>
        </motion.div>
      </div>

      {/* 双向跑马 */}
      <div className="relative flex flex-col gap-5">
        <div className="overflow-hidden">
          <div className="animate-marquee flex w-max">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex">
                {rowA.map((q, i) => (
                  <QuoteChip key={`${dup}-${i}`} {...q} />
                ))}
              </div>
            ))}
          </div>
        </div>
        <div className="overflow-hidden">
          <div
            className="animate-marquee flex w-max"
            style={{ animationDirection: 'reverse', animationDuration: '44s' }}
          >
            {[0, 1].map((dup) => (
              <div key={dup} className="flex">
                {rowB.map((q, i) => (
                  <QuoteChip key={`${dup}-${i}`} {...q} />
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* 两侧渐隐 */}
        <div className="absolute inset-y-0 left-0 w-24 md:w-40 bg-gradient-to-r from-paper to-transparent pointer-events-none" />
        <div className="absolute inset-y-0 right-0 w-24 md:w-40 bg-gradient-to-l from-paper to-transparent pointer-events-none" />
      </div>
    </section>
  );
}
