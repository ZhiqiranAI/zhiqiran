import { Check, GitBranch, LoaderCircle, Map, RefreshCcw, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { OutlineContentItem } from '@zhiqiran/mvp-protocol'
import { MarkdownMindMapPanel } from './MarkdownMindMapPanel'
import { WenMindMapPanel } from '../wen/WenMindMapPanel'

type OutlinePanelProps = {
  item: OutlineContentItem
  order: number
  busy: boolean
  confirmFlowActive: boolean
  onConfirm: (editedOutline: string) => void
  onRegenerate: (editedOutline: string, feedback: string) => void
}

export function OutlinePanel({
  item,
  order,
  busy,
  confirmFlowActive,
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
  const mermaidSource = item.mermaid?.trim() ?? ''

  return (
    <section
      id={`outline-panel-${item.id}`}
      className="app-shell-surface outline-panel-shell rounded-[20px] px-5 py-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
            大纲 {String(order).padStart(2, '0')}
          </p>
          <h3 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">{item.title}</h3>
          {item.summary ? <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">{item.summary}</p> : null}
        </div>
        <div className="outline-panel-toggle inline-flex items-center gap-2 rounded-[12px] p-1 text-sm">
          <button
            type="button"
            onClick={() => setView('outline')}
            className={`rounded-[10px] px-3 py-1.5 transition ${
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
            className={`rounded-[10px] px-3 py-1.5 transition ${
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
          {mermaidSource ? (
            <WenMindMapPanel title={item.title || '大纲思维导图'} mermaid={mermaidSource} />
          ) : (
            <MarkdownMindMapPanel title="大纲思维导图" markdown={outlineMarkdown} />
          )}
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {draftSections.map((section, index) => (
            <article
              key={section.id}
              className="outline-panel-section rounded-[14px] px-4 py-4"
            >
              <div className="flex items-center gap-2">
                <span className="outline-panel-index inline-flex h-7 w-7 items-center justify-center rounded-[10px] text-xs font-semibold">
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
                  className="min-w-0 flex-1 bg-transparent text-base font-semibold text-[var(--text-primary)] outline-none"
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
                className="outline-panel-textarea mt-3 w-full resize-y rounded-[14px] px-4 py-3 text-sm leading-7 outline-none"
              />
            </article>
          ))}
        </div>
      )}

      {item.status === 'draft' ? (
        <div className="outline-panel-feedback mt-5 rounded-[14px] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)]">
            <Sparkles size={16} />
            确认前可先修改大纲，或给 AI 一个重生成意见
          </div>
          <textarea
            value={feedback}
            onChange={(event) => setFeedback(event.target.value)}
            rows={3}
            placeholder="例如：第 3 部分想更强调图形验证；或者导图分支太少，请再细一点。"
            className="outline-panel-textarea mt-3 w-full resize-y rounded-[14px] px-4 py-3 text-sm leading-7 outline-none"
          />
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => onConfirm(outlineText)}
              className="app-primary-button inline-flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              <Check size={15} />
              {item.confirmLabel ?? '确认大纲'}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onRegenerate(outlineText, feedback.trim())}
              className="app-ghost-button inline-flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-medium disabled:opacity-50"
            >
              <RefreshCcw size={15} />
              根据意见重生成
            </button>
          </div>
          {confirmFlowActive ? (
            <div className="outline-panel-section mt-4 rounded-[14px] px-4 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <LoaderCircle className="animate-spin" size={16} />
                已进入“确认大纲至生成完整答案”流程
              </div>
              <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">
                系统正在按当前大纲展开正式答案。生成成功后，当前这张大纲卡片会自动从笔记流中清理并卸载。
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="outline-panel-confirmed mt-5 inline-flex items-center gap-2 rounded-[12px] px-4 py-2 text-sm">
          <Check size={14} />
          这份大纲已确认，并作为当前正式讲解的骨架
        </div>
      )}
    </section>
  )
}
