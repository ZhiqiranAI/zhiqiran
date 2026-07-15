import type { CitationItem, TextSegment } from '@zhiqiran/mvp-protocol'

export function WenSourcePanel({
  title,
  segments,
  citations,
  activeSegmentId,
  onSegmentSelect,
  onInteraction,
}: {
  title: string
  segments: TextSegment[]
  citations: CitationItem[]
  activeSegmentId: string | null
  onSegmentSelect: (segmentId: string | null) => void
  onInteraction?: (payload: { id: string; detail: string }) => void
}) {
  return (
    <section className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/92 p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-4">
        <p className="text-xs font-semibold tracking-[0.24em] text-rose-600 uppercase">原文依据</p>
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-sm text-slate-600">点击依据，可以反向定位对应句段。</p>
      </div>

      <div className="mb-4 grid gap-3">
        {citations.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSegmentSelect(item.segmentId)
              onInteraction?.({
                id: `citation:${item.id}`,
                detail: `学生定位了依据「${item.label}」并跳转到对应句段。`,
              })
            }}
            className="rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/76 px-4 py-3 text-left transition hover:border-rose-300"
          >
            <p className="text-xs font-semibold tracking-[0.18em] text-slate-500 uppercase">{item.label}</p>
            <p className="mt-1 text-sm font-medium text-slate-900">“{item.quote}”</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">{item.analysis}</p>
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {segments.map((segment) => (
          <button
            key={segment.id}
            type="button"
            onClick={() => {
              const nextSegmentId = segment.id === activeSegmentId ? null : segment.id
              onSegmentSelect(nextSegmentId)
              onInteraction?.({
                id: `segment:${segment.id}:${nextSegmentId ? 'open' : 'close'}`,
                detail: nextSegmentId ? '学生正在对照原文句段继续理解依据。' : '学生结束了当前句段定位。',
              })
            }}
            className={`block w-full rounded-[14px] px-4 py-3 text-left text-sm leading-7 transition ${
              segment.id === activeSegmentId
                ? 'border border-[rgba(34,66,93,0.22)] bg-[var(--accent-soft)] text-[var(--text-primary)] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                : 'border border-[var(--line-soft)] bg-white/84 text-slate-700 hover:border-[#1D6A73]'
            }`}
          >
            {segment.text}
          </button>
        ))}
      </div>
    </section>
  )
}
