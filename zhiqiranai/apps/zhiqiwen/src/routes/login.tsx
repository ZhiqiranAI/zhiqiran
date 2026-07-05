import { createFileRoute } from '@tanstack/react-router'

import { sanitizeRedirectPath } from '#/lib/auth'

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>) => ({
    redirect: sanitizeRedirectPath(search.redirect),
    reason: typeof search.reason === 'string' ? search.reason : null,
  }),
  component: LoginPage,
})

function LoginPage() {
  const search = Route.useSearch()
  const href = `/api/auth/login?returnTo=${encodeURIComponent(search.redirect)}`

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl items-center px-6 py-12">
      <section className="w-full rounded-[32px] border border-[color:var(--border)] bg-white/75 p-8 shadow-[0_24px_80px_rgba(66,43,16,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[color:var(--accent)]">
          统一认证登录
        </p>
        <h1 className="mt-4 text-4xl font-semibold">登录知其文工作台</h1>
        <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
          当前页面已接入 `auth.zhiqiran.ai`。完成认证后，系统会自动跳回知其文并恢复原始访问目标。
        </p>
        {search.reason ? (
          <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            当前原因：{search.reason}
          </p>
        ) : null}
        <div className="mt-8 flex flex-wrap gap-4">
          <a
            href={href}
            className="inline-flex rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-white"
          >
            前往统一认证中心
          </a>
          <a
            href="/"
            className="inline-flex rounded-full border border-[color:var(--border)] px-6 py-3 text-sm font-semibold"
          >
            返回首页
          </a>
        </div>
      </section>
    </main>
  )
}
