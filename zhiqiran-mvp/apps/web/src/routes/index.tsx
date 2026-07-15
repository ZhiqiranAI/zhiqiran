import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BookOpenText,
  BrainCircuit,
  CheckCircle2,
  CircuitBoard,
  Languages,
  LayoutPanelTop,
  Orbit,
  Workflow,
} from 'lucide-react'
import type { ReactNode } from 'react'

export const Route = createFileRoute('/')({
  component: HomePage,
})

type SystemBlock = {
  title: string
  description: string
  points: string[]
  icon: ReactNode
}

type WorkbenchPanel = {
  title: string
  route: '/workspace/shu' | '/workspace/wen'
  kicker: string
  description: string
  points: string[]
  status: string
}

function HomePage() {
  const systemBlocks: SystemBlock[] = [
    {
      title: '结构化内容协议',
      description: '不是一段松散回答，而是一条可以被前端编排、切换、沉淀的教学内容流。',
      points: ['按 item 顺序渲染', '支持课堂 / 笔记 / 视频形态', '可复用到不同学科工作台'],
      icon: <CircuitBoard size={18} />,
    },
    {
      title: '课堂控制台',
      description: '围绕阶段、讲解、图板、任务和提示进行即时切换，不再按页翻完再进入下一页。',
      points: ['课堂模式聚焦推进', '讲解与任务同屏联动', '适合边讲边看边练'],
      icon: <LayoutPanelTop size={18} />,
    },
    {
      title: '学科专用能力',
      description: '知其数和知其文共用一套骨架，但都保留各自最关键的学科表现方式。',
      points: ['数学支持图板与校验', '语文支持依据定位与导图', '同一工作台内统一操作心智'],
      icon: <Orbit size={18} />,
    },
  ]

  const workbenches: WorkbenchPanel[] = [
    {
      title: '知其数',
      route: '/workspace/shu',
      kicker: '数学工作台',
      description: '围绕题目理解、图形直观、分步推导、结果验证和复盘总结组织课堂流程。',
      points: ['GeoGebra 脚本真实执行', '图板和题目组件联动', '课堂模式支持阶段切换'],
      status: '图板与课堂联动已接通',
    },
    {
      title: '知其文',
      route: '/workspace/wen',
      kicker: '语文工作台',
      description: '围绕任务理解、原文依据、分析过程、规范答案和方法迁移组织内容表达。',
      points: ['原文依据可定位', 'Mermaid 导图穿插输出', '规范表达与方法总结同行'],
      status: '依据定位与导图链路可用',
    },
  ]

  const flow = [
    '输入问题或课堂目标',
    'Agent 生成结构化响应',
    '前端按内容协议分层渲染',
    '课堂、图板、任务与笔记互相联动',
  ]

  const facts = [
    ['主工作台', '2 条'],
    ['内容协议', '多 item 流'],
    ['课堂模式', '阶段化控制'],
    ['自研组件', '持续接入'],
  ]

  return (
    <main className="app-home-shell mx-auto w-full max-w-[1360px] px-4 pb-18 pt-6 lg:px-6 lg:pt-8">
      <section className="app-home-hero">
        <div className="app-home-hero-grid">
          <div className="app-home-hero-main">
            <p className="app-home-eyebrow">知其然 / 教学工作台 MVP</p>
            <h1 className="app-home-headline">
              把解题过程、
              <br />
              原文依据和课堂推进
              <br />
              收进同一个工作台
            </h1>
            <p className="app-home-lead">
              这不是一个只会输出答案的 AI 首页。知其然把教学内容拆成结构化协议，再在工作台里组织成可讲解、可切换、可追踪的学习过程。
            </p>

            <div className="app-home-action-row">
              <Link to="/workspace/shu" className="app-home-primary-link">
                进入知其数
                <ArrowRight size={16} />
              </Link>
              <Link to="/workspace/wen" className="app-home-secondary-link">
                进入知其文
              </Link>
            </div>

            <div className="app-home-fact-grid">
              {facts.map(([label, value]) => (
                <article key={label} className="app-home-fact-card">
                  <p className="app-home-fact-label">{label}</p>
                  <p className="app-home-fact-value">{value}</p>
                </article>
              ))}
            </div>
          </div>

          <aside className="app-home-hero-side">
            <section className="app-home-console">
              <div className="app-home-console-head">
                <p className="app-home-section-kicker">运行视图</p>
                <span className="app-home-status-chip">系统在线</span>
              </div>
              <div className="app-home-console-stack">
                {flow.map((step, index) => (
                  <div key={step} className="app-home-console-step">
                    <span className="app-home-console-index">0{index + 1}</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="app-home-note-panel">
              <p className="app-home-section-kicker">当前重点</p>
              <div className="app-home-note-list">
                <div className="app-home-note-item">
                  <CheckCircle2 size={16} />
                  <span>课堂模式已改为更灵活的舞台结构</span>
                </div>
                <div className="app-home-note-item">
                  <CheckCircle2 size={16} />
                  <span>本地组件包改为源码直连，开发态不再依赖 dist 产物</span>
                </div>
                <div className="app-home-note-item">
                  <CheckCircle2 size={16} />
                  <span>首页表达改为系统级入口，而不是 AI 落地页模板</span>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </section>

      <section className="app-home-section">
        <div className="app-home-section-head">
          <div>
            <p className="app-home-section-kicker">系统构成</p>
            <h2 className="app-home-section-title">前端不是在接一段话，而是在接一套教学协议</h2>
          </div>
          <p className="app-home-section-copy">
            首页不再强调抽象口号，而直接把系统的骨架露出来，让用户一眼知道这套产品到底怎么工作。
          </p>
        </div>

        <div className="app-home-block-grid">
          {systemBlocks.map((block) => (
            <article key={block.title} className="app-home-block">
              <div className="app-home-block-icon">{block.icon}</div>
              <h3 className="app-home-block-title">{block.title}</h3>
              <p className="app-home-block-copy">{block.description}</p>
              <div className="app-home-block-points">
                {block.points.map((point) => (
                  <div key={point} className="app-home-inline-point">
                    {point}
                  </div>
                ))}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="app-home-section">
        <div className="app-home-section-head">
          <div>
            <p className="app-home-section-kicker">双工作台</p>
            <h2 className="app-home-section-title">同一套底盘，两种完全不同的教学表达</h2>
          </div>
          <p className="app-home-section-copy">
            知其数和知其文共用结构化内容流与工作台骨架，但在图板、依据、任务和总结方式上保持各自的专业感。
          </p>
        </div>

        <div className="app-home-workbench-grid">
          {workbenches.map((panel) => (
            <article key={panel.title} className="app-home-workbench">
              <div className="app-home-workbench-top">
                <div>
                  <p className="app-home-workbench-kicker">{panel.kicker}</p>
                  <h3 className="app-home-workbench-title">{panel.title}</h3>
                </div>
                <span className="app-home-status-chip">{panel.status}</span>
              </div>
              <p className="app-home-workbench-copy">{panel.description}</p>
              <div className="app-home-workbench-points">
                {panel.points.map((point) => (
                  <div key={point} className="app-home-rail-point">
                    {point}
                  </div>
                ))}
              </div>
              <Link to={panel.route} className="app-home-text-link">
                打开工作台
                <ArrowRight size={15} />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="app-home-section">
        <div className="app-home-section-head">
          <div>
            <p className="app-home-section-kicker">能力索引</p>
            <h2 className="app-home-section-title">当前首页只保留真正能支撑产品判断的信息</h2>
          </div>
        </div>

        <div className="app-home-index-grid">
          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <BookOpenText size={18} />
              <h3>内容表达</h3>
            </div>
            <p>文本、图板、导图、依据定位和题目组件都可以进入同一条内容流。</p>
          </article>

          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <Workflow size={18} />
              <h3>流程控制</h3>
            </div>
            <p>课堂模式支持阶段预览、主屏切换和任务推进，不再依赖线性翻页。</p>
          </article>

          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <BrainCircuit size={18} />
              <h3>知其数</h3>
            </div>
            <p>围绕数学图形与推导展开，重点在图板、GeoGebra 校验和结构化讲解。</p>
          </article>

          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <Languages size={18} />
              <h3>知其文</h3>
            </div>
            <p>围绕文本理解与规范表达展开，重点在依据定位、导图和方法迁移。</p>
          </article>
        </div>
      </section>
    </main>
  )
}
