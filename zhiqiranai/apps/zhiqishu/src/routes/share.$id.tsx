import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import type { ShareResponsePayload } from '#/lib/zhiqishu-stage3'

export const Route = createFileRoute('/share/$id')({
  component: SharePage,
})

function SharePage() {
  const { id } = Route.useParams()
  const [payload, setPayload] = useState<ShareResponsePayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void fetch(`/api/zhiqishu/share/${id}`, {
      credentials: 'include',
    })
      .then(async (response) => {
        if (!response.ok) {
          const content = (await response.json().catch(() => null)) as {
            message?: string
          } | null
          throw new Error(content?.message || '分享页加载失败。')
        }

        return response.json() as Promise<ShareResponsePayload>
      })
      .then((content) => {
        if (!cancelled) {
          setPayload(content)
        }
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error ? loadError.message : '分享页加载失败。',
          )
        }
      })

    return () => {
      cancelled = true
    }
  }, [id])

  if (error) {
    return (
      <div className="mx-auto flex min-h-screen max-w-4xl items-center px-6 py-10">
        <div className="w-full rounded-[32px] border border-rose-300/20 bg-rose-300/10 p-8">
          <p className="text-sm uppercase tracking-[0.3em] text-rose-100">
            Share
          </p>
          <h1 className="mt-4 text-3xl font-semibold text-white">
            无法查看分享
          </h1>
          <p className="mt-3 text-sm leading-7 text-rose-50/90">{error}</p>
          <div className="mt-6 flex gap-3">
            <Link
              to="/login"
              search={{ redirect: `/share/${id}`, reason: 'share' }}
              className="rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-950"
            >
              前往登录
            </Link>
            <Link
              to="/app/sessions"
              className="rounded-full border border-white/15 px-5 py-3 text-sm font-medium text-white"
            >
              返回工作台
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!payload) {
    return (
      <div className="mx-auto flex min-h-screen max-w-4xl items-center px-6 py-10 text-slate-300">
        正在加载分享内容...
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-10 text-slate-50">
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="rounded-[32px] border border-white/10 bg-white/5 p-8">
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-200">
            分享方式：{payload.visibility}
          </p>
          <h1 className="mt-4 text-4xl font-semibold text-white">
            {payload.title}
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-300">
            {payload.summary}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-400">
            <span>
              创建时间：{new Date(payload.createdAt).toLocaleString('zh-CN')}
            </span>
            <span>格式：{payload.format ?? 'markdown'}</span>
            {payload.fileUrl ? (
              <a href={payload.fileUrl}>查看导出文件</a>
            ) : null}
          </div>
        </section>

        <article className="rounded-[32px] border border-white/10 bg-slate-950/40 p-8">
          <pre className="whitespace-pre-wrap break-words text-sm leading-7 text-slate-100">
            {payload.content}
          </pre>
        </article>
      </div>
    </div>
  )
}
