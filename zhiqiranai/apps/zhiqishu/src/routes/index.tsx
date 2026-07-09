import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  Blocks,
  Command,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { formatChinaDate, formatInteger } from '@zhiqiran/utils/format'
import type { AuthenticatedUser } from '@zhiqiran/types/auth'

export const Route = createFileRoute('/')({ component: Home })

const workspaceOwner: AuthenticatedUser = {
  id: 'starter-owner',
  username: 'owner',
  email: 'owner@zhiqiran.ai',
  phone: null,
  displayName: 'EduCraft Starter',
}

const sharedPackages = [
  '@zhiqiran/utils',
  '@zhiqiran/types',
  '@zhiqiran/auth',
  '@zhiqiran/platform',
  '@zhiqiran/db',
] as const

function Home() {
  const commands = [
    'pnpm install',
    'pnpm --filter zhiqishu dev',
    'pnpm --filter zhiqishu build',
  ]

  const capabilityStats = [
    {
      label: '已直连共享包',
      value: formatInteger(sharedPackages.length),
    },
    {
      label: '建议更新时间',
      value: formatChinaDate('2026-06-07T00:00:00.000Z'),
    },
  ]

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col gap-10 px-6 py-10 lg:px-10">
      <section className="grid gap-6 rounded-[32px] border border-cyan-400/20 bg-white/5 p-8 shadow-2xl shadow-cyan-950/40 backdrop-blur md:p-10 lg:grid-cols-[1.3fr_0.9fr]">
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100">
            <Sparkles className="h-4 w-4" />
            TanStack Start 已接入 zhiqiranai monorepo
          </div>
          <div className="space-y-4">
            <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-white md:text-5xl">
              zhiqishu
            </h1>
            <p className="max-w-2xl text-base leading-7 text-slate-300 md:text-lg">
              一个放在{' '}
              <code className="rounded bg-white/10 px-2 py-1 text-cyan-100">
                apps/zhiqishu
              </code>{' '}
              下的 TanStack 应用骨架，已具备文件路由、Vite
              开发链路，并已直接接入共享包而不经过 core 中转。
            </p>
            <div className="flex flex-wrap gap-3 text-sm text-slate-300">
              <span className="rounded-full border border-white/10 bg-white/5 px-4 py-2">
                当前维护人：{workspaceOwner.displayName}
              </span>
              {capabilityStats.map((item) => (
                <span
                  key={item.label}
                  className="rounded-full border border-cyan-300/20 bg-cyan-300/10 px-4 py-2 text-cyan-100"
                >
                  {item.label}：{item.value}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/app/sessions"
              className="inline-flex items-center gap-2 rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-200"
            >
              进入会话工作台
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              search={{
                redirect: '/app/sessions',
                reason: null,
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/10"
            >
              打开登录入口
            </Link>
          </div>
        </div>

        <div className="rounded-[28px] border border-white/10 bg-slate-900/80 p-6">
          <div className="mb-5 flex items-center gap-3 text-sm text-slate-300">
            <Blocks className="h-4 w-4 text-cyan-300" />
            当前基础能力
          </div>
          <ul className="space-y-3 text-sm text-slate-200">
            <li className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              React + TypeScript + TanStack Start
            </li>
            <li className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              文件路由与 Nitro 部署适配
            </li>
            <li className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              已纳入 pnpm workspace 与 Turborepo
            </li>
            <li className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              直接依赖 {sharedPackages.join(' / ')}
            </li>
            <li className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              已具备登录态恢复、路由守卫和会话工作台骨架
            </li>
          </ul>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1fr_1fr_1fr]">
        <article className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center gap-3 text-sm text-slate-300">
            <Command className="h-4 w-4 text-cyan-300" />
            常用命令
          </div>
          <div className="space-y-3">
            {commands.map((command) => (
              <div
                key={command}
                className="rounded-2xl border border-white/10 bg-slate-950/80 px-4 py-3 font-mono text-sm text-cyan-100"
              >
                {command}
              </div>
            ))}
          </div>
        </article>

        <article className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6">
          <h2 className="mb-4 text-lg font-medium text-white">下一步建议</h2>
          <ul className="space-y-3 text-sm leading-6 text-slate-300">
            <li>继续把 ask / stream、资源、导出和动画接口接到正式服务层。</li>
            <li>将本地会话 store 平滑替换为数据库与 SSE 主链路。</li>
            <li>补齐 block renderer、上传链路和资源沉淀页面。</li>
          </ul>
        </article>

        <article className="rounded-[28px] border border-white/10 bg-slate-900/70 p-6">
          <div className="mb-4 flex items-center gap-3 text-sm text-slate-300">
            <ShieldCheck className="h-4 w-4 text-cyan-300" />
            第二阶段成果
          </div>
          <ul className="space-y-3 text-sm leading-6 text-slate-300">
            <li>P2-01：根布局、错误边界、登录页和工作台路由已可运行。</li>
            <li>P2-05~P2-08：登录、登出、会话恢复、角色边界已完成首版。</li>
            <li>P2-09~P2-10：会话列表、详情和题目输入区已可交互。</li>
          </ul>
        </article>
      </section>
    </main>
  )
}
