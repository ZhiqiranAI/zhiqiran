export interface QuestionIntegrationFixture {
  readonly fixtureId: string
  readonly presetId: string
  readonly routePath: string
  readonly title: string
  readonly description: string
  readonly sampleAnswer: string
  readonly expectedOutcome: string
}

export const ZHIQISHU_QUESTION_INTEGRATION_FIXTURES: readonly QuestionIntegrationFixture[] =
  [
    {
      fixtureId: 'zhiqishu-numeric-input-flow',
      presetId: 'numeric-input-basic',
      routePath: '/app/questions',
      title: 'numeric_input_question 联调链路',
      description:
        '使用数字题预设验证渲染、提交、评分和反馈是否在消费工程中闭环。',
      sampleAnswer: '将唯一输入框填写为 4 并提交。',
      expectedOutcome: '结果面板返回 score=1，预览区展示“回答正确”。',
    },
    {
      fixtureId: 'zhiqishu-formula-input-flow',
      presetId: 'formula-input-equivalence',
      routePath: '/app/questions',
      title: 'formula_input_question 联调链路',
      description:
        '使用公式题预设验证消费工程中的公式输入、等价判定、评分与反馈是否闭环。',
      sampleAnswer: '依次点击 y、+、x 输入等价公式并提交。',
      expectedOutcome: '结果面板返回 score=1，预览区展示“公式等价”。',
    },
  ]

export const DEFAULT_ZHIQISHU_QUESTION_PRESET_ID =
  ZHIQISHU_QUESTION_INTEGRATION_FIXTURES[0]?.presetId ?? 'numeric-input-basic'
