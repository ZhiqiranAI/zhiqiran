import { createFileRoute, Link } from '@tanstack/react-router'
import {
  BookOpenText,
  BrainCircuit,
  Compass,
  Languages,
  Orbit,
  Workflow,
  PencilRuler,
} from 'lucide-react'
import type { ReactNode } from 'react'

export const Route = createFileRoute('/')({
  component: HomePage,
})

type CapabilityCard = {
  title: string
  description: string
  icon: ReactNode
}

type MatrixColumn = {
  title: string
  items: string[]
  icon: ReactNode
  tint: string
}

function HomePage() {
  const capabilityCards: CapabilityCard[] = [
    {
      title: '多模态文本',
      description: '让文字、图形、导图和依据定位在同一条教学内容流中自然穿插。',
      icon: <BookOpenText size={18} />,
    },
    {
      title: '交互式',
      description: '通过步骤脚本驱动逐步讲解，不只是一次性把结果扔出来。',
      icon: <PencilRuler size={18} />,
    },
    {
      title: '知其数',
      description: 'GeoGebra 不只是渲染器，还承担脚本生成、执行校验与自动修复。',
      icon: <BrainCircuit size={18} />,
    },
    {
      title: '知其文',
      description: 'Mermaid 承载结构导图，依据定位与规范答案一起构成语文内容流。',
      icon: <Languages size={18} />,
    },
  ]

  const matrixColumns: MatrixColumn[] = [
    {
      title: '形式',
      items: ['多模态文本', '交互式', '视频（预留）'],
      icon: <BookOpenText size={18} />,
      tint: 'from-emerald-50 to-white',
    },
    {
      title: '组件',
      items: ['定位', '技术路线', '建设内容'],
      icon: <Compass size={18} />,
      tint: 'from-amber-50 to-white',
    },
    {
      title: '功能',
      items: ['对话', '解题', '课程'],
      icon: <Workflow size={18} />,
      tint: 'from-violet-50 to-white',
    },
  ]

  return (
    <main className="mx-auto w-full max-w-[1320px] px-4 pb-20 pt-8 lg:px-6">
      <section
        className="grid gap-6 rounded-[40px] border border-white/18 px-6 py-10 shadow-[0_36px_120px_rgba(17,24,39,0.24)] lg:grid-cols-[1.2fr_0.8fr] lg:px-10"
        style={{ background: 'var(--bg-hero)' }}
      >
        <div>
          <p className="app-home-hero-label text-xs font-semibold tracking-[0.28em] uppercase">知其然 · 见其所以然</p>
          <h1
            data-display="true"
            className="app-home-hero-title mt-4 text-4xl font-semibold tracking-tight lg:text-6xl"
          >
            把答案讲明白的
            <br />
            多模态 AI 教育工作台
          </h1>
          <p className="app-home-hero-body mt-5 max-w-3xl text-sm leading-8 lg:text-base">
            本轮 MVP 不再只验证“能讲”，而是验证“会组织内容、会穿插图形、会校验脚本、会自动修复”。核心验收集中在知其数与知其文两条主链路。
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/workspace/shu"
              className="rounded-full border border-white/30 bg-[#fcfaf5] px-5 py-3 text-sm font-semibold !text-[#16324F] no-underline shadow-[0_14px_30px_rgba(255,255,255,0.14)]"
            >
              进入知其数
            </Link>
            <Link
              to="/workspace/wen"
              className="rounded-full border border-white/28 bg-[#17324d] px-5 py-3 text-sm font-semibold !text-white no-underline shadow-[0_12px_24px_rgba(8,18,30,0.18)]"
            >
              进入知其文
            </Link>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              ['内容混排', 'AI 输出 items JSON，前端按顺序渲染'],
              ['GeoGebra Skill', '脚本真实执行，失败自动修复'],
              ['教学工作台', '输入、内容流、可视化三者联动'],
            ].map(([label, text]) => (
              <div key={label} className="app-home-hero-card rounded-[22px] px-4 py-4">
                <p className="app-home-hero-label text-xs font-semibold tracking-[0.22em] uppercase">{label}</p>
                <p className="app-home-hero-body mt-2 text-sm leading-7">{text}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="grid gap-4">
          <article className="app-home-hero-card rounded-[28px] p-5">
            <div className="app-home-hero-label flex items-center gap-2">
              <Orbit size={18} />
              <p className="text-xs font-semibold tracking-[0.22em] uppercase">内容流示意</p>
            </div>
            <div className="mt-4 space-y-3">
              <div className="rounded-[20px] border border-white/10 bg-black/10 px-4 py-3 text-sm text-white/92">1. 题目理解</div>
              <div className="rounded-[20px] border border-cyan-100/14 bg-cyan-100/10 px-4 py-3 text-sm text-white/96">2. GeoGebra 图形穿插出现</div>
              <div className="rounded-[20px] border border-white/10 bg-black/10 px-4 py-3 text-sm text-white/92">3. 分步推导</div>
              <div className="rounded-[20px] border border-amber-100/14 bg-amber-100/10 px-4 py-3 text-sm text-white/96">4. 交互式步骤 / 导图 / 依据定位</div>
            </div>
          </article>

          <div className="grid gap-4 sm:grid-cols-2">
            {capabilityCards.map((card) => (
              <article key={card.title} className="app-home-hero-card rounded-[26px] p-5">
                <div className="app-home-hero-label inline-flex rounded-2xl bg-white/12 p-2">{card.icon}</div>
                <h2 className="app-home-hero-title mt-4 text-lg font-semibold">{card.title}</h2>
                <p className="app-home-hero-body mt-2 text-sm leading-7">{card.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {matrixColumns.map((column) => (
          <section
            key={column.title}
            className={`app-shell-surface rounded-[30px] bg-gradient-to-br ${column.tint} p-5`}
          >
            <div className="inline-flex rounded-2xl bg-[var(--accent-soft)] p-2 text-[var(--accent-strong)]">{column.icon}</div>
            <h2 className="mt-4 text-2xl font-semibold text-[var(--text-primary)]">{column.title}</h2>
            <div className="mt-4 space-y-3">
              {column.items.map((item) => (
                <article
                  key={item}
                  className="rounded-[20px] border border-[var(--line-soft)] bg-[color:var(--surface-elevated)] px-4 py-3"
                >
                  <h3 className="text-base font-semibold text-[var(--text-primary)]">{item}</h3>
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>

      <section className="mt-8 grid gap-4 lg:grid-cols-2">
        <article className="app-shell-surface rounded-[30px] p-6">
          <p className="text-xs font-semibold tracking-[0.24em] text-[var(--text-tertiary)] uppercase">知其数</p>
          <h2 data-display="true" className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            看得见推导，学得会方法
          </h2>
          <p className="mt-3 text-sm leading-8 text-[var(--text-secondary)]">
            数学工作台围绕“题目理解、图形直观、分步推导、结果验证、复盘总结”组织内容，并且支持 GeoGebra 脚本真实执行与自动修复。
          </p>
          <Link
            to="/workspace/shu"
            className="app-primary-button mt-5 inline-flex rounded-full px-4 py-3 text-sm font-semibold no-underline"
          >
            立即体验知其数
          </Link>
        </article>

        <article className="app-shell-surface rounded-[30px] p-6">
          <p className="text-xs font-semibold tracking-[0.24em] text-[var(--text-tertiary)] uppercase">知其文</p>
          <h2 data-display="true" className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">
            读得懂、讲得清、写得出
          </h2>
          <p className="mt-3 text-sm leading-8 text-[var(--text-secondary)]">
            语文工作台围绕“任务理解、原文依据、分析过程、规范答案、方法迁移”组织内容，并允许依据定位与 Mermaid 导图穿插出现。
          </p>
          <Link
            to="/workspace/wen"
            className="app-primary-button mt-5 inline-flex rounded-full px-4 py-3 text-sm font-semibold no-underline"
          >
            立即体验知其文
          </Link>
        </article>
      </section>
    </main>
  )
}
