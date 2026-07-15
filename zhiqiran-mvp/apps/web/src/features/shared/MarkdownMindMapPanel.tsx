import { ChevronDown, ChevronRight, Network } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import type { MarkdownMindMapNode } from './markdown-outline'
import { extractMarkdownOutline } from './markdown-outline'

export function MarkdownMindMapPanel({
  markdown,
  title,
}: {
  markdown: string
  title: string
}) {
  const nodes = useMemo(() => extractMarkdownOutline(markdown), [markdown])
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  if (!nodes.length) {
    return (
      <section className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/88 p-5">
        <div className="mb-4 flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)]">
          <Network size={16} />
          Markdown 思维导图
        </div>
        <p className="text-sm leading-7 text-[var(--text-secondary)]">
          当前 Markdown 中没有检测到标题层级，无法生成思维导图。
        </p>
      </section>
    )
  }

  return (
    <section className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/90 p-5">
      <div className="mb-4">
        <p className="text-xs font-semibold tracking-[0.2em] text-[var(--accent-strong)] uppercase">
          Markdown Outline Map
        </p>
        <h3 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
      <div className="overflow-auto rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/75 p-4">
        <div className="flex min-w-max flex-col gap-5">
          {nodes.map((node) => (
            <MindMapBranch
              key={node.id}
              node={node}
              collapsed={collapsed}
              onToggle={(id) =>
                setCollapsed((current) => ({
                  ...current,
                  [id]: !current[id],
                }))
              }
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function MindMapBranch({
  node,
  collapsed,
  onToggle,
}: {
  node: MarkdownMindMapNode
  collapsed: Record<string, boolean>
  onToggle: (id: string) => void
}) {
  const isCollapsed = collapsed[node.id] ?? false
  const hasChildren = node.children.length > 0

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start">
      <button
        type="button"
        onClick={() => (hasChildren ? onToggle(node.id) : undefined)}
        className={`group inline-flex min-w-[220px] items-center gap-2 rounded-[14px] border px-4 py-3 text-left transition ${
          hasChildren
            ? 'border-[var(--line-strong)] bg-white text-[var(--text-primary)] hover:border-[var(--accent-strong)]'
            : 'border-[var(--line-soft)] bg-white/80 text-[var(--text-primary)]'
        }`}
      >
        {hasChildren ? (
          isCollapsed ? (
            <ChevronRight size={16} className="shrink-0 text-[var(--accent-strong)]" />
          ) : (
            <ChevronDown size={16} className="shrink-0 text-[var(--accent-strong)]" />
          )
        ) : (
          <span className="h-4 w-4 shrink-0 rounded-[8px] border border-[var(--line-strong)] bg-[var(--surface-secondary)]" />
        )}
        <span className="text-sm font-medium leading-6">{node.title}</span>
      </button>

      {hasChildren && !isCollapsed ? (
        <div className="relative flex flex-col gap-3 pl-4 md:pl-8">
          <div className="absolute bottom-4 left-1 top-4 w-px bg-[var(--line-soft)] md:left-3" />
          {node.children.map((child) => (
            <Fragment key={child.id}>
              <div className="absolute left-1 mt-7 h-px w-4 bg-[var(--line-soft)] md:left-3 md:w-5" />
              <MindMapBranch node={child} collapsed={collapsed} onToggle={onToggle} />
            </Fragment>
          ))}
        </div>
      ) : null}
    </div>
  )
}
