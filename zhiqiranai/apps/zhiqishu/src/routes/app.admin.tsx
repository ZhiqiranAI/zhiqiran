import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'

import { hasPermission } from '#/lib/auth'
import { fetchRouteAuthSession } from '#/lib/auth-queries'
import type {
  AdminMetricSummary,
  AdminTemplateSummary,
  AnimationJobRecord,
} from '#/lib/zhiqishu-stage3'

interface AuditLogItem {
  id?: string
  bizModule?: string
  action?: string
  targetType?: string
  createdAt?: string
}

export const Route = createFileRoute('/app/admin')({
  beforeLoad: async () => {
    const session = await fetchRouteAuthSession()
    if (!hasPermission(session.role, 'admin')) {
      throw redirect({ to: '/app/sessions' })
    }
  },
  component: AdminPage,
})

function AdminPage() {
  const [templates, setTemplates] = useState<AdminTemplateSummary | null>(null)
  const [jobs, setJobs] = useState<AnimationJobRecord[]>([])
  const [metrics, setMetrics] = useState<AdminMetricSummary | null>(null)
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setError(null)

      try {
        const [
          templatesResponse,
          jobsResponse,
          metricsResponse,
          auditResponse,
        ] = await Promise.all([
          fetch('/api/admin/zhiqishu/templates', { credentials: 'include' }),
          fetch('/api/admin/zhiqishu/jobs', { credentials: 'include' }),
          fetch('/api/admin/zhiqishu/metrics', { credentials: 'include' }),
          fetch('/api/admin/zhiqishu/audit-logs', { credentials: 'include' }),
        ])

        if (
          !templatesResponse.ok ||
          !jobsResponse.ok ||
          !metricsResponse.ok ||
          !auditResponse.ok
        ) {
          throw new Error('管理端数据加载失败，请确认当前账号具备管理员权限。')
        }

        const templatesPayload =
          (await templatesResponse.json()) as AdminTemplateSummary
        const jobsPayload = (await jobsResponse.json()) as {
          items?: AnimationJobRecord[]
        }
        const metricsPayload =
          (await metricsResponse.json()) as AdminMetricSummary
        const auditPayload = (await auditResponse.json()) as {
          items?: AuditLogItem[]
        }

        if (cancelled) {
          return
        }

        setTemplates(templatesPayload)
        setJobs(Array.isArray(jobsPayload.items) ? jobsPayload.items : [])
        setMetrics(metricsPayload)
        setAuditLogs(
          Array.isArray(auditPayload.items) ? auditPayload.items : [],
        )
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : '管理端数据加载失败。',
          )
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [])

  if (error) {
    return (
      <div className="rounded-[28px] border border-rose-300/20 bg-rose-300/10 px-6 py-10 text-sm text-rose-100">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[28px] border border-white/10 bg-white/5 p-5">
        <p className="text-xs uppercase tracking-[0.25em] text-cyan-200">
          P3-14
        </p>
        <h2 className="mt-2 text-3xl font-semibold text-white">平台治理</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-300">
          统一查看模板、任务、资源与关键指标，为后续上线前治理和异常排查提供基础入口。
        </p>
      </section>

      {metrics ? (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {[
            ['活跃任务', metrics.activeJobs],
            ['已完成任务', metrics.completedJobs],
            ['导出产物', metrics.exportCount],
            ['资源总量', metrics.resourceCount],
          ].map(([label, value]) => (
            <article
              key={label}
              className="rounded-[24px] border border-white/10 bg-slate-950/40 p-5"
            >
              <div className="text-sm text-slate-400">{label}</div>
              <div className="mt-3 text-3xl font-semibold text-white">
                {value}
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <div className="space-y-6">
          <article className="rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
            <h3 className="text-lg font-medium text-white">模板治理</h3>
            <div className="mt-4 space-y-3">
              {templates?.templates.map((template) => (
                <div
                  key={template.id}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-white">
                        {template.name}
                      </div>
                      <div className="mt-1 text-xs leading-5 text-slate-400">
                        {template.description}
                      </div>
                    </div>
                    <span className="rounded-full border border-cyan-300/20 px-3 py-1 text-xs text-cyan-100">
                      {template.style}
                    </span>
                  </div>
                </div>
              )) ?? (
                <div className="text-sm text-slate-400">正在加载模板...</div>
              )}
            </div>
          </article>

          <article className="rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
            <h3 className="text-lg font-medium text-white">审计概览</h3>
            <div className="mt-4 space-y-3">
              {auditLogs.slice(0, 8).map((item, index) => (
                <div
                  key={`${item.createdAt ?? 'log'}-${index}`}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4 text-sm text-slate-300"
                >
                  <div className="font-medium text-white">
                    {item.bizModule ?? 'zhiqishu'}
                  </div>
                  <div className="mt-1 text-xs text-slate-400">
                    {item.action ?? 'action'} · {item.targetType ?? 'target'} ·{' '}
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleString('zh-CN')
                      : '未知时间'}
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>

        <article className="rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
          <h3 className="text-lg font-medium text-white">任务治理</h3>
          <div className="mt-4 space-y-3">
            {jobs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm text-slate-400">
                当前还没有动画或导出任务。
              </div>
            ) : (
              jobs.map((job) => (
                <div
                  key={job.id}
                  className="rounded-2xl border border-white/10 bg-white/5 px-4 py-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-white">
                        {job.title}
                      </div>
                      <div className="mt-1 text-xs leading-5 text-slate-400">
                        模板：{job.templateId} · 关键帧：{job.keyframes.length}{' '}
                        · 用户：{job.ownerUserId}
                      </div>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs ${
                        job.status === 'completed'
                          ? 'border border-emerald-300/30 bg-emerald-300/10 text-emerald-100'
                          : job.status === 'failed'
                            ? 'border border-rose-300/30 bg-rose-300/10 text-rose-100'
                            : 'border border-amber-300/30 bg-amber-300/10 text-amber-100'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <div className="mt-3 text-xs text-slate-500">
                    {new Date(job.createdAt).toLocaleString('zh-CN')}
                  </div>
                </div>
              ))
            )}
          </div>
        </article>
      </section>
    </div>
  )
}
