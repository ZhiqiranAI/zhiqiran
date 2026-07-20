// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { sanitizeMermaidSvg } from './WenMindMapPanel'

describe('sanitizeMermaidSvg', () => {
  it('preserves foreignObject labels while removing executable content', () => {
    const source = `
      <svg xmlns="http://www.w3.org/2000/svg">
        <foreignObject x="0" y="0" width="120" height="40">
          <div xmlns="http://www.w3.org/1999/xhtml">导图节点文字</div>
        </foreignObject>
        <script>alert('xss')</script>
      </svg>
    `

    const sanitized = sanitizeMermaidSvg(source)

    expect(sanitized).toContain('foreignObject')
    expect(sanitized).toContain('导图节点文字')
    expect(sanitized).not.toContain('<script')
  })
})
