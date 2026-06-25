import { useEffect, useMemo } from 'react'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { KeyRound, ShieldCheck } from 'lucide-react'

import { sanitizeRedirectPath } from '#/lib/auth'
import { useAuthStore } from '#/stores/auth-store'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: sanitizeRedirectPath(search.redirect),
    reason: typeof search.reason === 'string' ? search.reason : null,
  }),
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const search = Route.useSearch()
  const { session, status, error, login, refresh } = useAuthStore()

  useEffect(() => {
    if (status === 'idle') {
      void refresh()
    }
  }, [refresh, status])

  useEffect(() => {
    if (session?.authenticated) {
      void navigate({ to: search.redirect, replace: true })
    }
  }, [navigate, search.redirect, session?.authenticated])

  const reasonText = useMemo(() => {
    if (search.reason === 'callback') {
      return '统一认证已完成回跳，系统正在恢复会话并跳转到原始访问页面。'
    }

    if (search.reason === 'expired') {
      return '检测到会话已过期，请重新登录后继续。'
    }

    if (search.reason === 'auth') {
      return '当前页面需要登录后访问。'
    }

    if (search.reason === 'logout') {
      return '你已安全退出，可随时重新登录。'
    }

    return '当前页面已切换到 CloudBase 正式登录入口，登录成功后会自动恢复会话并跳回原访问页面。'
  }, [search.reason])

  async function handleLogin() {
    await login({ redirectTo: search.redirect })
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10 lg:px-10">
      <div className="grid w-full gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-[36px] border border-cyan-400/20 bg-white/5 p-8 shadow-2xl shadow-cyan-950/40 backdrop-blur md:p-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100">
            <ShieldCheck className="h-4 w-4" />
            P2-05 / P2-06 CloudBase 登录态适配
          </div>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white md:text-5xl">
            登录知其数工作台
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-300 md:text-lg">
            第二阶段先打通登录、登出、会话恢复、未登录拦截和回跳链路。当前页面不再创建本地伪会话，而是统一跳转到
            CloudBase 登录体系完成认证。
          </p>
          <div className="mt-6 rounded-[28px] border border-white/10 bg-slate-900/80 p-5">
            <p className="text-sm leading-6 text-slate-300">{reasonText}</p>
          </div>
        </section>

        <section className="rounded-[36px] border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-slate-950/40">
          <div className="flex items-center gap-3 text-cyan-100">
            <KeyRound className="h-5 w-5" />
            <span className="text-sm uppercase tracking-[0.3em]">
              CloudBase 登录
            </span>
          </div>

          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-white/10 bg-slate-950/70 px-4 py-4 text-sm leading-7 text-slate-300">
              登录将跳转到统一认证入口。完成登录后，系统会自动回到
              `知其数`工作台并恢复原始访问目标。
            </div>
            <button
              type="button"
              onClick={() => void handleLogin()}
              disabled={status === 'loading'}
              className="w-full rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {status === 'loading' ? '正在跳转登录...' : '前往 CloudBase 登录'}
            </button>

            {error ? <p className="text-sm text-rose-300">{error}</p> : null}
          </div>
        </section>
      </div>
    </main>
  )
}
