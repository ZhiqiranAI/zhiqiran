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

export function buildCanonicalClassroomInstruction(
  label: string,
  phase?: ClassroomActionPhase,
): string {
  switch (label) {
    case '开始讲解':
      return phase === 'adjust'
        ? '请开始补讲，围绕当前薄弱点重新讲解。'
        : '请开始讲解，围绕当前知识点继续推进课堂。'
    case '开始练习':
      return phase === 'adjust'
        ? '请开始练习，基于刚才的补讲给我一道巩固练习。'
        : '请开始练习，给我一道和当前知识点对应的课堂练习。'
    case '进入评估':
      return '请进入评估，判断我对当前知识点的掌握情况。'
    case '开始补讲':
      return '请开始补讲，针对我当前的薄弱点重新讲解。'
    case '进入进阶学习':
      return '请进入进阶学习，给我更高难度的下一步内容。'
    case '先做诊断小测':
      return '请先做诊断小测，判断我当前的理解状态。'
    case '先抓关键点':
      return '请先抓关键点，告诉我这节课最关键的一点。'
    case '整理课堂总结':
      return '请整理课堂总结，概括这节课的重点、错因和建议。'
    case '重写答案':
      return '请带我重写答案，并给出更规范的表达。'
    default:
      return '请继续当前课堂。'
  }
}

export function normalizeClassroomAction<T extends ClassroomActionDescriptor>(
  action: T,
  phase?: ClassroomActionPhase,
): T {
  const label = normalizeClassroomActionLabel(action, phase)

  return {
    ...action,
    label,
    instruction: buildCanonicalClassroomInstruction(label, phase),
  }
}

export function normalizeClassroomActions<T extends ClassroomActionDescriptor>(
  actions: T[],
  phase?: ClassroomActionPhase,
): T[] {
  return actions.map((action) => normalizeClassroomAction(action, phase))
}
