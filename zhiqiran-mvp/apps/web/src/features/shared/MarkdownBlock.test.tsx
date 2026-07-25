// @vitest-environment jsdom

import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdownBlock, renderSafeMarkdown } from './MarkdownBlock'

describe('MarkdownBlock', () => {
  it('renders safely when content is undefined', () => {
    const renderResult = render(<MarkdownBlock content={undefined} />)
    expect(renderResult.container.querySelector('.markdown-block')).toBeTruthy()
    expect(renderResult.container.querySelector('.markdown-block')?.innerHTML).toBe('')
  })

  it('returns empty html when markdown input is null', () => {
    expect(renderSafeMarkdown(null)).toBe('')
  })
})
