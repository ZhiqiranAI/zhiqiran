import { useEffect, useId, useMemo, useState } from 'react'

export function WenMindMapPanel({ title, mermaid }: { title: string; mermaid: string }) {
  const [svg, setSvg] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const [repairNote, setRepairNote] = useState<string | null>(null)
  const renderId = useId()
  const stableId = useMemo(() => renderId.replace(/:/g, ''), [renderId])

  useEffect(() => {
    let cancelled = false
    setSvg('')
    setError(null)
    setRepairNote(null)
    void import('mermaid')
      .then(async ({ default: mermaidRuntime }) => {
        mermaidRuntime.initialize({
          startOnLoad: false,
          theme: 'neutral',
          securityLevel: 'strict',
        })
        const repaired = repairMermaidSource(mermaid, title)
        let result
        try {
          result = await mermaidRuntime.render(`mind-map-${stableId}`, repaired.source)
        } catch {
          const fallback = buildFallbackMindMap(title, mermaid)
          result = await mermaidRuntime.render(`mind-map-${stableId}`, fallback)
          repaired.note = '检测到 Mermaid 语法错误，已自动回退为基础导图。'
        }
        if (!cancelled && result?.svg) {
          setSvg(sanitizeMermaidSvg(result.svg))
          setRepairNote(repaired.note)
        }
      })
      .catch((renderError) => {
        if (!cancelled) {
          setError(renderError instanceof Error ? renderError.message : '思维导图渲染失败。')
        }
      })

    return () => {
      cancelled = true
    }
  }, [mermaid, stableId])

  return (
    <section className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)]/92 p-5 shadow-[var(--shadow-soft)]">
      <div className="mb-4">
        <p className="text-xs font-semibold tracking-[0.24em] text-violet-600 uppercase">Mermaid</p>
        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      </div>
      {error ? (
        <div className="rounded-[14px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : (
        <>
          {repairNote ? (
            <div className="mb-3 rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              {repairNote}
            </div>
          ) : null}
          <div
            className="overflow-x-auto rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/75 p-4"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </>
      )}
    </section>
  )
}

export function sanitizeMermaidSvg(source: string) {
  const document = new DOMParser().parseFromString(source, 'image/svg+xml')
  if (document.querySelector('parsererror')) {
    return ''
  }

  // Mermaid 的思维导图文本常通过 foreignObject 承载，直接移除会导致只剩节点框和连线。
  document.querySelectorAll('script, iframe, object, embed, audio, video').forEach((node) => node.remove())
  document.querySelectorAll('*').forEach((node) => {
    for (const attribute of Array.from(node.attributes)) {
      const name = attribute.name.toLowerCase()
      const value = attribute.value.replace(/[\u0000-\u001f\u007f\s]+/g, '')
      if (name.startsWith('on') || ((name === 'href' || name === 'xlink:href') && /^(?:javascript|data):/i.test(value))) {
        node.removeAttribute(attribute.name)
      }
    }
  })

  return new XMLSerializer().serializeToString(document.documentElement)
}

function repairMermaidSource(source: string, title: string) {
  const stripped = source
    .replace(/```mermaid/g, '')
    .replace(/```/g, '')
    .replace(/\t/g, '  ')
    .trim()

  if (/^(flowchart|graph|mindmap)/m.test(stripped)) {
    if (/^graph\s*$/m.test(stripped) || /^flowchart\s*$/m.test(stripped)) {
      return {
        source: stripped.replace(/^graph\s*$/m, 'graph TD').replace(/^flowchart\s*$/m, 'flowchart TD'),
        note: '检测到 Mermaid 方向缺失，已自动补成 `TD` 方向。',
      }
    }

    return { source: stripped, note: null }
  }

  const fallbackLines = stripped
    .split('\n')
    .map((line) => line.replace(/^[-*#\d.\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 8)

  const safeTitle = title.replace(/[()"]/g, '').trim() || '结构图'
  const fallbackSource = [
    'mindmap',
    `  root((${safeTitle}))`,
    ...fallbackLines.map((line) => `    ${line.replace(/[()"]/g, '')}`),
  ].join('\n')

  return {
    source: fallbackSource,
    note: '检测到 Mermaid 语法不完整，已自动改写成可渲染的基础导图。',
  }
}

function buildFallbackMindMap(title: string, source: string) {
  const fallbackLines = source
    .replace(/```mermaid/g, '')
    .replace(/```/g, '')
    .split('\n')
    .map((line) => line.replace(/^[-*#\d.\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 8)

  const safeTitle = title.replace(/[()"]/g, '').trim() || '结构图'
  return [
    'mindmap',
    `  root((${safeTitle}))`,
    ...fallbackLines.map((line) => `    ${line.replace(/[()"]/g, '')}`),
  ].join('\n')
}
