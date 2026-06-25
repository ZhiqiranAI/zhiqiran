import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'

import { hasPermission } from '#/lib/auth'
import { fetchRouteAuthSession } from '#/lib/auth-queries'
import { AnimationPlayer } from '#/components/animation-player'
import type {
  AnimationJobRecord,
  ResourceArchiveRecord,
  ResourceCategory,
} from '#/lib/zhiqishu-stage3'

export const Route = createFileRoute('/app/resources')({
  beforeLoad: async () => {
    const session = await fetchRouteAuthSession()
    if (!hasPermission(session.role, 'resources')) {
      throw redirect({ to: '/app/sessions' })
    }
  },
  component: ResourcesPage,
})

function ResourcesPage() {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'all' | ResourceCategory>('all')
  const [items, setItems] = useState<ResourceArchiveRecord[]>([])
  const [activeAnimation, setActiveAnimation] =
    useState<AnimationJobRecord | null>(null)
  const [searchAnimationJobId, setSearchAnimationJobId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') {
      return
    }

    setSearchAnimationJobId(
      new URLSearchParams(window.location.search).get('animationJobId') ?? '',
    )
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadResources() {
      setLoading(true)
      setError(null)

      try {
        const params = new URLSearchParams()
        if (query.trim()) {
          params.set('query', query.trim())
        }
        if (category !== 'all') {
          params.set('category', category)
        }

        const response = await fetch(
          `/api/zhiqishu/resources?${params.toString()}`,
          {
            credentials: 'include',
          },
        )
        if (!response.ok) {
          throw new Error('资源列表加载失败。')
        }

        const payload = (await response.json()) as {
          items?: ResourceArchiveRecord[]
        }

        if (!cancelled) {
          setItems(Array.isArray(payload.items) ? payload.items : [])
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : '资源列表加载失败。',
          )
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void loadResources()

    return () => {
      cancelled = true
    }
  }, [category, query])

  useEffect(() => {
    if (!searchAnimationJobId) {
      return
    }

    let cancelled = false

    void fetch(`/api/zhiqishu/animations/jobs/${searchAnimationJobId}`, {
      credentials: 'include',
    })
      .then((response) => {
        if (!response.ok) {
          throw new Error('动画任务加载失败。')
        }

        return response.json() as Promise<AnimationJobRecord>
      })
      .then((payload) => {
        if (!cancelled) {
          setActiveAnimation(payload)
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [searchAnimationJobId])

  const groupedCounts = useMemo(() => {
    return {
      all: items.length,
      question_image: items.filter((item) => item.category === 'question_image')
        .length,
      export: items.filter((item) => item.category === 'export').length,
      animation: items.filter((item) => item.category === 'animation').length,
      share: items.filter((item) => item.category === 'share').length,
    }
  }, [items])

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-white/10 bg-white/5 p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-cyan-200">
          P3-13
        </p>
        <h2 className="mt-2 text-3xl font-semibold text-white">
          资源归档与复用
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
          统一查看题图、导出产物和动画回放资源，支持分类检索、详情查看与复用入口。
        </p>
      </section>

      <section className="grid gap-4 rounded-[28px] border border-white/10 bg-slate-950/40 p-5 lg:grid-cols-[1fr_auto]">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索标题、摘要、关键词"
          className="rounded-full border border-white/10 bg-slate-950 px-4 py-3 text-sm text-white outline-none"
        />
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['all', `全部 ${groupedCounts.all}`],
              ['question_image', `题图 ${groupedCounts.question_image}`],
              ['export', `导出 ${groupedCounts.export}`],
              ['animation', `动画 ${groupedCounts.animation}`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setCategory(value)}
              className={`rounded-full border px-4 py-2 text-sm transition ${
                category === value
                  ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-100'
                  : 'border-white/10 text-slate-200 hover:bg-white/5'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {activeAnimation ? <AnimationPlayer job={activeAnimation} /> : null}

      <section className="space-y-3">
        {loading ? (
          <div className="rounded-[28px] border border-dashed border-white/10 px-6 py-10 text-sm text-slate-400">
            正在加载资源列表...
          </div>
        ) : error ? (
          <div className="rounded-[28px] border border-rose-300/20 bg-rose-300/10 px-6 py-10 text-sm text-rose-100">
            {error}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[28px] border border-dashed border-white/10 px-6 py-10 text-sm text-slate-400">
            当前筛选条件下还没有资源。
          </div>
        ) : (
          items.map((item) => (
            <article
              key={item.id}
              className="rounded-[28px] border border-white/10 bg-white/5 p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs uppercase tracking-[0.25em] text-cyan-200">
                    {item.category}
                  </div>
                  <h3 className="mt-2 text-xl font-medium text-white">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-slate-300">
                    {item.summary}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    {new Date(item.createdAt).toLocaleString('zh-CN')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {item.fileUrl ? (
                    <a
                      href={item.fileUrl}
                      className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                    >
                      查看文件
                    </a>
                  ) : null}
                  {item.shareUrl ? (
                    <a
                      href={item.shareUrl}
                      className="rounded-full border border-cyan-300/30 px-4 py-2 text-sm text-cyan-100 transition hover:bg-cyan-300/10"
                    >
                      打开分享页
                    </a>
                  ) : null}
                  {item.replayUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        void fetch(
                          `/api/zhiqishu/animations/jobs/${String(item.metadata.animationJobId ?? item.id.replace('animation_', ''))}`,
                          {
                            credentials: 'include',
                          },
                        )
                          .then((response) => response.json())
                          .then((payload: AnimationJobRecord) =>
                            setActiveAnimation(payload),
                          )
                          .catch(() => undefined)
                      }
                      className="rounded-full border border-amber-300/30 px-4 py-2 text-sm text-amber-100 transition hover:bg-amber-300/10"
                    >
                      回放动画
                    </button>
                  ) : null}
                  {item.sessionId ? (
                    <a
                      href={`/app/sessions/${item.sessionId}`}
                      className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
                    >
                      复用到会话
                    </a>
                  ) : null}
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </div>
  )
}
