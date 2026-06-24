import { Link, useLocation, useNavigate } from '@tanstack/react-router'
import { GraduationCap, LogOut, Plus, ShieldCheck } from 'lucide-react'
import { getCloudbasePublicConfig } from '@zhiqiran/cloudbase/public-config'

import { getRoleLabel, hasPermission } from '#/lib/auth'
import { useAuthStore } from '#/stores/auth-store'
import { useSessionStore } from '#/stores/session-store'

const navItems = [
  {
    label: '会话工作台',
    to: '/app/sessions',
    permission: 'workspace' as const,
    description: '题目输入、结构化讲解和追问入口',
  },
  {
    label: '资源沉淀',
    to: '/app/resources',
    permission: 'resources' as const,
    description: '题图、导出与动画资源的检索、回放与复用',
  },
  {
    label: '题型联调',
    to: '/app/questions',
    permission: 'workspace' as const,
    description: 'Question Playground 与消费工程作答链路联调入口',
  },
  {
    label: '平台治理',
    to: '/app/admin',
    permission: 'admin' as const,
    description: '模板、任务、资源和审计指标统一治理入口',
  },
]

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const cloudbaseReady = Boolean(getCloudbasePublicConfig())
  const { profile, session, logout } = useAuthStore()
  const { sessions, createSession, deleteSession } = useSessionStore()

  const role = profile?.role ?? session?.role ?? null

  async function handleLogout() {
    await logout()
    await navigate({
      to: '/login',
      search: { redirect: '/app/sessions', reason: 'logout' },
    })
  }

  async function handleCreateSession() {
    const sessionRecord = createSession({ title: '新的数学会话' })
    await navigate({
      to: '/app/sessions/$sessionId',
      params: { sessionId: sessionRecord.id },
    })
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-50">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-slate-950/85 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4 lg:px-8">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-300/30 bg-cyan-300/10 text-cyan-100">
              <GraduationCap className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-cyan-200">
                Zhiqishu
              </p>
              <h1 className="text-lg font-semibold text-white">
                TanStack SSR 正式版工程
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 text-sm text-slate-300">
            <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5">
              角色：{getRoleLabel(role)}
            </span>
            <span
              className={`rounded-full px-3 py-1.5 ${
                cloudbaseReady
                  ? 'border border-emerald-300/30 bg-emerald-300/10 text-emerald-100'
                  : 'border border-amber-300/30 bg-amber-300/10 text-amber-100'
              }`}
            >
              {cloudbaseReady ? 'CloudBase 统一认证' : 'CloudBase 配置缺失'}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-slate-100 transition hover:bg-white/10"
            >
              <LogOut className="h-4 w-4" />
              退出登录
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid min-h-[calc(100vh-81px)] max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:px-8">
        <aside className="space-y-6 rounded-[32px] border border-white/10 bg-white/5 p-5 backdrop-blur">
          <section className="rounded-[24px] border border-cyan-300/20 bg-cyan-300/10 p-4">
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-100">
              账号信息
            </p>
            <h2 className="mt-3 text-xl font-semibold text-white">
              {profile?.displayName ?? session?.displayName}
            </h2>
            <p className="mt-2 text-sm leading-6 text-cyan-50/90">
              {profile?.email ??
                session?.email ??
                '当前登录信息由统一认证会话提供。'}
            </p>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-200">导航</h3>
              <ShieldCheck className="h-4 w-4 text-cyan-300" />
            </div>
            <div className="space-y-2">
              {navItems.map((item) => {
                const enabled = hasPermission(role, item.permission)
                return enabled ? (
                  <Link
                    key={item.label}
                    to={item.to}
                    className="block rounded-2xl border border-white/10 px-4 py-3 transition hover:bg-white/10"
                    activeProps={{
                      className:
                        'block rounded-2xl border border-cyan-300/30 bg-cyan-300/10 px-4 py-3 text-cyan-100',
                    }}
                  >
                    <div className="text-sm font-medium text-white">
                      {item.label}
                    </div>
                    <div className="mt-1 text-xs leading-5 text-slate-300">
                      {item.description}
                    </div>
                  </Link>
                ) : (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-dashed border-white/10 px-4 py-3 text-slate-500"
                  >
                    <div className="text-sm font-medium">{item.label}</div>
                    <div className="mt-1 text-xs leading-5">
                      {item.description}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium text-slate-200">会话列表</h3>
              <button
                type="button"
                onClick={() => void handleCreateSession()}
                className="inline-flex items-center gap-2 rounded-full bg-cyan-300 px-3 py-2 text-xs font-medium text-slate-950 transition hover:bg-cyan-200"
              >
                <Plus className="h-3.5 w-3.5" />
                新建
              </button>
            </div>
            <div className="space-y-2">
              {sessions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-white/10 px-4 py-4 text-sm leading-6 text-slate-400">
                  还没有会话。点击“新建”后即可开始输入题目并进入正式版工作流。
                </div>
              ) : (
                sessions.map((item) => {
                  const active = location.pathname.includes(item.id)
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border px-4 py-3 ${
                        active
                          ? 'border-cyan-300/30 bg-cyan-300/10'
                          : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <Link
                          to="/app/sessions/$sessionId"
                          params={{ sessionId: item.id }}
                          className="min-w-0 flex-1"
                        >
                          <div className="truncate text-sm font-medium text-white">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs leading-5 text-slate-400">
                            {item.messages.length === 0
                              ? '尚未输入题目'
                              : `已记录 ${item.messages.length} 条消息`}
                          </div>
                        </Link>
                        <button
                          type="button"
                          onClick={() => deleteSession(item.id)}
                          className="text-xs text-slate-400 transition hover:text-rose-300"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </section>
        </aside>

        <main className="min-w-0 rounded-[32px] border border-white/10 bg-slate-900/70 p-5 shadow-2xl shadow-cyan-950/20 backdrop-blur lg:p-6">
          {children}
        </main>
      </div>
    </div>
  )
}
