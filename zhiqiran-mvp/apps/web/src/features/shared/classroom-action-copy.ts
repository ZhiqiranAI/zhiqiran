export type ClassroomActionPhase = 'diagnose' | 'teach' | 'practice' | 'assess' | 'adjust'

export type ClassroomActionDescriptor = {
  id: string
  label: string
  instruction: string
}

const CANONICAL_LABELS = new Set([
  '开始讲解',
  '开始练习',
  '进入评估',
  '开始补讲',
  '进入进阶学习',
  '先做诊断小测',
  '先抓关键点',
  '整理课堂总结',
  '重写答案',
])

export function normalizeClassroomActionLabel(
  action: Pick<ClassroomActionDescriptor, 'label' | 'instruction'>,
  phase?: ClassroomActionPhase,
): string {
  const label = action.label.trim()
  const instruction = action.instruction.trim()
  const content = `${label} ${instruction}`

  if (CANONICAL_LABELS.has(label)) {
    return label
  }

  if (/进阶|更高难度/.test(content)) {
    return '进入进阶学习'
  }

  if (/评估|掌握情况|掌握度/.test(content)) {
    return '进入评估'
  }

  if (/重写|规范的答案/.test(content)) {
    return '重写答案'
  }

  if (/总结|笔记|整理/.test(content)) {
    return '整理课堂总结'
  }

  if (/补讲|薄弱点|强化|回到讲解|重新解释|重新讲解|拆得更细/.test(content)) {
    return '开始补讲'
  }

  if (/诊断结果|当前理解状态|基础测评|诊断小测/.test(content)) {
    return '先做诊断小测'
  }

  if (/关键点|抓手/.test(content)) {
    return '先抓关键点'
  }

  if (/练习|小测|再来一题|再测|定向练习/.test(content)) {
    return '开始练习'
  }

  if (/讲解|讲依据|解释|主线/.test(content)) {
    return /补讲|薄弱点|回到讲解|重新解释/.test(content) ? '开始补讲' : '开始讲解'
  }

  switch (phase) {
    case 'diagnose':
      return '开始讲解'
    case 'teach':
      return '开始练习'
    case 'practice':
      return '进入评估'
    case 'assess':
      return '开始补讲'
    case 'adjust':
      return '进入进阶学习'
    default:
      return label || '继续课堂'
  }
}

export function normalizeClassroomActions<T extends ClassroomActionDescriptor>(
  actions: T[],
  phase?: ClassroomActionPhase,
): T[] {
  return actions.map((action) => ({
    ...action,
    label: normalizeClassroomActionLabel(action, phase),
  }))
}
