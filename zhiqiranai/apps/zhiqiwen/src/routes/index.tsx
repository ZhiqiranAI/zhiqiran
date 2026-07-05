import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  component: IndexPage,
})

function IndexPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <section className="rounded-[32px] border border-[color:var(--border)] bg-white/70 p-8 shadow-[0_24px_80px_rgba(66,43,16,0.08)]">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-[color:var(--accent)]">
          Zhiqiwen
        </p>
        <h1 className="mt-4 text-5xl font-semibold">知其文统一登录接入骨架</h1>
        <p className="mt-4 max-w-2xl text-base leading-8 text-[color:var(--muted)]">
          当前站点用于承接知其文的统一认证接入。完成登录后，业务页面会直接消费
          `auth.zhiqiran.ai` 签发的根域会话。
        </p>
        <div className="mt-8 flex flex-wrap gap-4">
          <a
            href="/login?redirect=/app"
            className="inline-flex rounded-full bg-[color:var(--accent)] px-6 py-3 text-sm font-semibold text-white"
          >
            前往统一登录
          </a>
          <a
            href="/app"
            className="inline-flex rounded-full border border-[color:var(--border)] px-6 py-3 text-sm font-semibold"
          >
            尝试进入工作台
          </a>
        </div>
      </section>
    </main>
  )
}
