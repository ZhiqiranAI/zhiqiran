import { ArrowRight, BookmarkPlus, Maximize2, Minimize2, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ClassroomStage as ClassroomStageDefinition,
  ClassroomSessionContentItem,
  ContentItem,
  FormulaInputQuestionContentItem,
  FunctionPlotterContentItem,
  GeometryLabContentItem,
  ParameterSliderGroupContentItem,
  SingleChoiceQuestionContentItem,
  SourceReferenceContentItem,
  StructuredResponse,
  TeachingAssistContentItem,
  TextContentItem,
} from '@zhiqiran/mvp-protocol'
import {
  isClassroomSessionItem,
  isFormulaInputQuestionItem,
  isFunctionPlotterItem,
  isGeometryLabItem,
  isParameterSliderGroupItem,
  isSingleChoiceQuestionItem,
  isSourceReferenceItem,
  isTeachingAssistItem,
} from '@zhiqiran/mvp-protocol'
import {
  FormulaInputQuestionCard,
  FunctionPlotterCard,
  GeometryLabCard,
  ParameterSliderGroupCard,
  TeachingAssistCard,
} from './RichStudyComponentCards'
import { MarkdownBlock } from './MarkdownBlock'
import { SingleChoiceQuestionCard } from './SingleChoiceQuestionCard'
import type { ClassroomInteractionEvent } from './classroom-interactions'
import { WenSourcePanel } from '../wen/WenSourcePanel'

const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const DEBUG_SESSION_ID = 'shu-classroom-overflow'
const DEBUG_RUN_ID = 'post-fix'
let canReportClassroomDebugEvent = true
const SLIDER_DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const SLIDER_DEBUG_SESSION_ID = 'slider-plot-sync'
const SLIDER_DEBUG_RUN_ID = 'pre-fix'
let canReportSliderDebugEvent = true

type ClassroomStageProps = {
  response: StructuredResponse
  subject: 'shu' | 'wen'
  busy: boolean
  voiceEnabled: boolean
  canSave: boolean
  isFullscreen: boolean
  onVoiceToggle: () => void
  onToggleFullscreen: () => void
  onSaveNotebook: () => void
  onClassroomAction: (instruction: string) => void
  onClassroomInteraction: (event: ClassroomInteractionEvent) => void
}

function isDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportClassroomDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportClassroomDebugEvent) {
    return
  }

  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: DEBUG_RUN_ID,
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportClassroomDebugEvent = false
  })
}

function reportSliderDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportSliderDebugEvent) {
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
    canReportSliderDebugEvent = false
  })
}

function getElementLayoutSnapshot(element: HTMLElement | null) {
  if (!element) {
    return null
  }

  const rect = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  return {
    className: element.className,
    childCount: element.childElementCount,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    rectHeight: Number(rect.height.toFixed(2)),
    rectWidth: Number(rect.width.toFixed(2)),
    minHeight: style.minHeight,
    height: style.height,
    maxHeight: style.maxHeight,
    overflowY: style.overflowY,
    overflowX: style.overflowX,
    display: style.display,
    position: style.position,
    alignItems: style.alignItems,
    gridTemplateRows: style.gridTemplateRows,
    gridTemplateColumns: style.gridTemplateColumns,
    isOverflowingY: element.scrollHeight > element.clientHeight + 1,
    isOverflowingX: element.scrollWidth > element.clientWidth + 1,
  }
}

export function ClassroomStage(props: ClassroomStageProps) {
  const session = props.response.items.find(isClassroomSessionItem) ?? null
  const shellRef = useRef<HTMLElement | null>(null)
  const browserRef = useRef<HTMLDivElement | null>(null)
  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const canvasShellRef = useRef<HTMLDivElement | null>(null)
  const visualRef = useRef<HTMLDivElement | null>(null)
  const primaryPaneRef = useRef<HTMLDivElement | null>(null)
  const supportGridRef = useRef<HTMLDivElement | null>(null)
  const currentStage = useMemo(() => getCurrentStage(session), [session])
  const currentStageItems = useMemo(
    () => getStageItems(props.response.items, currentStage),
    [currentStage, props.response.items],
  )
  const lastSpokenScriptRef = useRef<string>('')
  const [voiceSupported, setVoiceSupported] = useState(false)
  const [activeSourceSegmentId, setActiveSourceSegmentId] = useState<string | null>(null)
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([])
  const [currentSubtitleIndex, setCurrentSubtitleIndex] = useState(0)
  const [sliderValues, setSliderValues] = useState<Record<string, number>>({})

  useEffect(() => {
    setActiveSourceSegmentId(null)
  }, [props.response.responseId])

  const currentStageTexts = useMemo(
    () => currentStageItems.filter((item): item is TextContentItem => item.kind === 'text'),
    [currentStageItems],
  )
  const currentStagePanels = useMemo(
    () => currentStageItems.filter(isRenderableClassroomStageItem),
    [currentStageItems],
  )
  const currentStageTeachingAssist = useMemo(
    () =>
      currentStageItems.find(isTeachingAssistItem) ??
      props.response.items.find(isTeachingAssistItem) ??
      null,
    [currentStageItems, props.response.items],
  )
  const currentNarrative = useMemo(
    () => currentStageTexts.find((item) => item.content.trim().length > 0) ?? null,
    [currentStageTexts],
  )
  const primaryStageItem = useMemo(
    () => selectPrimaryStageItem(currentStage?.kind, currentStagePanels),
    [currentStage?.kind, currentStagePanels],
  )
  const supportStageItems = useMemo(
    () => currentStagePanels.filter((item) => item.id !== primaryStageItem?.id),
    [currentStagePanels, primaryStageItem],
  )

  const voiceScript = useMemo(
    () => buildVoiceScript(session, currentStage, currentStageTexts),
    [currentStage, currentStageTexts, session],
  )
  const aiNarrative = useMemo(() => {
    const textBlocks = [
      currentStage?.teacherScript,
      currentNarrative?.content,
      currentStageTeachingAssist?.knowledgeCard?.content,
    ].filter((block): block is string => Boolean(block?.trim()))

    const merged = Array.from(new Set(textBlocks)).join('\n\n')
    return merged || session?.teacherDirective || '先围绕当前重点继续讲清楚。'
  }, [
    currentNarrative?.content,
    currentStage?.teacherScript,
    currentStageTeachingAssist?.knowledgeCard?.content,
    session?.teacherDirective,
  ])
  const subtitleLines = useMemo(() => splitNarrativeIntoSubtitleLines(aiNarrative), [aiNarrative])
  const currentActions = useMemo(
    () => (currentStage?.actions?.length ? currentStage.actions : session?.suggestedActions ?? []),
    [currentStage?.actions, session?.suggestedActions],
  )
  const phaseSteps = useMemo(
    () =>
      [
        { id: 'diagnose', label: '诊断' },
        { id: 'teach', label: '讲解' },
        { id: 'practice', label: '练习' },
        { id: 'assess', label: '评估' },
        { id: 'adjust', label: '调整' },
      ].map((step) => ({
        ...step,
        active: session?.phase === step.id,
      })),
    [session?.phase],
  )
  const stageProgress = useMemo(() => {
    if (!session?.stages.length) {
      return 0
    }

    const stageOrder = currentStage?.order ?? session.currentStageIndex ?? 1
    return Math.min(100, Math.max(12, (stageOrder / session.stages.length) * 100))
  }, [currentStage?.order, session?.currentStageIndex, session?.stages.length])
  const visibleSubtitleLines = useMemo(() => {
    const lines = subtitleLines.length ? subtitleLines : ['先围绕当前重点继续讲清楚。']
    return [lines[currentSubtitleIndex] ?? lines[0]]
  }, [currentSubtitleIndex, subtitleLines])
  const conciseActions = useMemo(() => currentActions.slice(0, 2), [currentActions])

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return
    }

    const synth = window.speechSynthesis
    const syncVoices = () => {
      setVoiceSupported(true)
      setAvailableVoices(synth.getVoices())
    }

    syncVoices()
    synth.addEventListener('voiceschanged', syncVoices)
    return () => {
      synth.removeEventListener('voiceschanged', syncVoices)
    }
  }, [])

  useEffect(() => {
    setCurrentSubtitleIndex(0)
  }, [props.response.responseId, aiNarrative])

  useEffect(() => {
    setSliderValues(buildInitialSliderValues(currentStagePanels))
  }, [currentStage?.id, currentStagePanels])

  useEffect(() => {
    if (props.subject !== 'shu') {
      return
    }

    // #region debug-point H2:classroom-slider-state
    reportSliderDebugEvent({
      hypothesisId: 'H2',
      location: 'ClassroomStage.tsx:sliderValues',
      msg: '[DEBUG] classroom slider values updated',
      data: {
        responseId: props.response.responseId,
        stageId: currentStage?.id ?? null,
        sliderValues,
        stageItemKinds: currentStagePanels.map((item) => item.kind),
      },
    })
    // #endregion
  }, [currentStage?.id, currentStagePanels, props.response.responseId, props.subject, sliderValues])

  useEffect(() => {
    if (subtitleLines.length <= 1) {
      return
    }

    const line = subtitleLines[currentSubtitleIndex] ?? ''
    const duration = Math.min(5200, Math.max(1800, line.length * 180))
    const timer = window.setTimeout(() => {
      setCurrentSubtitleIndex((index) => Math.min(index + 1, subtitleLines.length - 1))
    }, duration)

    return () => {
      window.clearTimeout(timer)
    }
  }, [currentSubtitleIndex, subtitleLines])

  useEffect(() => {
    if (!props.voiceEnabled || !voiceSupported || !voiceScript.trim()) {
      return
    }

    if (lastSpokenScriptRef.current === voiceScript) {
      return
    }

    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(voiceScript)
    utterance.lang = 'zh-CN'
    utterance.rate = 0.94
    utterance.pitch = 1.08
    const preferredVoice = selectPreferredChineseVoice(availableVoices)
    if (preferredVoice) {
      utterance.voice = preferredVoice
      utterance.lang = preferredVoice.lang || utterance.lang
    }
    lastSpokenScriptRef.current = voiceScript
    window.speechSynthesis.speak(utterance)

    return () => {
      window.speechSynthesis.cancel()
    }
  }, [availableVoices, props.voiceEnabled, voiceScript, voiceSupported])

  useEffect(() => {
    if (props.subject !== 'shu' || typeof window === 'undefined') {
      return
    }

    const emitLayoutSnapshot = (reason: string) => {
      // #region debug-point H1:classroom-layout
      reportClassroomDebugEvent({
        hypothesisId: 'H1',
        location: 'ClassroomStage.tsx:layout',
        msg: '[DEBUG] shu classroom layout snapshot',
        data: {
          reason,
          responseId: props.response.responseId,
          isFullscreen: props.isFullscreen,
          viewport: {
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
          },
          shell: getElementLayoutSnapshot(shellRef.current),
          browser: getElementLayoutSnapshot(browserRef.current),
          workspace: getElementLayoutSnapshot(workspaceRef.current),
          canvasShell: getElementLayoutSnapshot(canvasShellRef.current),
          visual: getElementLayoutSnapshot(visualRef.current),
          primaryPane: getElementLayoutSnapshot(primaryPaneRef.current),
          supportGrid: getElementLayoutSnapshot(supportGridRef.current),
        },
      })
      // #endregion
    }

    const frameId = window.requestAnimationFrame(() => emitLayoutSnapshot('raf-after-render'))
    const timeoutId = window.setTimeout(() => emitLayoutSnapshot('timeout-after-render'), 300)
    const resizeObserver = new ResizeObserver(() => emitLayoutSnapshot('resize-observer'))
    ;[
      shellRef.current,
      browserRef.current,
      workspaceRef.current,
      canvasShellRef.current,
      visualRef.current,
      primaryPaneRef.current,
      supportGridRef.current,
    ]
      .filter((element): element is HTMLElement => Boolean(element))
      .forEach((element) => resizeObserver.observe(element))

    const handleResize = () => emitLayoutSnapshot('window-resize')
    window.addEventListener('resize', handleResize)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timeoutId)
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
    }
  }, [
    props.isFullscreen,
    props.response.responseId,
    props.subject,
    currentStage?.id,
    primaryStageItem?.id,
    supportStageItems.length,
  ])

  return (
    <section ref={shellRef} className="classroom-stage-shell classroom-stage-lesson-shell min-h-0 p-2 md:p-3">
      <div ref={browserRef} className="classroom-stage-browser">
        <header className="classroom-stage-browser-chrome">
          <div className="classroom-stage-browser-progress" aria-hidden="true">
            <span style={{ width: `${stageProgress}%` }} />
          </div>
        </header>

        <div ref={workspaceRef} className="classroom-stage-workspace">
          <aside className="classroom-stage-sidebar">
            <div className="classroom-stage-sidebar-tools">
              <button
                type="button"
                className="classroom-stage-side-icon"
                onClick={props.onVoiceToggle}
                aria-pressed={props.voiceEnabled}
                title={props.voiceEnabled ? '关闭讲解' : '开启讲解'}
              >
                <Volume2 size={16} />
              </button>
              <button
                type="button"
                className="classroom-stage-side-icon"
                onClick={props.onToggleFullscreen}
                title={props.isFullscreen ? '退出全屏' : '网页全屏'}
              >
                {props.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
              </button>
              {props.canSave ? (
                <button
                  type="button"
                  className="classroom-stage-side-icon"
                  onClick={props.onSaveNotebook}
                  title="整理为课堂笔记"
                >
                  <BookmarkPlus size={16} />
                </button>
              ) : null}
            </div>

            <div className="classroom-stage-sidebar-panel">
              <div className="classroom-stage-sidebar-copy">
                <p className="classroom-stage-sidebar-mode">{props.subject === 'wen' ? '知其文' : '知其数'} · 课堂模式</p>
                <h2 className="classroom-stage-sidebar-kicker">
                  {currentStage?.title ?? session?.phaseLabel ?? session?.objective ?? '当前课堂'}
                </h2>
                <p className="classroom-stage-sidebar-objective">{summarizeObjective(session?.objective ?? currentStage?.objective ?? '')}</p>
              </div>

              <section className="classroom-stage-phase-strip" aria-label="课堂闭环进度">
                {phaseSteps.map((step) => (
                  <div
                    key={step.id}
                    className={`classroom-stage-phase-chip ${step.active ? 'is-active' : ''}`}
                  >
                    {step.label}
                  </div>
                ))}
              </section>

              <article className="classroom-stage-minimal-narrative" aria-live="polite">
                <div className="classroom-stage-subtitle-stack">
                  {visibleSubtitleLines.map((line, index) => {
                    const isActive = index === visibleSubtitleLines.length - 1
                    return (
                      <p
                        key={`${currentSubtitleIndex}-${index}-${line.slice(0, 12)}`}
                        className={`classroom-stage-subtitle-bubble ${isActive ? 'is-active' : ''}`}
                      >
                        {line}
                      </p>
                    )
                  })}
                </div>
                {subtitleLines.length > 1 ? (
                  <div className="classroom-stage-subtitle-progress" aria-hidden="true">
                    {subtitleLines.map((line, index) => (
                      <span
                        key={`${index}-${line.slice(0, 12)}`}
                        className={index === currentSubtitleIndex ? 'is-active' : ''}
                      />
                    ))}
                  </div>
                ) : null}
              </article>

              {conciseActions.length ? (
                <section className="classroom-stage-action-strip" aria-label="课堂下一步动作">
                  {conciseActions.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      disabled={props.busy}
                      onClick={() => props.onClassroomAction(action.instruction)}
                      className="classroom-action-button classroom-stage-action-card flex items-center justify-between gap-3 px-4 py-3 text-left disabled:opacity-60"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">{action.label}</p>
                        <p className="mt-1 text-xs leading-6 text-[var(--text-secondary)]">{action.instruction}</p>
                      </div>
                      <ArrowRight size={16} className="shrink-0 text-[var(--text-tertiary)]" />
                    </button>
                  ))}
                </section>
              ) : null}
            </div>
          </aside>

          <div ref={canvasShellRef} className="classroom-stage-canvas-shell">
            <div ref={visualRef} className="classroom-stage-minimal-visual">
              {renderStageScene({
                subject: props.subject,
                primaryStageItem,
                supportStageItems,
                activeSourceSegmentId,
                onSourceSegmentSelect: setActiveSourceSegmentId,
                onClassroomInteraction: props.onClassroomInteraction,
                sliderValues,
                onSliderValuesChange: setSliderValues,
                stageTitle: currentStage?.title ?? session?.phaseLabel ?? '课堂阶段',
                objective: currentStage?.objective ?? session?.objective ?? '围绕当前问题继续推进课堂。',
                primaryPaneRef,
                supportGridRef,
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

type ClassroomRenderableStageItem =
  | FunctionPlotterContentItem
  | GeometryLabContentItem
  | SingleChoiceQuestionContentItem
  | FormulaInputQuestionContentItem
  | ParameterSliderGroupContentItem
  | TeachingAssistContentItem
  | SourceReferenceContentItem
  | TextContentItem

function isRenderableClassroomStageItem(item: ContentItem): item is ClassroomRenderableStageItem {
  return (
    item.kind === 'function_plotter' ||
    item.kind === 'geometry_lab' ||
    item.kind === 'single_choice_question' ||
    item.kind === 'formula_input_question' ||
    item.kind === 'parameter_slider_group' ||
    item.kind === 'teaching_assist' ||
    item.kind === 'source_reference' ||
    item.kind === 'text'
  )
}

function renderStageScene({
  subject,
  primaryStageItem,
  supportStageItems,
  activeSourceSegmentId,
  onSourceSegmentSelect,
  onClassroomInteraction,
  sliderValues,
  onSliderValuesChange,
  stageTitle,
  objective,
  primaryPaneRef,
  supportGridRef,
}: {
  subject: 'shu' | 'wen'
  primaryStageItem: ClassroomRenderableStageItem | null
  supportStageItems: ClassroomRenderableStageItem[]
  activeSourceSegmentId: string | null
  onSourceSegmentSelect: (segmentId: string | null) => void
  onClassroomInteraction: (event: ClassroomInteractionEvent) => void
  sliderValues: Record<string, number>
  onSliderValuesChange: (nextValues: Record<string, number>) => void
  stageTitle: string
  objective: string
  primaryPaneRef: React.RefObject<HTMLDivElement | null>
  supportGridRef: React.RefObject<HTMLDivElement | null>
}) {
  if (primaryStageItem || supportStageItems.length > 0) {
    return (
      <div
        className={`classroom-stage-scene ${
          primaryStageItem ? 'classroom-stage-scene-split' : 'classroom-stage-scene-grid-only'
        }`}
      >
        {primaryStageItem ? (
          <div ref={primaryPaneRef} className="classroom-stage-primary-pane">
            {renderStageItemCard({
              item: primaryStageItem,
              order: 1,
              prominence: 'primary',
              activeSourceSegmentId,
              onSourceSegmentSelect,
              onClassroomInteraction,
              sliderValues,
              onSliderValuesChange,
            })}
          </div>
        ) : null}

        {supportStageItems.length > 0 ? (
          <div ref={supportGridRef} className="classroom-stage-support-grid">
            {supportStageItems.map((item, index) => (
              <div key={item.id} className="classroom-stage-support-cell">
                {renderStageItemCard({
                  item,
                  order: primaryStageItem ? index + 2 : index + 1,
                  prominence: 'support',
                  activeSourceSegmentId,
                  onSourceSegmentSelect,
                  onClassroomInteraction,
                  sliderValues,
                  onSliderValuesChange,
                })}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <StructuredLessonCanvas
      subject={subject}
      stageTitle={stageTitle}
      objective={objective}
    />
  )
}

function selectPrimaryStageItem(
  stageKind: ClassroomStageDefinition['kind'] | undefined,
  items: ClassroomRenderableStageItem[],
): ClassroomRenderableStageItem | null {
  const findItem = (
    matcher: (item: ClassroomRenderableStageItem) => boolean,
  ) => items.find(matcher) ?? null

  if (stageKind === 'practice' || stageKind === 'assess') {
    return (
      findItem(isSingleChoiceQuestionItem) ??
      findItem(isFormulaInputQuestionItem) ??
      findItem(isSourceReferenceItem) ??
      findItem(isFunctionPlotterItem) ??
      findItem(isGeometryLabItem) ??
      findItem(isParameterSliderGroupItem) ??
      findItem(isTeachingAssistItem)
    )
  }

  if (stageKind === 'summary') {
    return (
      findItem(isSourceReferenceItem) ??
      findItem(isSingleChoiceQuestionItem) ??
      findItem(isFormulaInputQuestionItem) ??
      findItem(isFunctionPlotterItem) ??
      findItem(isGeometryLabItem) ??
      findItem(isTeachingAssistItem) ??
      findItem(isParameterSliderGroupItem)
    )
  }

  return (
    findItem(isFunctionPlotterItem) ??
    findItem(isGeometryLabItem) ??
    findItem(isSourceReferenceItem) ??
    findItem(isSingleChoiceQuestionItem) ??
    findItem(isFormulaInputQuestionItem) ??
    findItem(isTeachingAssistItem) ??
    findItem(isParameterSliderGroupItem) ??
    findItem((item) => item.kind === 'text')
  )
}

function renderStageItemCard({
  item,
  order,
  prominence,
  activeSourceSegmentId,
  onSourceSegmentSelect,
  onClassroomInteraction,
  sliderValues,
  onSliderValuesChange,
}: {
  item: ClassroomRenderableStageItem
  order: number
  prominence: 'primary' | 'support'
  activeSourceSegmentId: string | null
  onSourceSegmentSelect: (segmentId: string | null) => void
  onClassroomInteraction: (event: ClassroomInteractionEvent) => void
  sliderValues: Record<string, number>
  onSliderValuesChange: (nextValues: Record<string, number>) => void
}) {
  switch (item.kind) {
    case 'function_plotter':
      return (
        <FunctionPlotterCard
          item={item}
          order={order}
          onInteraction={onClassroomInteraction}
          parameterValues={sliderValues}
          preferLargeCanvas={prominence === 'primary'}
          variant="embedded"
        />
      )
    case 'geometry_lab':
      return <GeometryLabCard item={item} order={order} variant="embedded" />
    case 'single_choice_question':
      return (
        <SingleChoiceQuestionCard
          item={item}
          order={order}
          onInteraction={onClassroomInteraction}
          variant="embedded"
        />
      )
    case 'formula_input_question':
      return (
        <FormulaInputQuestionCard
          item={item}
          order={order}
          onInteraction={onClassroomInteraction}
          variant="embedded"
        />
      )
    case 'parameter_slider_group':
      return (
        <ParameterSliderGroupCard
          item={item}
          order={order}
          values={sliderValues}
          onValuesChange={onSliderValuesChange}
          variant="embedded"
        />
      )
    case 'teaching_assist':
      return (
        <TeachingAssistCard
          item={item}
          order={order}
          onInteraction={onClassroomInteraction}
          variant="embedded"
        />
      )
    case 'source_reference':
      return (
        <WenSourcePanel
          title={item.title}
          segments={item.segments}
          citations={item.citations ?? []}
          activeSegmentId={activeSourceSegmentId}
          onSegmentSelect={onSourceSegmentSelect}
          onInteraction={(payload) => {
            onClassroomInteraction({
              id: `${item.id}:${payload.id}`,
              itemId: item.id,
              itemTitle: item.title,
              kind: 'source_reference',
              outcome: 'progress',
              detail: payload.detail,
            })
          }}
        />
      )
    case 'text':
      return <ClassroomTextCard item={item} />
    default:
      return null
  }
}

function ClassroomTextCard({ item }: { item: TextContentItem }) {
  return (
    <section className="classroom-embedded-card classroom-embedded-card-compact classroom-stage-text-card rounded-[16px] p-3 md:p-4">
      <p className="classroom-stage-text-card-kicker">{getTextRoleLabel(item)}</p>
      <h4 className="classroom-stage-text-card-title">{item.title ?? getTextRoleLabel(item)}</h4>
      <MarkdownBlock content={item.content} className="classroom-stage-text-card-content text-sm" />
    </section>
  )
}

function getTextRoleLabel(item: TextContentItem) {
  switch (item.role) {
    case 'problem_understanding':
      return '题意拆解'
    case 'task_understanding':
      return '任务拆解'
    case 'strategy_analysis':
      return '策略分析'
    case 'analysis_explanation':
      return '分析说明'
    case 'verification':
      return '验证检查'
    case 'standard_answer':
      return '规范答案'
    case 'method_summary':
      return '方法总结'
    case 'summary':
      return '课堂收口'
    default:
      return '讲解补充'
  }
}

function StructuredLessonCanvas({
  subject,
  stageTitle,
  objective,
}: {
  subject: 'shu' | 'wen'
  stageTitle: string
  objective: string
}) {
  return (
    <section className="classroom-structured-canvas classroom-stage-empty-visual">
      <div className="classroom-stage-empty-visual-copy">
        <p className="classroom-stage-empty-visual-kicker">{subject === 'wen' ? '课堂阅读区' : '课堂主舞台'}</p>
        <h4>{stageTitle}</h4>
        <p className="classroom-stage-empty-visual-hint">{summarizeObjective(objective)}</p>
      </div>
    </section>
  )
}

function buildInitialSliderValues(items: ClassroomRenderableStageItem[]) {
  return items
    .filter(isParameterSliderGroupItem)
    .flatMap((item) => item.config.sliders.map((slider) => [slider.id, slider.value ?? item.config.defaultValue] as const))
    .reduce<Record<string, number>>((accumulator, [sliderId, value]) => {
      accumulator[sliderId] = value
      return accumulator
    }, {})
}

function buildVoiceScript(
  session: ClassroomSessionContentItem | null,
  currentStage: ClassroomStageDefinition | null,
  texts: TextContentItem[],
) {
  return [currentStage?.teacherScript ?? session?.teacherDirective, texts[0]?.content, texts[1]?.content]
    .filter(Boolean)
    .join('。')
}

function selectPreferredChineseVoice(voices: SpeechSynthesisVoice[]) {
  if (!voices.length) {
    return null
  }

  const chineseVoices = voices.filter((voice) => /zh/i.test(voice.lang) || /chinese|xiao|hui|yun|ting/i.test(voice.name))
  const candidates = chineseVoices.length ? chineseVoices : voices
  const preferredPatterns = [
    /xiaoxiao/i,
    /xiaoyi/i,
    /huihui/i,
    /hiumaan/i,
    /tingting/i,
    /yunxi/i,
    /female/i,
  ]

  for (const pattern of preferredPatterns) {
    const matched = candidates.find((voice) => pattern.test(voice.name))
    if (matched) {
      return matched
    }
  }

  return candidates.find((voice) => /zh-cn/i.test(voice.lang)) ?? candidates[0] ?? null
}

function splitNarrativeIntoSubtitleLines(content: string) {
  const cleaned = content
    .replace(/\r/g, '\n')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/[*_~`>-]+/g, ' ')
    .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
    .replace(/\n{2,}/g, '\n')
    .trim()

  if (!cleaned) {
    return []
  }

  return cleaned
    .split(/\n+/)
    .flatMap((block) =>
      block
        .split(/(?<=[。！？；!?;])/)
        .map((line) => line.replace(/\s+/g, ' ').trim())
        .filter(Boolean),
    )
    .slice(0, 8)
}

function summarizeObjective(objective: string) {
  const firstLine = objective
    .replace(/\s+/g, ' ')
    .split(/(?<=[。！？；!?;])/)
    .map((line) => line.trim())
    .find(Boolean)

  return firstLine || '等待课堂组件进入主舞台。'
}

function getCurrentStage(session: ClassroomSessionContentItem | null) {
  if (!session) {
    return null
  }

  return (
    session.stages.find((stage) => stage.id === session.currentStageId) ??
    session.stages[Math.max(session.currentStageIndex - 1, 0)] ??
    session.stages[0] ??
    null
  )
}

function getStageItems(items: ContentItem[], stage: ClassroomStageDefinition | null) {
  if (!stage) {
    return []
  }

  const itemMap = new Map(items.map((item) => [item.id, item]))
  return stage.itemIds
    .map((itemId) => itemMap.get(itemId))
    .filter((item): item is ContentItem => item != null)
    .filter((item) => item.kind !== 'classroom_session')
}
