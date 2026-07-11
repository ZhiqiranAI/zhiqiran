import { Check, GitBranch, Map, RefreshCcw, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { OutlineContentItem } from '@zhiqiran/mvp-protocol'
import { MarkdownMindMapPanel } from './MarkdownMindMapPanel'

type OutlinePanelProps = {
  item: OutlineContentItem
  order: number
  busy: boolean
  onConfirm: (editedOutline: string) => void
  onRegenerate: (editedOutline: string, feedback: string) => void
}

export function OutlinePanel({
  item,
  order,
  busy,
  onConfirm,
  onRegenerate,
}: OutlinePanelProps) {
  const [draftSections, setDraftSections] = useState(item.sections)
  const [feedback, setFeedback] = useState('')
  const [view, setView] = useState<'outline' | 'mind_map'>('outline')

  useEffect(() => {
    setDraftSections(item.sections)
  }, [item.sections])

  const outlineText = useMemo(
    () =>
      draftSections
        .map((section, index) => `${index + 1}. ${section.title}\n${section.summary}`)
        .join('\n\n'),
    [draftSections],
  )

  const outlineMarkdown = useMemo(
    () =>
      [`# ${item.title}`, ...draftSections.map((section) => `## ${section.title}\n${section.summary}`)].join(
        '\n\n',
      ),
    [draftSections, item.title],
  )

  return (
    <section
      id={`outline-panel-${item.id}`}
      className="rounded-[26px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/92 px-5 py-5 shadow-[var(--shadow-soft)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-emerald-600 uppercase">
            大纲 {String(order).padStart(2, '0')}
          </p>
          <h3 className="mt-2 text-xl font-semibold text-slate-900">{item.title}</h3>
          {item.summary ? <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600">{item.summary}</p> : null}
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--line-soft)] bg-[var(--surface-secondary)] p-1 text-sm">
          <button
            type="button"
            onClick={() => setView('outline')}
            className={`rounded-full px-3 py-1.5 transition ${
              view === 'outline' ? 'app-segment-active' : 'text-slate-500 hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <GitBranch size={14} />
              大纲
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView('mind_map')}
            className={`rounded-full px-3 py-1.5 transition ${
              view === 'mind_map' ? 'app-segment-active' : 'text-slate-500 hover:bg-white'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Map size={14} />
              导图
            </span>
          </button>
        </div>
      </div>

      {view === 'mind_map' ? (
        <div className="mt-5">
          <MarkdownMindMapPanel title="大纲思维导图" markdown={outlineMarkdown} />
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {draftSections.map((section, index) => (
            <article
              key={section.id}
              className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/78 px-4 py-4"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line-soft)] bg-white text-xs font-semibold text-slate-500">
                  {index + 1}
                </span>
                <input
                  value={section.title}
                  onChange={(event) =>
                    setDraftSections((current) =>
                      current.map((currentSection) =>
                        currentSection.id === section.id
                          ? { ...currentSection, title: event.target.value }
                          : currentSection,
                      ),
                    )
                  }
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold text-slate-900 outline-none"
                />
              </div>
              <textarea
                value={section.summary}
                onChange={(event) =>
                  setDraftSections((current) =>
                    current.map((currentSection) =>
                      currentSection.id === section.id
                        ? { ...currentSection, summary: event.target.value }
                        : currentSection,
                    ),
                  )
                }
                rows={3}
                className="mt-3 w-full resize-y rounded-[18px] border border-[var(--line-soft)] bg-white/82 px-4 py-3 text-sm leading-7 text-slate-700 outline-none focus:border-[var(--line-strong)]"
              />
            </article>
          ))}
        </div>
      )}

      {item.status === 'draft' ? (
        <div className="mt-5 rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/82 p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <Sparkles size={16} />
            确认前可先修改大纲，或给 AI 一个重生成意见
          </div>
          <textarea
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            rows={3}
            placeholder="例如：第 3 部分想更强调图形验证；或者导图分支太少，请再细一点。"
            className="mt-3 w-full resize-y rounded-[18px] border border-[var(--line-soft)] bg-white/84 px-4 py-3 text-sm leading-7 text-slate-700 outline-none focus:border-[var(--line-strong)]"
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(outlineText)}
              className="app-primary-button inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              <Check size={15} />
              {item.confirmLabel ?? '确认大纲'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onRegenerate(outlineText, feedback.trim())}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--line-soft)] bg-white px-4 py-2.5 text-sm font-medium text-slate-700 disabled:opacity-50"
            >
              <RefreshCcw size={15} />
              根据意见重生成
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-700">
          <Check size={14} />
          这份大纲已确认，并作为当前正式讲解的骨架
        </div>
      )}
    </section>
  )
}
