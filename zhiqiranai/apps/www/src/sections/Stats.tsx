'use client';

import { useRef, useEffect, useState } from 'react';
import { useInView } from 'framer-motion';

const stats = [
  { value: 92, suffix: '%', label: '讲解理解率', note: '用户调研中认为「真的听懂了」' },
  { value: 5, suffix: '科', label: '学科覆盖', note: '文 · 数 · 理 · 化 · 史' },
  { value: 4, suffix: '种', label: '内容模态', note: '文本 · 公式 · 图形 · 视频' },
  { value: 6, suffix: '步', label: '教学闭环', note: '从问题到沉淀的完整链路' },
];

function CountUp({ target, suffix, start }: { target: number; suffix: string; start: boolean }) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!start) return;
    let frame = 0;
    const total = 50;
    const timer = setInterval(() => {
      frame += 1;
      const progress = frame / total;
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * Math.min(eased, 1)));
      if (frame >= total) clearInterval(timer);
    }, 28);
    return () => clearInterval(timer);
  }, [start, target]);

  return (
    <span className="font-display text-5xl md:text-6xl font-semibold text-white tabular-nums">
      {value}
      <span className="text-[#7fb3d5] text-3xl md:text-4xl ml-1">{suffix}</span>
    </span>
  );
}

export default function Stats() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: '-100px' });

  return (
    <section ref={ref} className="relative w-full bg-ink grain py-20 md:py-28">
      <div className="max-w-[1200px] mx-auto section-padding">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-12 gap-x-8">
          {stats.map((stat, i) => (
            <div
              key={stat.label}
              className={`relative pl-6 md:pl-8 ${
                i > 0 ? 'lg:border-l lg:border-white/10' : ''
              }`}
            >
              <CountUp target={stat.value} suffix={stat.suffix} start={isInView} />
              <p className="font-display text-lg text-white/85 mt-3 mb-1.5">{stat.label}</p>
              <p className="text-xs md:text-[13px] font-body text-white/45 leading-relaxed">
                {stat.note}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
