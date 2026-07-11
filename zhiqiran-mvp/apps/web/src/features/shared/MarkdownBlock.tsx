import { marked } from 'marked'
import { useMemo } from 'react'

export function MarkdownBlock({
  content,
  className = '',
}: {
  content: string
  className?: string
}) {
  const html = useMemo(() => {
    const raw = marked.parse(content, {
      breaks: true,
      gfm: true,
    })

    return typeof raw === 'string' ? raw : ''
  }, [content])

  return (
    <div
      className={`markdown-block prose prose-slate max-w-none prose-headings:font-semibold prose-p:leading-8 prose-li:leading-8 ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
