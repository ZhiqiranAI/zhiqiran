import { BookMarked, FunctionSquare, PencilRuler, Shapes } from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { QuestionEvaluationResult } from '@zhiqiran/question-engine'
import type {
  FormulaInputQuestionContentItem,
  FunctionPlotterContentItem,
  GeometryLabContentItem,
  TeachingAssistContentItem,
} from '@zhiqiran/mvp-protocol'
import type { ClassroomInteractionEvent } from './classroom-interactions'

export function FormulaInputQuestionCard({
  item,
  order,
  onInteraction,
}: {
  item: FormulaInputQuestionContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
}) {
  const [QuestionComponent, setQuestionComponent] = useState<ComponentType<any> | null>(null)
  const [evaluation, setEvaluation] = useState<QuestionEvaluationResult<string> | null>(null)
  const lastInteractionIdRef = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    void import('@zhiqiran/formula-input-question').then((module) => {
      if (active) {
        setQuestionComponent(() => module.FormulaInputQuestion)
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
      kind: 'formula_input_question',
      outcome: evaluation.isValid ? 'correct' : 'incorrect',
      feedback: evaluation.feedback.message,
      remainingAttempts: evaluation.remainingAttempts ?? undefined,
      detail: item.definition.stem,
    })
  }, [evaluation, item.definition.stem, item.id, item.title, onInteraction])

  return (
    <section className="app-shell-surface rounded-[26px] p-5">
      <CardHeader icon={<PencilRuler size={18} />} title={item.title} order={order} />
      <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {QuestionComponent ? (
          <QuestionComponent
            title={item.definition.stem}
            {...item.definition}
            onEvaluationChange={(result: QuestionEvaluationResult<string>) => {
              setEvaluation(result)
            }}
          />
        ) : (
          <LoadingBox label="正在加载公式作答组件..." />
        )}
      </div>
    </section>
  )
}

export function FunctionPlotterCard({
  item,
  order,
  onInteraction,
}: {
  item: FunctionPlotterContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
}) {
  const [PlotterComponent, setPlotterComponent] = useState<ComponentType<any> | null>(null)
  const interactionTriggeredRef = useRef(false)

  useEffect(() => {
    let active = true
    void import('@zhiqiran/function-algebra').then((module) => {
      if (active) {
        setPlotterComponent(() => module.FunctionPlotterLite)
      }
    })
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="app-shell-surface rounded-[26px] p-5">
      <CardHeader icon={<FunctionSquare size={18} />} title={item.title} order={order} />
      <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {PlotterComponent ? (
          <PlotterComponent
            {...item.config}
            interactivePoints={[]}
            linkedSliders={[]}
            referenceLines={[]}
            shadedRegions={[]}
            comparison={null}
            onInteractivePointsChange={(points: unknown[]) => {
              if (interactionTriggeredRef.current || !onInteraction || points.length === 0) {
                return
              }

              interactionTriggeredRef.current = true
              onInteraction({
                id: `${item.id}:plotter-progress`,
                itemId: item.id,
                itemTitle: item.title,
                kind: 'function_plotter',
                outcome: 'progress',
                detail: '学生已经在函数图板上进行了拖动或观察操作。',
              })
            }}
          />
        ) : (
          <LoadingBox label="正在加载函数图板..." />
        )}
      </div>
    </section>
  )
}

export function GeometryLabCard({
  item,
  order,
}: {
  item: GeometryLabContentItem
  order: number
}) {
  const [GeometryComponent, setGeometryComponent] = useState<ComponentType<any> | null>(null)

  useEffect(() => {
    let active = true
    void import('@zhiqiran/geometry-lab').then((module) => {
      if (!active) {
        return
      }

      const component =
        item.variant === 'circle_lab'
          ? module.CircleLab
          : item.variant === 'polygon_lab'
            ? module.PolygonLab
            : module.TriangleLab

      setGeometryComponent(() => component)
    })
    return () => {
      active = false
    }
  }, [item.variant])

  return (
    <section className="app-shell-surface rounded-[26px] p-5">
      <CardHeader icon={<Shapes size={18} />} title={item.title} order={order} />
      <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {GeometryComponent ? <GeometryComponent {...item.config} /> : <LoadingBox label="正在加载几何实验板..." />}
      </div>
    </section>
  )
}

export function TeachingAssistCard({
  item,
  order,
  onInteraction,
  variant = 'default',
}: {
  item: TeachingAssistContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
  variant?: 'default' | 'compact'
}) {
  const [KnowledgeCardComponent, setKnowledgeCardComponent] = useState<ComponentType<any> | null>(null)
  const [StepsPanelComponent, setStepsPanelComponent] = useState<ComponentType<any> | null>(null)

  useEffect(() => {
    let active = true
    void import('@zhiqiran/teaching-assist').then((module) => {
      if (active) {
        setKnowledgeCardComponent(() => module.KnowledgeCard)
        setStepsPanelComponent(() => module.StepsPanel)
      }
    })
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="app-shell-surface rounded-[26px] p-5">
      <CardHeader icon={<BookMarked size={18} />} title={item.title} order={order} />
      <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        <div className={variant === 'compact' ? 'grid gap-4' : 'grid gap-4 xl:grid-cols-[0.88fr_1.12fr]'}>
          <div>
            {KnowledgeCardComponent && item.knowledgeCard ? (
              <KnowledgeCardComponent
                {...item.knowledgeCard}
                onPin={() =>
                  onInteraction?.({
                    id: `${item.id}:pin`,
                    itemId: item.id,
                    itemTitle: item.title,
                    kind: 'teaching_assist',
                    outcome: 'progress',
                    detail: '学生固定了当前知识提示卡。',
                  })
                }
              />
            ) : (
              <LoadingBox label="正在加载知识卡..." />
            )}
          </div>
          <div>
            {StepsPanelComponent && item.stepsPanel ? (
              <StepsPanelComponent
                {...item.stepsPanel}
                onReplay={() =>
                  onInteraction?.({
                    id: `${item.id}:replay`,
                    itemId: item.id,
                    itemTitle: item.title,
                    kind: 'teaching_assist',
                    outcome: 'progress',
                    detail: '学生主动回放了步骤讲解。',
                  })
                }
              />
            ) : (
              <LoadingBox label="正在加载步骤条..." />
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

function CardHeader({
  icon,
  title,
  order,
}: {
  icon: ReactNode
  title: string
  order: number
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <div className="rounded-2xl bg-[var(--accent-soft)] p-2 text-[var(--accent-strong)]">{icon}</div>
      <div>
        <p className="text-xs font-semibold tracking-[0.22em] text-slate-500 uppercase">内容 {order}</p>
        <h3 className="text-lg font-semibold text-slate-950">{title}</h3>
      </div>
    </div>
  )
}

function LoadingBox({ label }: { label: string }) {
  return (
    <div className="rounded-[18px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-3 text-sm text-[var(--text-secondary)]">
      {label}
    </div>
  )
}
