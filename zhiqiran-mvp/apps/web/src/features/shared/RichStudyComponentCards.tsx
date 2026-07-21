import {
  ArrowUpDown,
  BookMarked,
  ChartScatter,
  CircleEllipsis,
  FunctionSquare,
  ListChecks,
  MessageSquareQuote,
  PenLine,
  PencilRuler,
  Shapes,
  SlidersHorizontal,
} from 'lucide-react'
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react'
import type { QuestionEvaluationResult } from '@zhiqiran/question-engine'
import type {
  DragOrderQuestionContentItem,
  EquationBuildingQuestionContentItem,
  FormulaInputQuestionContentItem,
  FractionBuildingQuestionContentItem,
  FreeResponseQuestionContentItem,
  FunctionPlotterContentItem,
  GraphPlottingQuestionContentItem,
  GeometryConstructionQuestionContentItem,
  GeometryLabContentItem,
  MultipleChoiceQuestionContentItem,
  NumberLineQuestionContentItem,
  NumericInputQuestionContentItem,
  ParameterSliderGroupContentItem,
  StepwiseSolutionQuestionContentItem,
  TeachingAssistContentItem,
} from '@zhiqiran/mvp-protocol'
import type { ClassroomInteractionEvent } from './classroom-interactions'

const SLIDER_DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const SLIDER_DEBUG_SESSION_ID = 'slider-plot-sync'
const SLIDER_DEBUG_RUN_ID = 'pre-fix'
let canReportSliderPlotDebugEvent = true

function isSliderDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportSliderPlotDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isSliderDebugEnabled() || !canReportSliderPlotDebugEvent) {
    return
  }

  fetch(SLIDER_DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: SLIDER_DEBUG_SESSION_ID,
      runId: SLIDER_DEBUG_RUN_ID,
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportSliderPlotDebugEvent = false
  })
}

export function FormulaInputQuestionCard({
  item,
  order,
  onInteraction,
  variant = 'default',
}: {
  item: FormulaInputQuestionContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
  variant?: 'default' | 'embedded'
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
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={<PencilRuler size={18} />} title={item.title} order={order} />
      <div className="classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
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
  parameterValues,
  preferLargeCanvas = false,
  variant = 'default',
}: {
  item: FunctionPlotterContentItem
  order: number
  onInteraction?: (event: ClassroomInteractionEvent) => void
  parameterValues?: Record<string, number>
  preferLargeCanvas?: boolean
  variant?: 'default' | 'embedded'
}) {
  const [PlotterComponent, setPlotterComponent] = useState<ComponentType<any> | null>(null)
  const interactionTriggeredRef = useRef(false)
  const panelRef = useRef<HTMLDivElement | null>(null)
  const [canvasWidth, setCanvasWidth] = useState<number | undefined>(undefined)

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

  useEffect(() => {
    if (variant !== 'embedded' || !panelRef.current || typeof window === 'undefined') {
      return
    }

    const element = panelRef.current

    const updateSize = () => {
      const nextWidth = Math.max(420, Math.floor(element.clientWidth - (preferLargeCanvas ? 12 : 28)))
      setCanvasWidth(nextWidth)
    }

    updateSize()

    const observer = new ResizeObserver(() => {
      updateSize()
    })
    observer.observe(element)

    return () => {
      observer.disconnect()
    }
  }, [preferLargeCanvas, variant])

  const resolvedWidth =
    variant === 'embedded'
      ? canvasWidth ?? (preferLargeCanvas ? 860 : 520)
      : undefined
  const resolvedHeight =
    variant === 'embedded'
      ? preferLargeCanvas
        ? Math.max(420, Math.floor((resolvedWidth ?? 860) * 0.58))
        : 300
      : undefined

  useEffect(() => {
    // #region debug-point H2:function-plotter-props
    reportSliderPlotDebugEvent({
      hypothesisId: 'H2',
      location: 'RichStudyComponentCards.tsx:FunctionPlotterCard',
      msg: '[DEBUG] function plotter received parameter values',
      data: {
        itemId: item.id,
        itemTitle: item.title,
        parameterValues,
        hasParameterValues: Boolean(parameterValues && Object.keys(parameterValues).length),
        configKeys: Object.keys(item.config),
        functions: item.config.functions.map((fn) => ({
          id: fn.id,
          expr: fn.expr,
          label: fn.label,
        })),
        linkedSliders: item.config.linkedSliders,
      },
    })
    // #endregion
  }, [item.config, item.id, item.title, parameterValues])

  return (
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={<FunctionSquare size={18} />} title={item.title} order={order} />
      <div
        ref={panelRef}
        className={`classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4 ${
          preferLargeCanvas ? 'classroom-plotter-panel-large' : ''
        }`}
      >
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {PlotterComponent ? (
          <PlotterComponent
            {...item.config}
            title=""
            compact
            width={resolvedWidth}
            height={resolvedHeight}
            style={preferLargeCanvas ? { minHeight: '100%' } : undefined}
            parameterValues={parameterValues}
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
  variant = 'default',
}: {
  item: GeometryLabContentItem
  order: number
  variant?: 'default' | 'embedded'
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
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={<Shapes size={18} />} title={item.title} order={order} />
      <div className="classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {GeometryComponent ? (
          <GeometryComponent {...item.config} title="" compact />
        ) : (
          <LoadingBox label="正在加载几何实验板..." />
        )}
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
  variant?: 'default' | 'compact' | 'embedded'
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
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={<BookMarked size={18} />} title={item.title} order={order} />
      <div className="classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        <div className={variant === 'compact' || variant === 'embedded' ? 'grid gap-4' : 'grid gap-4 xl:grid-cols-[0.88fr_1.12fr]'}>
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
    <div className="classroom-card-header mb-4 flex items-center gap-3">
      <div className="classroom-card-header-icon rounded-2xl bg-[var(--accent-soft)] p-2 text-[var(--accent-strong)]">{icon}</div>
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

type GenericQuestionItem =
  | MultipleChoiceQuestionContentItem
  | NumericInputQuestionContentItem
  | DragOrderQuestionContentItem
  | EquationBuildingQuestionContentItem
  | FractionBuildingQuestionContentItem
  | NumberLineQuestionContentItem
  | GraphPlottingQuestionContentItem
  | GeometryConstructionQuestionContentItem
  | FreeResponseQuestionContentItem
  | StepwiseSolutionQuestionContentItem

type QuestionModuleName =
  | '@zhiqiran/multiple-choice-question'
  | '@zhiqiran/numeric-input-question'
  | '@zhiqiran/drag-order-question'
  | '@zhiqiran/equation-building-question'
  | '@zhiqiran/fraction-building-question'
  | '@zhiqiran/number-line-question'
  | '@zhiqiran/graph-plotting-question'
  | '@zhiqiran/geometry-construction-question'
  | '@zhiqiran/free-response-question'
  | '@zhiqiran/stepwise-solution-question'

type QuestionExportName =
  | 'MultipleChoiceQuestion'
  | 'NumericInputQuestion'
  | 'DragOrderQuestion'
  | 'EquationBuildingQuestion'
  | 'FractionBuildingQuestion'
  | 'NumberLineQuestion'
  | 'GraphPlottingQuestion'
  | 'GeometryConstructionQuestion'
  | 'FreeResponseQuestion'
  | 'StepwiseSolutionQuestion'

const questionModuleLoaders: Record<QuestionModuleName, () => Promise<Record<string, unknown>>> = {
  '@zhiqiran/multiple-choice-question': () => import('@zhiqiran/multiple-choice-question'),
  '@zhiqiran/numeric-input-question': () => import('@zhiqiran/numeric-input-question'),
  '@zhiqiran/drag-order-question': () => import('@zhiqiran/drag-order-question'),
  '@zhiqiran/equation-building-question': () => import('@zhiqiran/equation-building-question'),
  '@zhiqiran/fraction-building-question': () => import('@zhiqiran/fraction-building-question'),
  '@zhiqiran/number-line-question': () => import('@zhiqiran/number-line-question'),
  '@zhiqiran/graph-plotting-question': () => import('@zhiqiran/graph-plotting-question'),
  '@zhiqiran/geometry-construction-question': () => import('@zhiqiran/geometry-construction-question'),
  '@zhiqiran/free-response-question': () => import('@zhiqiran/free-response-question'),
  '@zhiqiran/stepwise-solution-question': () => import('@zhiqiran/stepwise-solution-question'),
}

function GenericQuestionCard({
  item,
  order,
  icon,
  loadingLabel,
  moduleName,
  exportName,
  variant = 'default',
}: {
  item: GenericQuestionItem
  order: number
  icon: ReactNode
  loadingLabel: string
  moduleName: QuestionModuleName
  exportName: QuestionExportName
  variant?: 'default' | 'embedded'
}) {
  const [QuestionComponent, setQuestionComponent] = useState<ComponentType<any> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [evaluation, setEvaluation] = useState<QuestionEvaluationResult<any> | Record<string, any> | null>(null)

  useEffect(() => {
    let active = true
    setQuestionComponent(null)
    setLoadError(null)
    void questionModuleLoaders[moduleName]()
      .then((module) => {
        const resolvedExport = module[exportName]
        if (!active) {
          return
        }

        if (!resolvedExport) {
          setLoadError('题型组件导出缺失，请稍后重试。')
          return
        }

        setQuestionComponent(() => resolvedExport as ComponentType<any>)
      })
      .catch(() => {
        if (active) {
          setLoadError('题型组件加载失败，请刷新后重试。')
        }
      })

    return () => {
      active = false
    }
  }, [exportName, moduleName])

  const evaluationSummary = normalizeEvaluation(evaluation)

  return (
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={icon} title={item.title} order={order} />
      <div className="classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {QuestionComponent ? (
          <QuestionComponent
            title={item.definition.stem}
            {...item.definition}
            onEvaluationChange={(result: Record<string, any>) => setEvaluation(result)}
          />
        ) : loadError ? (
          <LoadingBox label={loadError} />
        ) : (
          <LoadingBox label={loadingLabel} />
        )}

        {evaluationSummary ? (
          <div className="classroom-inline-panel mt-4 rounded-[18px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-3">
            <div className="space-y-1 text-sm leading-7">
              <p className="font-semibold text-[var(--text-primary)]">
                {evaluationSummary.correct ? '当前结果可接受。' : '这一步还有待修正。'}
              </p>
              <p className="text-[var(--text-secondary)]">
                {evaluationSummary.message || '已经记录本次作答结果，可以继续根据反馈调整。'}
              </p>
              {typeof evaluationSummary.remainingAttempts === 'number' ? (
                <p className="text-xs text-[var(--text-tertiary)]">
                  剩余作答次数：{evaluationSummary.remainingAttempts}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  )
}

function normalizeEvaluation(
  evaluation: QuestionEvaluationResult<any> | Record<string, any> | null,
): { correct: boolean; message?: string; remainingAttempts?: number | null } | null {
  if (!evaluation) {
    return null
  }

  return {
    correct: Boolean(
      'isValid' in evaluation
        ? evaluation.isValid
        : evaluation.scoreResult && typeof evaluation.scoreResult === 'object'
          ? evaluation.scoreResult.isCorrect
          : false,
    ),
    message:
      typeof evaluation.feedback === 'object' && evaluation.feedback
        ? (evaluation.feedback as { message?: string }).message
        : undefined,
    remainingAttempts:
      typeof evaluation.remainingAttempts === 'number' || evaluation.remainingAttempts === null
        ? evaluation.remainingAttempts
        : undefined,
  }
}

export function MultipleChoiceQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: MultipleChoiceQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<ListChecks size={18} />}
      loadingLabel="正在加载多选题组件..."
      moduleName="@zhiqiran/multiple-choice-question"
      exportName="MultipleChoiceQuestion"
      variant={variant}
    />
  )
}

export function NumericInputQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: NumericInputQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<PenLine size={18} />}
      loadingLabel="正在加载数字填空组件..."
      moduleName="@zhiqiran/numeric-input-question"
      exportName="NumericInputQuestion"
      variant={variant}
    />
  )
}

export function DragOrderQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: DragOrderQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<ArrowUpDown size={18} />}
      loadingLabel="正在加载步骤排序组件..."
      moduleName="@zhiqiran/drag-order-question"
      exportName="DragOrderQuestion"
      variant={variant}
    />
  )
}

export function EquationBuildingQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: EquationBuildingQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<PencilRuler size={18} />}
      loadingLabel="正在加载方程拼装组件..."
      moduleName="@zhiqiran/equation-building-question"
      exportName="EquationBuildingQuestion"
      variant={variant}
    />
  )
}

export function FractionBuildingQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: FractionBuildingQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<BookMarked size={18} />}
      loadingLabel="正在加载分数拼装组件..."
      moduleName="@zhiqiran/fraction-building-question"
      exportName="FractionBuildingQuestion"
      variant={variant}
    />
  )
}

export function NumberLineQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: NumberLineQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<PenLine size={18} />}
      loadingLabel="正在加载数轴作答组件..."
      moduleName="@zhiqiran/number-line-question"
      exportName="NumberLineQuestion"
      variant={variant}
    />
  )
}

export function GraphPlottingQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: GraphPlottingQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<ChartScatter size={18} />}
      loadingLabel="正在加载图像作答组件..."
      moduleName="@zhiqiran/graph-plotting-question"
      exportName="GraphPlottingQuestion"
      variant={variant}
    />
  )
}

export function GeometryConstructionQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: GeometryConstructionQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<Shapes size={18} />}
      loadingLabel="正在加载几何作图组件..."
      moduleName="@zhiqiran/geometry-construction-question"
      exportName="GeometryConstructionQuestion"
      variant={variant}
    />
  )
}

export function FreeResponseQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: FreeResponseQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<MessageSquareQuote size={18} />}
      loadingLabel="正在加载简答题组件..."
      moduleName="@zhiqiran/free-response-question"
      exportName="FreeResponseQuestion"
      variant={variant}
    />
  )
}

export function StepwiseSolutionQuestionCard({
  item,
  order,
  variant = 'default',
}: {
  item: StepwiseSolutionQuestionContentItem
  order: number
  variant?: 'default' | 'embedded'
}) {
  return (
    <GenericQuestionCard
      item={item}
      order={order}
      icon={<CircleEllipsis size={18} />}
      loadingLabel="正在加载分步作答组件..."
      moduleName="@zhiqiran/stepwise-solution-question"
      exportName="StepwiseSolutionQuestion"
      variant={variant}
    />
  )
}

export function ParameterSliderGroupCard({
  item,
  order,
  values,
  onValuesChange,
  variant = 'default',
}: {
  item: ParameterSliderGroupContentItem
  order: number
  values?: Record<string, number>
  onValuesChange?: (nextValues: Record<string, number>) => void
  variant?: 'default' | 'embedded'
}) {
  const [SliderComponent, setSliderComponent] = useState<ComponentType<any> | null>(null)

  useEffect(() => {
    let active = true
    void import('@zhiqiran/function-algebra').then((module) => {
      if (active) {
        setSliderComponent(() => module.ParameterSliderGroup)
      }
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    // #region debug-point H1:slider-card-values
    reportSliderPlotDebugEvent({
      hypothesisId: 'H1',
      location: 'RichStudyComponentCards.tsx:ParameterSliderGroupCard',
      msg: '[DEBUG] slider card received values from classroom stage',
      data: {
        itemId: item.id,
        itemTitle: item.title,
        values,
        sliderIds: item.config.sliders.map((slider) => slider.id),
      },
    })
    // #endregion
  }, [item.config.sliders, item.id, item.title, values])

  return (
    <section
      className={
        variant === 'embedded'
          ? 'classroom-embedded-card classroom-embedded-card-compact rounded-[16px] p-3 md:p-4'
          : 'app-shell-surface rounded-[26px] p-5'
      }
    >
      <CardHeader icon={<SlidersHorizontal size={18} />} title={item.title} order={order} />
      <div className="classroom-card-panel rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
        {item.prompt ? <p className="mb-4 text-sm leading-7 text-[var(--text-secondary)]">{item.prompt}</p> : null}
        {SliderComponent ? (
          <SliderComponent
            {...item.config}
            title=""
            values={values}
            onValuesChange={onValuesChange}
          />
        ) : (
          <LoadingBox label="正在加载参数滑块组件..." />
        )}
      </div>
    </section>
  )
}
