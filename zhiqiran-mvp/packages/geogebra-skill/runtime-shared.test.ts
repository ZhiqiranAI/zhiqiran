import { describe, expect, it } from 'vitest'
import { sanitizeGeoGebraScript } from './runtime-shared'

describe('sanitizeGeoGebraScript', () => {
  it('removes unstable global presentation commands during normalization', () => {
    const script = sanitizeGeoGebraScript(
      [
        'ShowAxis(true)',
        'ShowGrid(true)',
        'SetViewingArea(-5, 5, -3, 3)',
        'A = (1, 2)',
        'SetThickness(A, 5)',
      ].join('\n'),
    )

    expect(script).toBe(['A = (1, 2)', 'SetLineThickness(A, 5)'].join('\n'))
  })

  it('replaces renamed labels without corrupting larger identifiers', () => {
    const script = sanitizeGeoGebraScript(
      [
        '点A = (1, 2)',
        '点AA = (3, 4)',
        's = Segment(点A, 点AA)',
      ].join('\n'),
    )

    expect(script).toContain('A = (1, 2)')
    expect(script).toContain('AA = (3, 4)')
    expect(script).toContain('s = Segment(A, AA)')
  })
})
