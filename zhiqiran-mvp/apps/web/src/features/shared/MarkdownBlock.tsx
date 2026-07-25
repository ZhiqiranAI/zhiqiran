import { marked, Renderer } from 'marked'
import { useMemo } from 'react'

const renderer = new Renderer()

renderer.html = ({ text }) => escapeHtml(text)
renderer.link = ({ href, title, tokens }) => {
  const text = renderer.parser.parseInline(tokens)
  const safeHref = sanitizeUrl(href)
  if (!safeHref) {
    return text
  }

  const safeTitle = title ? ` title="${escapeHtml(title)}"` : ''
  return `<a href="${escapeHtml(safeHref)}"${safeTitle} rel="noopener noreferrer">${text}</a>`
}
renderer.image = ({ href, title, text }) => {
  const safeHref = sanitizeUrl(href)
  if (!safeHref) {
    return escapeHtml(text)
  }

  const safeTitle = title ? ` title="${escapeHtml(title)}"` : ''
  return `<img src="${escapeHtml(safeHref)}" alt="${escapeHtml(text)}"${safeTitle}>`
}

export function renderSafeMarkdown(content?: string | null) {
  const normalizedContent = typeof content === 'string' ? content : ''
  const raw = marked.parse(normalizedContent, {
    breaks: true,
    gfm: true,
    renderer,
  })

  return typeof raw === 'string' ? raw : ''
}

export function MarkdownBlock({
  content,
  className = '',
}: {
  content?: string | null
  className?: string
}) {
  const html = useMemo(() => renderSafeMarkdown(content), [content])

  return (
    <div
      className={`markdown-block prose prose-slate max-w-none prose-headings:font-semibold prose-p:leading-8 prose-li:leading-8 ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function sanitizeUrl(value: string) {
  const normalized = value.trim().replace(/[\u0000-\u001f\u007f\s]+/g, '')
  if (/^(?:javascript|vbscript|data):/i.test(normalized)) {
    return null
  }

  return value
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}
