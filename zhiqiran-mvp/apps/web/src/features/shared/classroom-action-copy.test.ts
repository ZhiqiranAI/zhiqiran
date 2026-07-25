import { describe, expect, it } from 'vitest'
import {
  buildCanonicalClassroomInstruction,
  normalizeClassroomActionLabel,
  normalizeClassroomActions,
} from './classroom-action-copy'

describe('classroom-action-copy', () => {
  it('maps arbitrary teaching labels to the canonical classroom action copy', () => {
    expect(
      normalizeClassroomActionLabel({
        label: '继续讲依据',
        instruction: '请继续围绕原文依据展开讲解，把定位思路讲清楚。',
      }, 'teach'),
    ).toBe('开始讲解')

    expect(
      normalizeClassroomActionLabel({
        label: '再来一题',
        instruction: '请围绕同一题型再给我一道课堂小测。',
      }, 'practice'),
    ).toBe('开始练习')

    expect(
      normalizeClassroomActionLabel({
        label: '重新评估',
        instruction: '请基于补讲后的状态重新评估我的掌握情况。',
      }, 'adjust'),
    ).toBe('进入评估')

    expect(
      normalizeClassroomActionLabel({
        label: '回到讲解',
        instruction: '请根据这道小测暴露的问题回到讲解阶段重新解释。',
      }, 'practice'),
    ).toBe('开始补讲')

    expect(
      normalizeClassroomActionLabel({
        label: '推送高阶任务',
        instruction: '如果我已掌握当前知识点，请推送更高难度的进阶任务。',
      }, 'adjust'),
    ).toBe('进入进阶学习')
  })

  it('keeps canonical labels stable after normalization', () => {
    expect(
      normalizeClassroomActions([
        {
          id: 'action-1',
          label: '开始讲解',
          instruction: '请根据这次诊断结果开始正式讲解。',
        },
        {
          id: 'action-2',
          label: '开始练习',
          instruction: '请基于当前讲解进入专项练习阶段。',
        },
      ], 'diagnose').map((action) => action.label),
    ).toEqual(['开始讲解', '开始练习'])
  })

  it('replaces unstable raw instructions with canonical classroom instructions', () => {
    expect(
      normalizeClassroomActions([
        {
          id: 'action-1',
          label: '进入下一题练习',
          instruction: '进入下一题练习。',
        },
      ], 'teach')[0],
    ).toEqual({
      id: 'action-1',
      label: '开始练习',
      instruction: buildCanonicalClassroomInstruction('开始练习', 'teach'),
    })
  })
})
