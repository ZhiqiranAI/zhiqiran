import { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SectionHeader from '../components/SectionHeader';
import { DecoWen, DecoShu, DecoLi, DecoHua, DecoShi } from '../components/subject-decos';

gsap.registerPlugin(ScrollTrigger);

const subjects = [
  { id: 'wen', name: '知其文', en: 'Language', color: '#B45309', bg: '#faf3e8', description: '把阅读、写作和文本理解讲清楚。', deco: DecoWen },
  { id: 'shu', name: '知其数', en: 'Mathematics', color: '#2563EB', bg: '#eef3fd', description: '让推导过程看得见。', deco: DecoShu },
  { id: 'li', name: '知其理', en: 'Physics', color: '#0891B2', bg: '#e9f6f9', description: '把物理规律变成可视过程。', deco: DecoLi },
  { id: 'hua', name: '知其化', en: 'Chemistry', color: '#16A34A', bg: '#ecf7ef', description: '让反应和结构关系更直观。', deco: DecoHua },
  { id: 'shi', name: '知其史', en: 'History', color: '#CA8A04', bg: '#faf5e6', description: '把历史从记忆变成理解。', deco: DecoShi },
];

export default function SubjectMatrix() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const ctx = gsap.context(() => {
      const distance = Math.max(track.scrollWidth - window.innerWidth, 0);

      if (distance > 0) {
        gsap.to(track, {
          x: -distance,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: () => `+=${distance}`,
            scrub: 1,
            pin: true,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        });
      }
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="subjects"
      ref={sectionRef}
      className="relative h-screen w-full bg-paper grain overflow-hidden flex flex-col justify-center"
    >
      <div className="max-w-[1200px] mx-auto w-full section-padding pt-16 md:pt-10">
        <SectionHeader
          index="04"
          eyebrow="Subjects · 学科矩阵"
          title={
            <>
              不同学科，
              <br className="md:hidden" />
              拥有不同的<span className="text-brand-blue">表达方式</span>
            </>
          }
          className="mb-8 md:mb-10"
        />
      </div>

      <div className="relative h-[440px] md:h-[480px] w-full">
        <div
          ref={trackRef}
          className="absolute top-0 left-0 h-full flex items-stretch gap-5 md:gap-6 pl-5 md:pl-12 lg:pl-[120px] pr-5 md:pr-12 lg:pr-[120px]"
        >
          {subjects.map((subject, i) => (
            <div
              key={subject.id}
              className="group relative w-[290px] md:w-[380px] h-full flex flex-col justify-between p-7 md:p-9 overflow-hidden transition-transform duration-500 hover:-translate-y-2"
              style={{ backgroundColor: subject.bg }}
            >
              {/* 顶部索引行 */}
              <div className="flex items-center justify-between mb-6">
                <span className="label-mono" style={{ color: subject.color }}>
                  0{i + 1}
                </span>
                <span className="font-accent italic text-sm" style={{ color: `${subject.color}99` }}>
                  {subject.en}
                </span>
              </div>

              {/* 学科视觉 */}
              <div className="h-[130px] md:h-[150px] mb-6 transition-transform duration-500 group-hover:scale-[1.04]">
                <subject.deco color={subject.color} />
              </div>

              <div>
                <h3
                  className="font-display text-3xl md:text-[40px] font-semibold leading-tight mb-3"
                  style={{ color: subject.color }}
                >
                  {subject.name}
                </h3>
                <p className="text-sm md:text-[15px] text-ink/60 font-body leading-relaxed">
                  {subject.description}
                </p>
              </div>

              {/* 底部发丝线 */}
              <div
                className="absolute bottom-0 left-0 h-[3px] w-0 group-hover:w-full transition-all duration-500"
                style={{ backgroundColor: subject.color }}
              />
            </div>
          ))}

          {/* 末尾提示卡 */}
          <div className="w-[240px] md:w-[300px] h-full flex flex-col items-start justify-center p-7">
            <p className="font-display text-2xl md:text-3xl text-ink/70 font-semibold leading-snug mb-4">
              更多学科，
              <br />
              正在路上。
            </p>
            <p className="font-accent italic text-text-muted">More coming soon…</p>
          </div>
        </div>
      </div>

      <div className="max-w-[1200px] mx-auto w-full section-padding mt-8 hidden md:block">
        <p className="label-mono text-text-muted/70">Scroll ↓ 横向浏览学科</p>
      </div>
    </section>
  );
}
