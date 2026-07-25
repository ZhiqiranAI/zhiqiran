import type { AskStreamRequest, Subject, WenTaskType } from '@zhiqiran/mvp-protocol'

export type ExampleTask = {
  id: string
  title: string
  question: string
  sourceText: string
  taskType?: WenTaskType
  explainMode?: 'text_plus' | 'interactive'
}

export type SubjectConfig = {
  subject: Subject
  name: string
  slogan: string
  description: string
  placeholder: string
  quickActions: string[]
  examples: ExampleTask[]
}

export const subjectConfigs: Record<Subject, SubjectConfig> = {
  shu: {
    subject: 'shu',
    name: '知其数',
    slogan: '让推导过程看得见',
    description: '围绕题目理解、分步推导、图形表达、验证与复盘，输出适合教学的数学内容单元。',
    placeholder: '输入一道数学题，或上传题图后让我讲清楚思路、步骤、验证与图形关系。',
    quickActions: ['换一种方法', '展开这一步', '给我画图说明', '给我一个复盘版'],
    examples: [
      {
        id: 'shu-example-1',
        title: '二次函数顶点最值',
        question: '请讲解这道函数题，并用图像说明顶点和对称轴。',
        sourceText:
          '已知二次函数 y = x^2 - 4x + 3，求它的顶点坐标、对称轴，并判断当 x 取何值时函数值最小。',
        explainMode: 'interactive',
      },
      {
        id: 'shu-example-2',
        title: '一元二次方程求解',
        question: '请像老师一样分步讲解这道方程题。',
        sourceText: '解方程：x^2 - 5x + 6 = 0，并验证结果。',
      },
      {
        id: 'shu-example-3',
        title: '等腰三角形辅助线证明',
        question: '请分析思路，并告诉我为什么要作辅助线。',
        sourceText:
          '在等腰三角形 ABC 中，AB = AC，点 D 在 BC 上，求证：若 AD 平分∠BAC，则 BD = DC。',
        explainMode: 'interactive',
      },
    ],
  },
  wen: {
    subject: 'wen',
    name: '知其文',
    slogan: '把语文学习讲得更明白',
    description: '围绕文本依据、分析过程、规范表达与迁移总结，输出适合语文学习的教学内容单元。',
    placeholder: '输入阅读题、古诗文、作文题或语言运用任务，也可以上传图片让我先识别再讲解。',
    quickActions: ['压缩成答题点', '换更规范的表达', '解释这句原文', '生成提纲版'],
    examples: [
      {
        id: 'wen-example-1',
        title: '散文句子赏析',
        question: '请定位原文依据并生成规范答案。',
        sourceText:
          '原文：母亲总在清晨把院子打扫得很安静，树影落在青石板上，像一层轻轻铺开的水。题目：请分析“像一层轻轻铺开的水”这句话的表达效果。',
        taskType: 'modern_reading',
      },
      {
        id: 'wen-example-2',
        title: '《陋室铭》逐句讲解',
        question: '请逐句讲解并总结主旨。',
        sourceText:
          '《陋室铭》：山不在高，有仙则名。水不在深，有龙则灵。斯是陋室，惟吾德馨。',
        taskType: 'classical_chinese',
      },
      {
        id: 'wen-example-3',
        title: '命题作文审题立意',
        question: '请完成审题、立意和提纲。',
        sourceText: '作文题：以“慢下来，才能看见”为题，写一篇记叙文。',
        taskType: 'essay_coaching',
      },
      {
        id: 'wen-example-4',
        title: '扩写句子训练',
        question: '请给我规则说明、基础版答案和高分版表达。',
        sourceText:
          '语言运用题：请将“春天来了，花开了，鸟叫了”扩写成一段富有画面感的话，要求至少运用一种修辞手法。',
        taskType: 'language_training',
      },
    ],
  },
}

export function createTaskHint(input: AskStreamRequest, subject: Subject): string {
  const config = subjectConfigs[subject]
  return [
    `学科：${config.name}`,
    `用户问题：${input.question}`,
    input.taskType ? `任务类型：${input.taskType}` : '',
    input.options?.teachingMode ? `教学模式：${input.options.teachingMode}` : '',
    input.options?.preferredComponents?.length
      ? `优先组件：${input.options.preferredComponents.join('、')}`
      : '',
    input.options?.explainMode ? `讲解模式：${input.options.explainMode}` : '',
    input.options?.audience ? `受众：${input.options.audience}` : '',
    input.options?.outlineMode ? `大纲模式：${input.options.outlineMode}` : '',
    input.options?.detailLevel ? `细致程度：${input.options.detailLevel}` : '',
    typeof input.options?.preferMindMap === 'boolean'
      ? `思维导图偏好：${input.options.preferMindMap ? '积极生成' : '按需生成'}`
      : '',
    input.options?.preferredGeoGebraCount
      ? `GeoGebra 期望数量：${input.options.preferredGeoGebraCount}`
      : '',
  ]
    .filter(Boolean)
    .join('\n')
}
