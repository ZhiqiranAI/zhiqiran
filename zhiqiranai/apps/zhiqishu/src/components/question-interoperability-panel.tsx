import {
  DEFAULT_QUESTION_PLAYGROUND_PRESET_ID,
  QuestionPlayground,
} from '@zhiqiran/question-playground'
import type { QuestionPlaygroundRenderState } from '@zhiqiran/question-playground'
import { Link2, Sparkles } from 'lucide-react'
import { useState } from 'react'

import {
  DEFAULT_ZHIQISHU_QUESTION_PRESET_ID,
  ZHIQISHU_QUESTION_INTEGRATION_FIXTURES,
} from '#/lib/question-integration-fixtures'

const initialPlaygroundState: QuestionPlaygroundRenderState = {
  presetId: DEFAULT_QUESTION_PLAYGROUND_PRESET_ID,
  activeType: 'numeric_input_question',
  descriptor: {} as QuestionPlaygroundRenderState['descriptor'],
  sessionStatus: 'idle',
  evaluation: null,
}

export function QuestionInteroperabilityPanel() {
  const [playgroundState, setPlaygroundState] =
    useState<QuestionPlaygroundRenderState>(initialPlaygroundState)

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-[28px] border border-white/10 bg-white/5 p-5 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-200">
            D6 / D7
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">
            Question Playground 联调页
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-300">
            当前页面直接消费 `@zhiqiran/question-playground`。这条链路会在
            `zhiqishu`
            中复用正式题型组件、评分器与结果面板，验证渲染、作答、评分与反馈闭环。
          </p>
        </div>
        <div className="rounded-[24px] border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm leading-6 text-cyan-50">
          <div className="flex items-center gap-2 font-medium text-cyan-100">
            <Link2 className="h-4 w-4" />
            当前联调状态
          </div>
          <dl className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <dt className="text-cyan-50/80">Preset</dt>
              <dd className="font-medium text-white">
                {playgroundState.presetId}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-cyan-50/80">Question Type</dt>
              <dd className="font-medium text-white">
                {playgroundState.activeType}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-cyan-50/80">Session Status</dt>
              <dd className="font-medium text-white">
                {playgroundState.sessionStatus}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4">
              <dt className="text-cyan-50/80">Score</dt>
              <dd className="font-medium text-white">
                {typeof playgroundState.evaluation?.scoreResult.score ===
                'number'
                  ? playgroundState.evaluation.scoreResult.score
                  : '未提交'}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
        <div className="flex items-center gap-2 text-lg font-medium text-white">
          <Sparkles className="h-5 w-5 text-cyan-300" />
          推荐联调 fixture
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {ZHIQISHU_QUESTION_INTEGRATION_FIXTURES.map((fixture) => (
            <article
              key={fixture.fixtureId}
              className="rounded-[24px] border border-white/10 bg-white/5 p-4"
            >
              <div className="text-sm font-semibold text-white">
                {fixture.title}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                {fixture.description}
              </p>
              <div className="mt-4 space-y-2 text-xs leading-6 text-slate-400">
                <div>路由：{fixture.routePath}</div>
                <div>Preset：{fixture.presetId}</div>
                <div>作答步骤：{fixture.sampleAnswer}</div>
                <div>预期结果：{fixture.expectedOutcome}</div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <QuestionPlayground
        title="Zhiqishu Question Playground"
        defaultPresetId={DEFAULT_ZHIQISHU_QUESTION_PRESET_ID}
        onStateChange={setPlaygroundState}
      />
    </div>
  )
}
