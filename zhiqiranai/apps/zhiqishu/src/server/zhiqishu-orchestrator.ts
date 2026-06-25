import { randomUUID } from 'node:crypto'

import type { AskMode } from '#/lib/auth'
import type {
  ResponseBlockRecord,
  ResponseBlockType,
  SessionValidationReport,
} from '#/lib/sessions'
import type { ZhiqishuStreamEvent } from '#/lib/zhiqishu-protocol'
import type { QuestionImageAnalysis } from '#/server/zhiqishu-vision'

interface FeatureModule {
  key: 'text' | 'geogebra' | 'chart' | 'illustration' | 'animation'
  label: string
  planningHint: string
  shouldEnable: (input: GenerateResponseInput) => boolean
}

export interface GenerateResponseInput {
  sessionId: string
  responseId: string
  question: string
  mode: AskMode
  features?: string[]
  instruction?: string | null
  imageAnalysis?: QuestionImageAnalysis | null
}

export interface GenerateResponseResult {
  sessionId: string
  responseId: string
  blocks: ResponseBlockRecord[]
  validationReport: SessionValidationReport
  stats: {
    blockCount: number
    hasVerification: boolean
    hasSummary: boolean
    durationMs: number
  }
}

export const AVAILABLE_FEATURES: FeatureModule[] = [
  {
    key: 'text',
    label: '文本讲解',
    planningHint: '生成题目理解、策略分析、步骤说明和总结。',
    shouldEnable: () => true,
  },
  {
    key: 'geogebra',
    label: 'GeoGebra 交互图形',
    planningHint: '对函数、坐标、几何关系生成可交互图形。',
    shouldEnable: (input) =>
      input.features?.includes('geogebra') === true ||
      input.question.includes('函数') ||
      input.question.includes('抛物线') ||
      input.question.includes('几何') ||
      input.question.includes('坐标'),
  },
  {
    key: 'chart',
    label: '图像辅助',
    planningHint: '必要时补充函数图像或关系图帮助学生理解。',
    shouldEnable: (input) =>
      input.features?.includes('chart') === true ||
      input.question.includes('图像') ||
      input.question.includes('坐标') ||
      input.question.includes('统计') ||
      input.question.includes('平均分') ||
      input.question.includes('人数') ||
      input.question.includes('趋势') ||
      input.question.includes('柱状') ||
      input.question.includes('折线') ||
      input.instruction?.includes('画图') === true,
  },
  {
    key: 'illustration',
    label: '示意图',
    planningHint: '适合把抽象关系转成文字示意图或板书提示。',
    shouldEnable: (input) =>
      input.features?.includes('illustration') === true ||
      input.instruction?.includes('示意') === true,
  },
  {
    key: 'animation',
    label: '动画推导',
    planningHint: '需要动画模式时生成关键帧说明与后续任务入口。',
    shouldEnable: (input) => input.mode === 'animation',
  },
]

export function listAvailableFeatures() {
  return AVAILABLE_FEATURES.map((item) => ({
    key: item.key,
    label: item.label,
    planningHint: item.planningHint,
  }))
}

export function generateStructuredResponse(
  input: GenerateResponseInput,
): GenerateResponseResult {
  const startedAt = Date.now()
  const enabledFeatures = AVAILABLE_FEATURES.filter((item) =>
    item.shouldEnable(input),
  )
  const blocks: ResponseBlockRecord[] = []
  let blockOrder = 1
  const linkedVisuals = buildLinkedVisuals(
    enabledFeatures.map((item) => item.key),
  )
  const imageSummary = input.imageAnalysis?.summary.trim()
  const imageObservations = input.imageAnalysis?.observations ?? []

  const sharedIntro = input.instruction
    ? `本次回答基于追问“${input.instruction}”继续展开，并保留与原题一致的知识背景。`
    : `本次回答围绕“${input.question.trim()}”组织讲解，并优先保证学生可读性。`

  blocks.push(
    createBlock({
      responseId: input.responseId,
      blockOrder: blockOrder++,
      blockType: 'problem_understanding',
      title: '题目理解',
      content: {
        text: `${sharedIntro}${imageSummary ? ` 同时结合题图理解：${imageSummary}` : ''} 先识别题目对象、已知条件和需要求解或解释的核心问题。`,
        bullets: [
          '确认题目问的是什么。',
          '确认已知量、关系式与限制条件。',
          '判断是否需要图像、动画或补充说明。',
          ...(imageObservations.length > 0
            ? imageObservations.map((item) => `题图观察：${item}`)
            : []),
        ],
      },
    }),
  )

  blocks.push(
    createBlock({
      responseId: input.responseId,
      blockOrder: blockOrder++,
      blockType: 'strategy_analysis',
      title: '讲解策略',
      content: {
        text: `采用“先识别概念，再拆解步骤，最后回到结论”的结构化讲法。`,
        bullets: [
          `已启用能力：${enabledFeatures.map((item) => item.label).join(' / ')}`,
          input.mode === 'animation'
            ? '结果会额外给出动画关键帧提示，便于后续接动画任务。'
            : '优先输出适合课堂讲解的图文结构。 ',
          imageSummary
            ? input.imageAnalysis?.degradedReason
              ? `图片题链路已启用降级识别：${input.imageAnalysis.degradedReason}`
              : '图片题链路已启用视觉理解结果。'
            : '当前按纯文本题目链路生成。',
          input.instruction
            ? `本次追问重点：${input.instruction}`
            : '默认按首次问答流程输出。 ',
        ].map((item) => item.trim()),
      },
    }),
  )

  blocks.push(
    createBlock({
      responseId: input.responseId,
      blockOrder: blockOrder++,
      blockType: 'step_explanation',
      title: '步骤拆解',
      content: {
        steps: buildStepExplanation(input),
      },
      renderHints: {
        linkedVisuals,
      },
    }),
  )

  if (enabledFeatures.some((item) => item.key === 'geogebra')) {
    blocks.push(
      createBlock({
        responseId: input.responseId,
        blockOrder: blockOrder++,
        blockType: 'geogebra',
        title: 'GeoGebra 交互图形',
        content: {
          text: '可在坐标系中拖拽或观察关键点，帮助理解函数或几何关系。',
          script: buildGeogebraScript(input.question),
        },
        renderHints: {
          anchorKey: 'visual-geogebra',
          config: {
            appName: input.question.includes('几何') ? 'geometry' : 'graphing',
            width: 720,
            height: 420,
            showGrid: true,
            showAxis: true,
            xAxisRange: [-6, 6],
            yAxisRange: [-6, 10],
          },
        },
      }),
    )
  }

  if (enabledFeatures.some((item) => item.key === 'chart')) {
    blocks.push(
      createBlock({
        responseId: input.responseId,
        blockOrder: blockOrder++,
        blockType: 'chart',
        title: '图像辅助建议',
        content: {
          caption:
            '已生成与题目对应的图表配置，可直接查看函数关系、统计分布或变化趋势。',
          prompt:
            '图表支持函数图、双轴统计图、堆叠结构图与多图切换，便于从不同维度讲解同一道题。',
        },
        renderHints: {
          anchorKey: 'visual-chart',
          chart: buildChartHints(input.question),
        },
      }),
    )
  }

  if (enabledFeatures.some((item) => item.key === 'illustration')) {
    blocks.push(
      createBlock({
        responseId: input.responseId,
        blockOrder: blockOrder++,
        blockType: 'illustration',
        title: '示意图说明',
        content: {
          caption: '建议用板书式示意图把变量关系、关键步骤和结论对应起来。',
          prompt: '当前阶段先输出渲染占位，第三阶段会接真实插图生成。',
        },
        renderHints: {
          anchorKey: 'visual-illustration',
          illustration: buildIllustrationHints(input.question),
        },
      }),
    )
  }

  if (enabledFeatures.some((item) => item.key === 'animation')) {
    blocks.push(
      createBlock({
        responseId: input.responseId,
        blockOrder: blockOrder++,
        blockType: 'animation_entry',
        title: '动画推导入口',
        content: {
          caption: '已生成动画模式占位，可继续衔接模板、关键帧和渲染任务。',
          instruction: '建议用三段式关键帧展示“观察 -> 推导 -> 结论”。',
        },
      }),
    )
  }

  blocks.push(
    createBlock({
      responseId: input.responseId,
      blockOrder: blockOrder++,
      blockType: 'verification',
      title: '结果验证',
      content: {
        text: '完成主步骤后，再把答案代回原条件或用另一种思路复核一次，确保没有遗漏。 ',
        bullets: [
          '检查计算结果是否满足原题条件。',
          '检查文字结论是否回答了题目真正的问题。',
          '若是追问，则确认它与上一轮回答保持一致。',
        ].map((item) => item.trim()),
        mistakes: buildCommonMistakes(input.question),
      },
    }),
  )

  blocks.push(
    createBlock({
      responseId: input.responseId,
      blockOrder: blockOrder++,
      blockType: 'summary',
      title: '方法总结',
      content: {
        text: input.instruction
          ? `这次追问的重点是“${input.instruction}”，建议把新方法与上一轮答案对照着看，更容易形成稳定解题模板。`
          : '本轮回答已经按“理解题意 -> 规划方法 -> 拆解步骤 -> 验证总结”的顺序组织，可直接作为正式版 block 渲染输入。',
        bullets: imageSummary
          ? ['已纳入图片题理解结果。', '图文主链路已共享同一份结构化输出。']
          : undefined,
      },
    }),
  )

  const hasRequiredProcess =
    blocks.some((item) => item.blockType === 'problem_understanding') &&
    blocks.some((item) => item.blockType === 'step_explanation') &&
    buildStepExplanation(input).length >= 3

  const validationReport: SessionValidationReport = {
    score:
      hasRequiredProcess && !input.imageAnalysis?.degradedReason
        ? 'pass'
        : 'warn',
    summary: hasRequiredProcess
      ? '回答包含理解、步骤、验证和总结，满足当前阶段结构化输出要求。'
      : '回答已生成，但仍需补足完整过程说明与验证项。',
    checks: [
      '包含题目理解 block',
      '包含步骤讲解 block',
      '包含验证或复核提示',
      '包含总结收束',
      ...(imageSummary ? ['图片题已生成视觉理解结论或降级说明'] : []),
    ],
    mistakes: buildCommonMistakes(input.question),
    qualityRules: [
      '回答不能只有答案，必须包含过程。',
      '至少提供 3 个可理解步骤。',
      '图片题必须包含图像理解结论或明确降级说明。',
    ],
    degradedReason: input.imageAnalysis?.degradedReason ?? null,
  }

  return {
    sessionId: input.sessionId,
    responseId: input.responseId,
    blocks,
    validationReport,
    stats: {
      blockCount: blocks.length,
      hasVerification: true,
      hasSummary: true,
      durationMs: Math.max(120, Date.now() - startedAt),
    },
  }
}

export async function* streamStructuredResponse(
  input: GenerateResponseInput,
): AsyncGenerator<ZhiqishuStreamEvent> {
  const result = generateStructuredResponse(input)

  yield {
    event: 'stage.changed',
    data: {
      stage: 'planning',
      message: '正在分析题目并规划讲解结构。',
    },
  }
  await wait(50)

  yield {
    event: 'stage.changed',
    data: {
      stage: 'generation',
      message: input.instruction
        ? '正在根据追问生成新的结构化讲解。'
        : '正在生成结构化讲解 block。',
    },
  }
  await wait(50)

  for (const block of result.blocks) {
    for (const delta of splitText(buildBlockPreview(block), 28)) {
      yield {
        event: 'block.delta',
        data: {
          responseId: result.responseId,
          blockId: block.id,
          delta,
          blockType: block.blockType,
        },
      }
      await wait(16)
    }

    yield {
      event: 'block.completed',
      data: {
        responseId: result.responseId,
        block,
      },
    }
    await wait(24)
  }

  yield {
    event: 'validation.reported',
    data: {
      responseId: result.responseId,
      report: result.validationReport,
    },
  }
  await wait(16)

  yield {
    event: 'response.completed',
    data: {
      responseId: result.responseId,
      stats: result.stats,
    },
  }
}

function buildStepExplanation(input: GenerateResponseInput) {
  const steps = [
    '先把题目中的已知条件和目标量拆开，避免一开始就直接代公式。',
    '选定最合适的主方法，并说明为什么它比其他方法更直观。',
    '逐步推导中间结论，每一步都标出依据或公式来源。',
    '把中间结论合并成最终答案，并检查是否回答完整。',
  ]

  if (input.instruction) {
    steps.splice(
      1,
      0,
      `针对追问“${input.instruction}”，额外补充另一种解释路径或展开细节。`,
    )
  }

  if (input.mode === 'animation') {
    steps.push('最后把每一步映射为动画关键帧，便于后续生成演示过程。')
  }

  return steps
}

function createBlock(input: {
  responseId: string
  blockOrder: number
  blockType: ResponseBlockType
  title: string
  content: ResponseBlockRecord['content']
  renderHints?: ResponseBlockRecord['renderHints']
}) {
  return {
    id: randomUUID(),
    responseId: input.responseId,
    blockType: input.blockType,
    blockOrder: input.blockOrder,
    title: input.title,
    content: input.content,
    renderHints: input.renderHints ?? {},
    status: 'completed',
  } satisfies ResponseBlockRecord
}

function buildBlockPreview(block: ResponseBlockRecord) {
  if (typeof block.content.text === 'string') {
    return block.content.text
  }

  if (Array.isArray(block.content.steps) && block.content.steps.length > 0) {
    return block.content.steps.join(' ')
  }

  if (
    Array.isArray(block.content.bullets) &&
    block.content.bullets.length > 0
  ) {
    return block.content.bullets.join(' ')
  }

  if (typeof block.content.caption === 'string') {
    return block.content.caption
  }

  return block.title
}

function splitText(value: string, size: number) {
  const chunks: string[] = []
  const trimmed = value.trim()
  if (!trimmed) {
    return chunks
  }

  for (let index = 0; index < trimmed.length; index += size) {
    chunks.push(trimmed.slice(index, index + size))
  }

  return chunks
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function buildLinkedVisuals(featureKeys: Array<FeatureModule['key']>) {
  const links: Array<{ stepIndex: number; anchorKey: string; label: string }> =
    []

  if (featureKeys.includes('geogebra')) {
    links.push({
      stepIndex: 1,
      anchorKey: 'visual-geogebra',
      label: '定位到 GeoGebra 图形',
    })
  }

  if (featureKeys.includes('chart')) {
    links.push({
      stepIndex: 2,
      anchorKey: 'visual-chart',
      label: '查看关系图',
    })
  }

  if (featureKeys.includes('illustration')) {
    links.push({
      stepIndex: 3,
      anchorKey: 'visual-illustration',
      label: '查看示意图',
    })
  }

  return links
}

function buildGeogebraScript(question: string) {
  if (question.includes('抛物线') || question.includes('二次函数')) {
    return ['f(x)=x^2-4x+3', 'A=(1,0)', 'B=(3,0)', 'C=(2,-1)'].join('\n')
  }

  if (question.includes('几何')) {
    return ['A=(0,0)', 'B=(4,0)', 'C=(1,3)', 'Polygon(A,B,C)'].join('\n')
  }

  return ['f(x)=2x+1', 'A=(0,1)', 'B=(2,5)'].join('\n')
}

function buildChartHints(question: string) {
  if (
    question.includes('统计') ||
    question.includes('平均分') ||
    question.includes('人数') ||
    question.includes('频数') ||
    question.includes('柱状')
  ) {
    return {
      kind: 'multi',
      title: '统计图多视图',
      views: [
        {
          label: '分组对比',
          description:
            '并排比较各次统计项的平均分和优秀人数，适合先看离散差异。',
          chart: {
            kind: 'bar',
            title: '统计分组柱状图',
            xLabel: '统计项',
            yLabel: '数值',
            categories: ['第一次', '第二次', '第三次'],
            series: [
              {
                label: '平均分',
                values: [78, 84, 91],
                color: 'rgb(34 211 238)',
              },
              {
                label: '优秀人数',
                values: [8, 12, 16],
                color: 'rgb(251 191 36)',
              },
            ],
            yDomain: [0, 100],
          },
        },
        {
          label: '堆叠结构',
          description: '把总量拆成基础得分与优秀人数叠加，便于解释结构变化。',
          chart: {
            kind: 'stacked-bar',
            title: '统计结构堆叠图',
            xLabel: '统计项',
            yLabel: '结构总量',
            categories: ['第一次', '第二次', '第三次'],
            series: [
              {
                label: '基础得分',
                values: [70, 72, 75],
                color: 'rgb(34 211 238)',
              },
              {
                label: '优秀人数',
                values: [8, 12, 16],
                color: 'rgb(251 191 36)',
              },
            ],
            yDomain: [0, 100],
          },
        },
        {
          label: '双轴联动',
          description: '左轴看平均分，右轴看优秀人数，用不同量纲观察同向变化。',
          chart: {
            kind: 'dual-axis',
            title: '平均分与优秀人数双轴图',
            xLabel: '统计项',
            leftLabel: '平均分',
            rightLabel: '优秀人数',
            categories: ['第一次', '第二次', '第三次'],
            series: [
              {
                label: '平均分',
                values: [78, 84, 91],
                color: 'rgb(34 211 238)',
                axis: 'left',
                presentation: 'bar',
              },
              {
                label: '优秀人数',
                values: [8, 12, 16],
                color: 'rgb(168 85 247)',
                axis: 'right',
                presentation: 'line',
              },
            ],
            leftDomain: [0, 100],
            rightDomain: [0, 20],
            highlights: [
              { label: '增长最明显', index: 2, seriesLabel: '优秀人数' },
            ],
          },
        },
      ],
    }
  }

  if (
    question.includes('趋势') ||
    question.includes('变化') ||
    question.includes('增长') ||
    question.includes('折线')
  ) {
    return {
      kind: 'line',
      title: '变化趋势图',
      xLabel: '阶段',
      yLabel: '数值',
      categories: ['理解题意', '建立关系', '计算验证', '最终总结'],
      series: [
        {
          label: '掌握度',
          values: [42, 58, 76, 88],
          color: 'rgb(168 85 247)',
        },
      ],
      highlights: [{ label: '理解跃迁点', index: 2 }],
      yDomain: [0, 100],
    }
  }

  if (question.includes('抛物线') || question.includes('二次函数')) {
    return {
      kind: 'function',
      title: '二次函数图像',
      equation: 'y = x^2 - 4x + 3',
      xLabel: 'x',
      yLabel: 'y',
      xDomain: [-2, 6],
      yDomain: [-2, 12],
      points: [
        [-1, 8],
        [0, 3],
        [1, 0],
        [2, -1],
        [3, 0],
        [4, 3],
        [5, 8],
      ],
      highlights: [
        { label: '零点 x=1', x: 1, y: 0 },
        { label: '零点 x=3', x: 3, y: 0 },
        { label: '顶点', x: 2, y: -1 },
      ],
    }
  }

  return {
    kind: 'line',
    title: '关系变化图',
    xLabel: '步骤',
    yLabel: '理解程度',
    categories: ['读题', '分析', '求解', '复核'],
    series: [
      {
        label: '理解程度',
        values: [25, 48, 72, 90],
        color: 'rgb(34 211 238)',
      },
    ],
    highlights: [{ label: '关键转折', index: 2 }],
    yDomain: [0, 100],
  }
}

function buildIllustrationHints(question: string) {
  if (
    question.includes('几何') ||
    question.includes('三角形') ||
    question.includes('辅助线') ||
    question.includes('勾股')
  ) {
    const isRightTriangle =
      question.includes('直角') ||
      question.includes('Rt') ||
      question.includes('勾股')
    const needsAuxiliaryLine =
      question.includes('辅助线') ||
      question.includes('中点') ||
      question.includes('高') ||
      question.includes('角平分线')

    return {
      nodes: [
        {
          id: 'given',
          label: isRightTriangle ? '直角三角形已知' : '几何条件',
          x: 50,
          y: 80,
        },
        {
          id: 'relation',
          label: isRightTriangle ? '边角关系' : '图形关系',
          x: 240,
          y: 80,
        },
        {
          id: 'aux',
          label: needsAuxiliaryLine ? '作辅助线' : '结构观察',
          x: 240,
          y: 210,
        },
        {
          id: 'theorem',
          label: isRightTriangle ? '勾股定理' : '定理选择',
          x: 430,
          y: 80,
        },
        {
          id: 'derive',
          label: '列式推导',
          x: 430,
          y: 210,
        },
        {
          id: 'answer',
          label: '求得结论',
          x: 620,
          y: 145,
        },
      ],
      edges: [
        { from: 'given', to: 'relation', label: '读取边与角' },
        {
          from: 'relation',
          to: 'aux',
          label: needsAuxiliaryLine ? '补出隐藏关系' : '定位关键结构',
        },
        { from: 'relation', to: 'theorem', label: '匹配可用定理' },
        { from: 'aux', to: 'derive', label: '转化为可计算形式' },
        { from: 'theorem', to: 'derive', label: '代入条件' },
        { from: 'derive', to: 'answer', label: '得到长度/角度' },
      ],
    }
  }

  return {
    nodes: [
      { id: 'known', label: '已知条件', x: 80, y: 60 },
      {
        id: 'method',
        label: question.includes('几何') ? '图形关系' : '解题方法',
        x: 260,
        y: 60,
      },
      { id: 'steps', label: '步骤展开', x: 260, y: 180 },
      { id: 'answer', label: '最终结论', x: 440, y: 120 },
    ],
    edges: [
      { from: 'known', to: 'method', label: '提取关键信息' },
      { from: 'method', to: 'steps', label: '展开推导' },
      { from: 'steps', to: 'answer', label: '形成答案' },
    ],
  }
}

function buildCommonMistakes(question: string) {
  const mistakes = [
    '只给最终答案，没有解释中间依据。',
    '忽略题目条件中的取值范围或单位。',
  ]

  if (question.includes('函数') || question.includes('坐标')) {
    mistakes.push('画图时没有标清零点、顶点或交点。')
  }

  if (question.includes('几何')) {
    mistakes.push('图形关系判断正确，但缺少定理或辅助线依据。')
  }

  return mistakes
}
