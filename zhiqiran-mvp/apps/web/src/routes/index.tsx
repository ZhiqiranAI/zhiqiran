import { createFileRoute, Link } from '@tanstack/react-router'
import {
  ArrowRight,
  BookOpenText,
  BrainCircuit,
  CircuitBoard,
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
      title: '教学内容协议层',
      description: '知其然先把教学意图整理成结构化协议，再决定前端该呈现讲解、练习、图板还是总结模块。',
      points: ['回答不是散文而是可编排内容流', '课堂与笔记共用同一套协议底座', '不同学科可以在协议层复用能力'],
      icon: <CircuitBoard size={18} />,
    },
    {
      title: '教学组织引擎',
      description: '系统不是一次性吐出最终答案，而是按诊断、讲解、练习、反馈和调整去组织每一轮教学推进。',
      points: ['围绕教学阶段而不是页面分页推进', '讲解、任务、提示与图板可以同步联动', '支持边学边练边纠偏的互动节奏'],
      icon: <LayoutPanelTop size={18} />,
    },
    {
      title: '学科化表达接口',
      description: '知其然在统一工作台之上保留学科差异，让数学和语文都能按自己的教学方式展开，而不是共用一套空洞模板。',
      points: ['数学可接图板、脚本执行与结果校验', '语文可接依据定位、导图与表达整理', '统一框架下仍保留学科专业感'],
      icon: <Orbit size={18} />,
    },
  ]

  const workbenches: WorkbenchPanel[] = [
    {
      title: '知其数',
      route: '/workspace/shu',
      kicker: '数学工作台',
      description: '这是知其然在数学场景下的系统入口，负责把题目理解、图形直观、推导过程、验证反馈和复盘总结组织成可互动的课堂链路。',
      points: ['把图板能力纳入课堂而不是外挂展示', '把推导、验证与反馈放进同一流程', '适合需要图形直观与步骤演示的教学任务'],
      status: '数学教学链路已接通',
    },
    {
      title: '知其文',
      route: '/workspace/wen',
      kicker: '语文工作台',
      description: '这是知其然在语文场景下的系统入口，负责把任务理解、原文依据、分析过程、规范表达和方法迁移串成连续的学习过程。',
      points: ['把依据定位放进讲解过程而不是结果附录', '把导图整理与规范表达放进同一工作台', '适合阅读、古诗文、作文与语言运用场景'],
      status: '语文教学链路可用',
    },
  ]

  const flow = [
    {
      title: '接收题目与学习目标',
      description: '用户可以提交题目、知识点或课堂目标，系统先判断当前任务属于哪一种教学场景。',
    },
    {
      title: '生成结构化教学内容',
      description: 'Agent 不直接返回一整段答案，而是输出可分层解析的内容协议，包含讲解、任务、图板和提示。',
    },
    {
      title: '按协议装配工作台界面',
      description: '前端根据协议把内容渲染成课堂舞台、图形组件、互动题卡和笔记模块，而不是只显示文本。',
    },
    {
      title: '在课堂模式中推进互动',
      description: '系统围绕诊断、讲解、练习、评估和调整组织步骤，让每一轮反馈都能影响后续教学节奏。',
    },
    {
      title: '在笔记模式中沉淀结果',
      description: '同一份内容可以切换成更适合整理的笔记视图，把依据、方法和结构化结论沉淀下来。',
    },
  ]

  return (
    <main className="app-home-shell mx-auto w-full max-w-[1360px] px-4 pb-18 pt-6 lg:px-6 lg:pt-8">
      <section className="app-home-hero">
        <div className="app-home-hero-grid">
          <div className="app-home-hero-main">
            <p className="app-home-eyebrow">知其然 / 教学工作台 MVP</p>
            <h1 className="app-home-headline">
              把诊断、讲解、
              <br />
              练习与反馈
              <br />
              放进同一个工作台
            </h1>
            <p className="app-home-lead">
              知其然不是直接给出答案，而是按课堂模式与笔记模式组织教学流程，让题目诊断、过程讲解、互动练习、结果反馈和方法沉淀在同一个工作台里连续发生。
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
          </div>

          <aside className="app-home-hero-side">
            <section className="app-home-console">
              <div className="app-home-console-head">
                <p className="app-home-section-kicker">运行视图</p>
                <span className="app-home-status-chip">教学链路在线</span>
              </div>
              <div className="app-home-console-stack">
                {flow.map((step, index) => (
                  <div key={step.title} className="app-home-console-step">
                    <span className="app-home-console-index">0{index + 1}</span>
                    <div className="app-home-console-copy">
                      <strong>{step.title}</strong>
                      <span>{step.description}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </section>

      <section className="app-home-section">
        <div className="app-home-section-head">
          <div>
            <p className="app-home-section-kicker">系统做什么</p>
            <h2 className="app-home-section-title">知其然不是答题页，而是一套把教学过程组织起来的系统</h2>
          </div>
          <p className="app-home-section-copy">
            它的目标不是更快输出一个结论，而是把内容生成、课堂推进、学科表达和结果沉淀接进同一个工作台，让教学过程可以被看见、被调整、被复用。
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
            <p className="app-home-section-kicker">系统落点</p>
            <h2 className="app-home-section-title">知其然先搭统一底盘，再把教学能力落到不同学科工作台</h2>
          </div>
          <p className="app-home-section-copy">
            同一套系统同时服务知其数与知其文：共享协议、状态和工作台框架，但在数学与语文场景里分别落成不同的教学表达与交互重点。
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
            <p className="app-home-section-kicker">系统能力</p>
            <h2 className="app-home-section-title">知其然先把系统能力收口成统一引擎，再把教学过程接进同一个工作台</h2>
          </div>
          <p className="app-home-section-copy">
            这一层不再重复介绍学科工作台，而是直接说明系统如何支撑内容表达、流程控制与结果沉淀，让人快速理解教学过程为什么能持续运转。
          </p>
        </div>

        <div className="app-home-index-grid">
          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <BookOpenText size={18} />
              <h3>内容表达</h3>
            </div>
            <p>文本、图板、导图、依据定位和题目组件都能进入同一条教学内容流，前端负责把它们组织成可读、可讲、可切换的界面。</p>
          </article>

          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <Workflow size={18} />
              <h3>流程控制</h3>
            </div>
            <p>课堂模式支持阶段预览、主屏切换、任务推进和反馈回流，让教学过程不再依赖线性翻页，而能持续调整节奏。</p>
          </article>

          <article className="app-home-index-panel">
            <div className="app-home-index-head">
              <BrainCircuit size={18} />
              <h3>状态与沉淀</h3>
            </div>
            <p>系统会保留当前教学上下文、模式切换结果与结构化产出，让一次课堂不仅能完成互动，还能继续沉淀成可复盘的学习记录。</p>
          </article>
        </div>
      </section>
    </main>
  )
}
