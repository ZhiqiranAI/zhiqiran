import { describe, expect, it } from 'vitest'
import { repairGeoGebraScript } from './index'

describe('repairGeoGebraScript', () => {
  it('repairs Roots + Element patterns using deterministic runtime errors', async () => {
    const repaired = await repairGeoGebraScript({
      title: '零点图',
      script: [
        'f(x) = x^2 - 5x + 6',
        'r = Roots(f)',
        'A = Element(r, 1)',
        'B = Element(r, 2)',
      ].join('\n'),
      runtimeErrors: [
        {
          line: 3,
          command: 'A = Element(r, 1)',
          message: 'GeoGebra 返回 false，命令未成功执行',
        },
      ],
      failure: {
        line: 3,
        failedCommand: 'A = Element(r, 1)',
        message: 'GeoGebra 返回 false，命令未成功执行',
        attempt: 1,
      },
    })

    expect(repaired.script).toContain('r1 = Root(f, 1)')
    expect(repaired.script).toContain('r2 = Root(f, 2)')
    expect(repaired.script).toContain('A = r1')
    expect(repaired.script).toContain('B = r2')
    expect(repaired.script).not.toContain('Roots(f)')
    expect(repaired.script).not.toContain('Element(r, 1)')
  })

  it('inlines Text expressions when Round-based helper variables fail', async () => {
    const repaired = await repairGeoGebraScript({
      title: '文本面板',
      script: [
        'A = (1.234, 2)',
        'valueText = "x=" + Round(x(A), 2)',
        'Text(valueText, (0, 0))',
      ].join('\n'),
      runtimeErrors: [
        {
          line: 3,
          command: 'Text(valueText, (0, 0))',
          message: '命令执行异常',
        },
      ],
      failure: {
        line: 3,
        failedCommand: 'Text(valueText, (0, 0))',
        message: '命令执行异常',
        attempt: 1,
      },
    })

    expect(repaired.script).not.toContain('valueText =')
    expect(repaired.script).toContain('Text("x=" + x(A),')
  })
})
