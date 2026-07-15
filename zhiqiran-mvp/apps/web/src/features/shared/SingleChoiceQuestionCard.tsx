import { CircleHelp, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import type { QuestionEvaluationResult } from '@zhiqiran/question-engine'
import type { SingleChoiceQuestionProps } from '@zhiqiran/single-choice-question'
import type { SingleChoiceQuestionContentItem } from '@zhiqiran/mvp-protocol'
import type { ClassroomInteractionEvent } from './classroom-interactions'

type SingleChoiceQuestionCardProps = {
  item: SingleChoiceQuestionContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
  variant?: 'default' | 'embedded'
}

export function SingleChoiceQuestionCard({
  item,
  order,
  onInteraction,
  variant = 'default',
}: SingleChoiceQuestionCardProps) {
  const [evaluation, setEvaluation] = useState<QuestionEvaluationResult<string> | null>(null)
  const [QuestionComponent, setQuestionComponent] = useState<ComponentType<SingleChoiceQuestionProps> | null>(
    null,
  )
  const lastInteractionIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true

    void import('@zhiqiran/single-choice-question').then((module) => {
      if (active) {
        setQuestionComponent(() => module.SingleChoiceQuestion)
      }
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!evaluation || !onInteraction) {
      return
    }

    const interactionId = [
      item.id,
      evaluation.isValid ? 'correct' : 'incorrect',
      evaluation.remainingAttempts ?? 'na',
      evaluation.feedback.message ?? 'no-feedback',
    ].join(':')

    if (lastInteractionIdRef.current === interactionId) {
      return
    }

    lastInteractionIdRef.current = interactionId
    onInteraction({
      id: interactionId,
      itemId: item.id,
      itemTitle: item.title,
      kind: 'single_choice_question',
      outcome: evaluation.isValid ? 'correct' : 'incorrect',
      feedback: evaluation.feedback.message || item.definition.feedback,
      remainingAttempts: evaluation.remainingAttempts ?? undefined,
      detail: item.definition.question,
    })
  }, [evaluation, item.definition.feedback, item.definition.question, item.id, item.title, onInteraction])

  return (
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[20px] p-5'
      }
    >
      <div className="classroom-card-header mb-4 flex items-center gap-3">
        <div className="classroom-card-header-icon rounded-[10px] bg-[var(--accent-soft)] p-2 text-[var(--accent-strong)]">
          <CircleHelp size={18} />
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.22em] text-slate-500 uppercase">
            内容 {order}
          </p>
          <h3 className="text-lg font-semibold text-slate-950">{item.title}</h3>
        </div>
      </div>

      <div className="classroom-card-panel rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 p-4">
        {item.prompt ? (
          <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p>
        ) : null}

        {QuestionComponent ? (
          <div className="single-choice-question-shell">
            <QuestionComponent
              title={item.definition.stem}
              {...item.definition}
              onEvaluationChange={(result: QuestionEvaluationResult<string>) => {
                setEvaluation(result)
              }}
            />
          </div>
        ) : (
          <div className="classroom-inline-panel rounded-[12px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-3 text-sm text-[var(--text-secondary)]">
            正在加载单选题组件...
          </div>
        )}

        {evaluation ? (
          <div className="classroom-inline-panel mt-4 rounded-[12px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-3">
            <div className="flex items-start gap-2">
              <Sparkles size={16} className="mt-1 text-[var(--accent-strong)]" />
              <div className="space-y-1 text-sm leading-7">
                <p className="font-semibold text-[var(--text-primary)]">
                  {evaluation.isValid ? '回答正确，继续保持。' : '这一步还有偏差，先别急着往后走。'}
                </p>
                <p className="text-[var(--text-secondary)]">
                  {evaluation.feedback.message || item.definition.feedback || '继续根据反馈回看本题的关键关系。'}
                </p>
                {typeof evaluation.remainingAttempts === 'number' ? (
                  <p className="text-xs text-[var(--text-tertiary)]">
                    剩余作答次数：{evaluation.remainingAttempts}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}
