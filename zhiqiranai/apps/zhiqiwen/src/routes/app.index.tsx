import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/app/')({
  component: AppHomePage,
})

function AppHomePage() {
  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-white/80 p-8 shadow-[0_24px_80px_rgba(66,43,16,0.08)]">
      <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[color:var(--accent)]">
        Auth Ready
      </p>
      <h1 className="mt-4 text-4xl font-semibold">知其文工作台占位页</h1>
      <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
        当前已完成统一登录接入骨架。后续语文阅读、古诗文、作文辅导与语言运用页面可以直接挂在
        `/app/*` 下，并复用统一认证会话。
      </p>
      <div className="mt-8 flex flex-wrap gap-4">
        <a
          href="/api/auth/logout?returnTo=/"
          className="inline-flex rounded-full border border-[color:var(--border)] px-6 py-3 text-sm font-semibold"
        >
          退出登录
        </a>
        <a
          href="/"
          className="inline-flex rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-white"
        >
          返回站点首页
        </a>
      </div>
    </section>
  )
}
