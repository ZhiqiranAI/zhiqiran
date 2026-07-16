import type { WenTaskType } from '@zhiqiran/mvp-protocol'
import type { TeachingMode } from '../shared/workspace-preferences'

export type WenTaskDefinition = {
  id: WenTaskType
  label: string
  shortLabel: string
  description: string
  notePlaceholder: string
  classroomPlaceholder: string
  noteDescription: string
  classroomDescription: string
  quickActions: string[]
}

export const wenTaskDefinitions: Record<WenTaskType, WenTaskDefinition> = {
  modern_reading: {
    id: 'modern_reading',
    label: '现代文阅读',
    shortLabel: '阅读理解',
    description: '适合围绕原文依据、表达效果、答题思路和规范答案展开讲解。',
    notePlaceholder:
      '输入现代文阅读题、原文片段或题干要求，我会先梳理题意、定位依据，再组织规范答案。',
    classroomPlaceholder:
      '输入现代文阅读题或原文片段，我会按课堂节奏组织题意拆解、依据定位、小测和表达训练。',
    noteDescription: '先梳理题意与依据，再沉淀成可复习的结构化阅读笔记。',
    classroomDescription: '围绕题意、依据、分析和表达组织互动课堂，边学边练边调整。',
    quickActions: ['定位原文依据', '分析表达效果', '压缩成得分点', '换成更规范的答案'],
  },
  classical_chinese: {
    id: 'classical_chinese',
    label: '古诗文讲解',
    shortLabel: '古诗文',
    description: '适合做字词句讲解、翻译、主旨情感分析和答题模板整理。',
    notePlaceholder:
      '输入古诗词、文言文题目或原文，我会按字词、句意、手法/情感和答题模板组织讲解。',
    classroomPlaceholder:
      '输入古诗词或文言文任务，我会按课堂节奏组织逐句讲解、小测和答题训练。',
    noteDescription: '适合沉淀逐句讲解、翻译、主旨分析和答题模板。',
    classroomDescription: '先判断理解薄弱点，再围绕字词句、情感主旨和答题模板带学。',
    quickActions: ['逐句翻译', '解释关键词', '总结主旨情感', '给我答题模板'],
  },
  essay_coaching: {
    id: 'essay_coaching',
    label: '作文辅导',
    shortLabel: '作文',
    description: '适合完成审题、立意、提纲、段落建议和表达优化。',
    notePlaceholder:
      '输入作文题、材料或草稿，我会先做审题和立意，再给提纲、段落建议和表达优化。',
    classroomPlaceholder:
      '输入作文题或草稿，我会按课堂节奏组织审题、立意、小测和提纲推进。',
    noteDescription: '适合把作文题拆成审题、立意、提纲和表达建议的完整笔记。',
    classroomDescription: '围绕审题判断、立意选择、提纲搭建和表达优化组织互动辅导。',
    quickActions: ['帮我审题立意', '先出一版提纲', '补充段落建议', '改写得更有文采'],
  },
  language_training: {
    id: 'language_training',
    label: '语言运用',
    shortLabel: '表达训练',
    description: '适合病句、仿写、压缩概括、主观题表达和规范答案训练。',
    notePlaceholder:
      '输入语言运用题、主观题表达要求或病句修改任务，我会整理规则、答案和易错点。',
    classroomPlaceholder:
      '输入语言运用任务，我会按课堂节奏组织规则说明、表达训练和阶段评估。',
    noteDescription: '适合沉淀规则说明、参考答案、表达优化和易错点提醒。',
    classroomDescription: '先判断规则掌握度，再围绕表达训练、小测和纠偏推进课堂。',
    quickActions: ['解释题目规则', '给我基础版答案', '改成高分表达', '总结易错点'],
  },
}

export const defaultWenTaskType: WenTaskType = 'modern_reading'

export function getWenTaskDefinition(taskType: WenTaskType | string | undefined) {
  if (taskType && taskType in wenTaskDefinitions) {
    return wenTaskDefinitions[taskType as WenTaskType]
  }

  return wenTaskDefinitions[defaultWenTaskType]
}

export function getWenTaskPlaceholder(taskType: WenTaskType | string | undefined, mode: TeachingMode) {
  const task = getWenTaskDefinition(taskType)
  return mode === 'classroom' ? task.classroomPlaceholder : task.notePlaceholder
}

export function getWenTaskDescription(taskType: WenTaskType | string | undefined, mode: TeachingMode) {
  const task = getWenTaskDefinition(taskType)
  return mode === 'classroom' ? task.classroomDescription : task.noteDescription
}
