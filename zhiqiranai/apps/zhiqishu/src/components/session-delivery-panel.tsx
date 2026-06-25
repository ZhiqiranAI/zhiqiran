import { useEffect, useMemo, useState } from 'react'

import type { SessionRecord } from '#/lib/sessions'
import type {
  AnimationJobRecord,
  AnimationTemplateRecord,
  ExportTaskResponse,
  ShareVisibility,
} from '#/lib/zhiqishu-stage3'
import { getLatestResponse } from '#/lib/sessions'
import { AnimationPlayer } from '#/components/animation-player'

export function SessionDeliveryPanel({ session }: { session: SessionRecord }) {
  const latestResponse = getLatestResponse(session)
  const [visibility, setVisibility] = useState<ShareVisibility>('restricted')
  const [templates, setTemplates] = useState<AnimationTemplateRecord[]>([])
  const [templateId, setTemplateId] = useState('board-clean')
  const [pendingExport, setPendingExport] = useState(false)
  const [pendingAnimation, setPendingAnimation] = useState(false)
  const [exportResult, setExportResult] = useState<ExportTaskResponse | null>(
    null,
  )
  const [animationJob, setAnimationJob] = useState<AnimationJobRecord | null>(
    null,
  )
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void fetch('/api/zhiqishu/animations/templates', {
      credentials: 'include',
    })
      .then((response) => response.json())
      .then((payload: { items?: AnimationTemplateRecord[] }) => {
        if (cancelled) {
          return
        }

        const items = Array.isArray(payload.items) ? payload.items : []
        setTemplates(items)
        if (items.length > 0) {
          setTemplateId(items[0].id)
        }
      })
      .catch(() => undefined)

    return () => {
      cancelled = true
    }
  }, [])

  const latestQuestion = useMemo(() => {
    const questionMessage = [...session.messages]
      .reverse()
      .find((item) => item.role === 'user')
    return questionMessage?.content ?? session.title
  }, [session.messages, session.title])

  if (!latestResponse) {
    return null
  }

  const currentResponse = latestResponse

  async function handleCreateExport(format: 'markdown' | 'pdf' | 'docx') {
    setPendingExport(true)
    setError(null)

    try {
      const response = await fetch('/api/zhiqishu/exports', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          format,
          visibility,
          payload: {
            sessionId: session.id,
            responseId: currentResponse.id,
            sessionTitle: session.title,
            question: latestQuestion,
            summary:
              currentResponse.validationReport?.summary ??
              '已生成结构化讲解导出内容。',
            blocks: currentResponse.blocks,
            questionImages: session.questionImages,
            validationReport: currentResponse.validationReport,
          },
        }),
      })

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(payload?.message || '导出任务创建失败。')
      }

      setExportResult((await response.json()) as ExportTaskResponse)
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : '导出任务创建失败。',
      )
    } finally {
      setPendingExport(false)
    }
  }

  async function handleCreateAnimation() {
    setPendingAnimation(true)
    setError(null)

    try {
      const response = await fetch('/api/zhiqishu/animations/jobs', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: session.id,
          responseId: currentResponse.id,
          title: `${session.title} 动画讲解`,
          templateId,
          blocks: currentResponse.blocks,
        }),
      })

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(payload?.message || '动画任务创建失败。')
      }

      setAnimationJob((await response.json()) as AnimationJobRecord)
    } catch (animationError) {
      setError(
        animationError instanceof Error
          ? animationError.message
          : '动画任务创建失败。',
      )
    } finally {
      setPendingAnimation(false)
    }
  }

  return (
    <section className="space-y-4 rounded-[28px] border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-cyan-200">
            P3-09 ~ P3-12
          </p>
          <h3 className="mt-2 text-lg font-medium text-white">
            导出、分享与动画任务
          </h3>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            基于当前最新结构化回答生成导出产物、分享页和动画回放任务。
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={visibility}
            onChange={(event) =>
              setVisibility(event.target.value as ShareVisibility)
            }
            className="rounded-full border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white outline-none"
          >
            <option value="public">公开分享</option>
            <option value="restricted">受限分享</option>
            <option value="private">私有导出</option>
          </select>
          <select
            value={templateId}
            onChange={(event) => setTemplateId(event.target.value)}
            className="rounded-full border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white outline-none"
          >
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? <p className="text-sm text-rose-300">{error}</p> : null}

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[24px] border border-white/10 bg-slate-950/40 p-4">
          <h4 className="text-sm font-medium text-white">导出任务</h4>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            当前会把最新回答导出为 Markdown 或格式描述文件，并生成可控分享链接。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {(['markdown', 'pdf', 'docx'] as const).map((format) => (
              <button
                key={format}
                type="button"
                disabled={pendingExport}
                onClick={() => void handleCreateExport(format)}
                className="rounded-full border border-cyan-300/30 px-4 py-2 text-sm text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/10 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pendingExport ? '处理中...' : `导出 ${format.toUpperCase()}`}
              </button>
            ))}
          </div>
          {exportResult ? (
            <div className="mt-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-4 text-sm leading-6 text-emerald-50">
              <p>导出已完成：{exportResult.product.title}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {exportResult.fileUrl ? (
                  <a
                    href={exportResult.fileUrl}
                    className="rounded-full border border-emerald-200/30 px-3 py-1 text-xs transition hover:bg-emerald-200/10"
                  >
                    查看导出文件
                  </a>
                ) : null}
                {exportResult.shareUrl ? (
                  <a
                    href={exportResult.shareUrl}
                    className="rounded-full border border-emerald-200/30 px-3 py-1 text-xs transition hover:bg-emerald-200/10"
                  >
                    打开分享页
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="rounded-[24px] border border-white/10 bg-slate-950/40 p-4">
          <h4 className="text-sm font-medium text-white">动画任务</h4>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            生成关键帧、运行校验并立即回放，适合作为课堂演示或资源归档入口。
          </p>
          <button
            type="button"
            disabled={pendingAnimation}
            onClick={() => void handleCreateAnimation()}
            className="mt-4 rounded-full border border-amber-300/30 px-4 py-2 text-sm text-amber-100 transition hover:border-amber-200 hover:bg-amber-300/10 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pendingAnimation ? '动画生成中...' : '创建动画任务'}
          </button>
          {animationJob ? (
            <div className="mt-4 rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-4 text-sm leading-6 text-amber-50">
              <p>动画任务已完成：{animationJob.title}</p>
              <p className="mt-1">
                关键帧：{animationJob.keyframes.length} 帧，校验：
                {animationJob.validation.score === 'pass' ? '通过' : '需复核'}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {animationJob ? <AnimationPlayer job={animationJob} /> : null}
    </section>
  )
}
