import { useEffect, useMemo, useState } from 'react'

import type { AnimationJobRecord } from '#/lib/zhiqishu-stage3'

export function AnimationPlayer({ job }: { job: AnimationJobRecord }) {
  const keyframes = job.keyframes
  const [playing, setPlaying] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => {
    if (!playing || keyframes.length <= 1) {
      return
    }

    const current = keyframes[activeIndex]
    const next = keyframes[(activeIndex + 1) % keyframes.length]
    const delay = Math.max(1200, next.atMs - current.atMs)
    const timer = window.setTimeout(() => {
      setActiveIndex((index) => (index + 1) % keyframes.length)
    }, delay)

    return () => window.clearTimeout(timer)
  }, [activeIndex, keyframes, playing])

  const progress = useMemo(() => {
    if (keyframes.length <= 1) {
      return 100
    }

    return ((activeIndex + 1) / keyframes.length) * 100
  }, [activeIndex, keyframes.length])

  if (keyframes.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm text-slate-400">
        当前动画任务还没有关键帧。
      </div>
    )
  }

  const activeFrame = keyframes[Math.min(activeIndex, keyframes.length - 1)]

  return (
    <section className="rounded-[28px] border border-white/10 bg-slate-950/60 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium text-white">{job.title}</h3>
          <p className="mt-1 text-sm text-slate-400">
            模板：{job.templateId} · 共 {keyframes.length} 帧
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            className="rounded-full border border-cyan-300/30 px-4 py-2 text-sm text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/10"
          >
            {playing ? '暂停回放' : '开始回放'}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false)
              setActiveIndex(0)
            }}
            className="rounded-full border border-white/10 px-4 py-2 text-sm text-slate-200 transition hover:bg-white/10"
          >
            重置
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[28px] border border-white/10 bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900">
        <div className="h-2 w-full bg-white/5">
          <div
            className="h-full bg-cyan-300 transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="grid gap-6 p-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-[24px] border border-cyan-300/20 bg-cyan-300/10 p-5">
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-100">
              Keyframe {activeIndex + 1}
            </p>
            <h4 className="mt-3 text-2xl font-semibold text-white">
              {activeFrame.title}
            </h4>
            <p className="mt-3 text-sm leading-7 text-cyan-50/90">
              {activeFrame.caption}
            </p>
            <p className="mt-4 text-xs text-cyan-100/80">
              时间轴：{Math.round(activeFrame.atMs / 100) / 10}s
            </p>
          </div>

          <div className="rounded-[24px] border border-white/10 bg-white/5 p-5">
            <div className="grid gap-3">
              {keyframes.map((frame, index) => (
                <button
                  key={frame.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false)
                    setActiveIndex(index)
                  }}
                  className={`rounded-2xl border px-4 py-3 text-left transition ${
                    index === activeIndex
                      ? 'border-cyan-300/40 bg-cyan-300/10 text-cyan-100'
                      : 'border-white/10 bg-slate-950/40 text-slate-200 hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium">{frame.title}</span>
                    <span className="text-xs text-slate-400">
                      {Math.round(frame.atMs / 100) / 10}s
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-400">
                    {frame.caption}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-3 text-sm leading-6 text-emerald-50">
        关键帧校验：{job.validation.score === 'pass' ? '通过' : '需复核'}
        {job.validation.issues.length > 0
          ? `，${job.validation.issues.join(' / ')}`
          : '，可作为动画验收结果。'}
      </div>
    </section>
  )
}
