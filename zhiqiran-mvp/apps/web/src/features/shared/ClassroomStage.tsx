import { Maximize2, Mic, Minimize2, PlayCircle, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ClassroomStage as ClassroomStageDefinition,
  ClassroomSessionContentItem,
  ContentItem,
  FunctionPlotterContentItem,
  GeometryLabContentItem,
  SourceReferenceContentItem,
  StructuredResponse,
  TextContentItem,
} from '@zhiqiran/mvp-protocol'
import {
  isClassroomSessionItem,
  isFormulaInputQuestionItem,
  isFunctionPlotterItem,
  isGeometryLabItem,
  isSingleChoiceQuestionItem,
  isSourceReferenceItem,
  isTeachingAssistItem,
} from '@zhiqiran/mvp-protocol'
import { MarkdownBlock } from './MarkdownBlock'
import {
  FormulaInputQuestionCard,
  FunctionPlotterCard,
  GeometryLabCard,
} from './RichStudyComponentCards'
import { SingleChoiceQuestionCard } from './SingleChoiceQuestionCard'
import type { ClassroomInteractionEvent } from './classroom-interactions'

type ClassroomStageProps = {
  response: StructuredResponse
  subject: 'shu' | 'wen'
  busy: boolean
  voiceEnabled: boolean
  canSave: boolean
  quickActions: string[]
  isFullscreen: boolean
  onVoiceToggle: () => void
  onFollowupSubmit: (instruction: string) => void
  onToggleFullscreen: () => void
  onSaveNotebook: () => void
  onClassroomAction: (instruction: string) => void
  onClassroomInteraction: (event: ClassroomInteractionEvent) => void
}

export function ClassroomStage(props: ClassroomStageProps) {
  const session = props.response.items.find(isClassroomSessionItem) ?? null
  const currentStage = useMemo(() => getCurrentStage(session), [session])
  const stageItems = useMemo(
    () => getStageItems(props.response.items, currentStage),
    [currentStage, props.response.items],
  )
  const stageVisual = useMemo(() => selectMainVisual(stageItems), [stageItems])
  const stageTeachingAssist = useMemo(
    () => stageItems.find(isTeachingAssistItem) ?? props.response.items.find(isTeachingAssistItem) ?? null,
    [props.response.items, stageItems],
  )
  const stageTexts = useMemo(
    () => stageItems.filter((item): item is TextContentItem => item.kind === 'text'),
    [stageItems],
  )
  const stageNarrative = useMemo(
    () => stageTexts.find((item) => item.content.trim().length > 0) ?? null,
    [stageTexts],
  )
  const stageSupportNote = useMemo(() => stageTexts.slice(1, 2)[0] ?? null, [stageTexts])
  const stageTasks = useMemo(
    () =>
      stageItems.filter(
        (item) =>
          isSingleChoiceQuestionItem(item) ||
          isFormulaInputQuestionItem(item) ||
          isSourceReferenceItem(item),
      ),
    [stageItems],
  )
  const stageProgressPercent = useMemo(
    () => getStageProgressPercent(session, currentStage),
    [currentStage, session],
  )
  const primaryActions = useMemo(() => {
    if (currentStage?.actions?.length) {
      return currentStage.actions.slice(0, 2)
    }

    return session?.suggestedActions.slice(0, 1) ?? []
  }, [currentStage, session])
  const secondaryActions = useMemo(() => {
    if (currentStage?.actions?.length) {
      return []
    }

    return props.quickActions.slice(0, 3)
  }, [currentStage, props.quickActions])

  const voiceScript = useMemo(
    () => buildVoiceScript(session, currentStage, stageTexts),
    [currentStage, session, stageTexts],
  )
  const lastSpokenScriptRef = useRef<string>('')
  const [voiceSupported, setVoiceSupported] = useState(false)

  useEffect(() => {
    setVoiceSupported(typeof window !== 'undefined' && 'speechSynthesis' in window)
  }, [])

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
    utterance.rate = 1
    utterance.pitch = 1
    lastSpokenScriptRef.current = voiceScript
    window.speechSynthesis.speak(utterance)

    return () => {
      window.speechSynthesis.cancel()
    }
  }, [props.voiceEnabled, voiceScript, voiceSupported])

  return (
    <section className="classroom-stage-shell grid h-full min-h-0 gap-4 rounded-[34px] p-4 md:p-5 xl:grid-cols-[252px_minmax(0,1fr)]">
      <aside className="classroom-stage-rail min-h-0 space-y-4">
        <div className="classroom-stage-rail-toolbar flex flex-wrap gap-2">
          <button
            type="button"
            onClick={props.onToggleFullscreen}
            className="classroom-stage-control rounded-full px-4 py-2 text-sm"
          >
            {props.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            {props.isFullscreen ? '退出全屏' : '全屏课堂'}
          </button>
          <button
            type="button"
            onClick={props.onVoiceToggle}
            className="classroom-stage-control rounded-full px-4 py-2 text-sm"
          >
            <Volume2 size={16} />
            {props.voiceEnabled ? '语音已开' : '语音已关'}
          </button>
        </div>

        <section className="classroom-stage-rail-overview rounded-[28px] px-4 py-4">
          <p className="workspace-kicker">本节课堂</p>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
            {props.response.title}
          </h1>
          {props.response.summary ? (
            <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)] classroom-clamp-4">
              {props.response.summary}
            </p>
          ) : null}
        </section>

        <div className="classroom-stage-rail-scroll min-h-0 space-y-4">
          <DigitalTeacherCard
            phaseLabel={currentStage?.title ?? session?.phaseLabel ?? '课堂准备'}
            directive={currentStage?.teacherScript ?? session?.teacherDirective ?? '先从这节课的关键点开始。'}
            voiceEnabled={props.voiceEnabled}
            voiceSupported={voiceSupported}
          />
          <StageProgressPanel session={session} currentStage={currentStage} />
          {stageTeachingAssist ? <CompactTeachingAssistCard item={stageTeachingAssist} /> : null}
          {stageSupportNote ? (
            <article className="classroom-side-note rounded-[24px] px-4 py-4">
              <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
                {roleLabel(stageSupportNote.role)}
              </p>
              <MarkdownBlock
                content={stageSupportNote.content}
                className="mt-2 text-sm leading-7 classroom-clamp-5"
              />
            </article>
          ) : null}
        </div>
      </aside>

      <div className="classroom-stage-board min-h-0 rounded-[30px] p-4 md:p-5">
        <header className="classroom-stage-board-head shrink-0">
          <div className="classroom-stage-progress-track">
            <span style={{ width: `${stageProgressPercent}%` }} />
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="workspace-kicker">当前阶段</p>
              <h2 className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">
                {currentStage?.title ?? session?.phaseLabel ?? '课堂进行中'}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="workspace-mode-pill">
                {session?.phaseLabel ?? labelForStageKind(currentStage?.kind)}
              </span>
              <span className="classroom-stage-step-pill">
                第 {currentStage?.order ?? 1} / {session?.stages.length ?? 1} 步
              </span>
            </div>
          </div>
        </header>

        <div className="classroom-stage-board-body mt-4 min-h-0">
          <section className="classroom-stage-hero rounded-[24px] px-5 py-5">
            <p className="text-sm leading-7 text-[var(--text-secondary)]">
              {currentStage?.objective ?? session?.objective ?? 'AI 正在根据你的当前状态安排下一步课堂。'}
            </p>
            {currentStage?.checkpoint ? (
              <div className="mt-4 rounded-[18px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/78 px-4 py-3 text-sm text-[var(--text-secondary)]">
                {currentStage.checkpoint}
              </div>
            ) : null}
            {stageNarrative ? (
              <div className="mt-4 rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-4">
                <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
                  当前讲解
                </p>
                <MarkdownBlock content={stageNarrative.content} className="mt-2 text-sm leading-7 classroom-clamp-4" />
              </div>
            ) : null}
          </section>

          <section className="classroom-stage-canvas min-h-0 rounded-[28px] p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="workspace-kicker">主教学屏</p>
                <h3 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                  {currentStage?.boardTitle ?? '当前教学主屏'}
                </h3>
              </div>
              <span className="text-xs text-[var(--text-tertiary)]">只保留当前阶段真正需要看到的内容</span>
            </div>
            <div className="classroom-visual-host">
              {stageVisual ? renderMainVisual(stageVisual, props.onClassroomInteraction) : <EmptyVisual />}
            </div>
          </section>

          <section className="classroom-stage-taskdeck rounded-[24px] p-4">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="workspace-kicker">课堂任务</p>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  {currentStage?.decisionPrompt ?? '先完成当前这一步，再决定是否继续推进课堂。'}
                </p>
              </div>
              {primaryActions[0] ? (
                <button
                  type="button"
                  onClick={() => props.onClassroomAction(primaryActions[0].instruction)}
                  disabled={props.busy}
                  className="classroom-stage-primary rounded-full px-4 py-2 text-sm disabled:opacity-60"
                >
                  <PlayCircle size={16} />
                  {primaryActions[0].label}
                </button>
              ) : null}
            </div>
            <div className="classroom-stage-taskdeck-body space-y-4">
              {stageTasks.length ? (
                stageTasks.map((item, index) =>
                  isSingleChoiceQuestionItem(item) ? (
                    <SingleChoiceQuestionCard
                      key={item.id}
                      item={item}
                      order={index + 1}
                      onInteraction={props.onClassroomInteraction}
                    />
                  ) : isFormulaInputQuestionItem(item) ? (
                    <FormulaInputQuestionCard
                      key={item.id}
                      item={item}
                      order={index + 1}
                      onInteraction={props.onClassroomInteraction}
                    />
                  ) : isSourceReferenceItem(item) ? (
                    <StageSourceCard key={item.id} item={item} />
                  ) : null,
                )
              ) : (
                <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-4 text-sm text-[var(--text-secondary)]">
                  这一步先由系统继续讲解，等你完成观察或追问后，再自动进入下一步任务。
                </div>
              )}
            </div>
          </section>
        </div>

        <footer className="classroom-stage-dock mt-4 shrink-0 rounded-[24px] px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              {session?.focusPoints.slice(0, 4).map((point, index) => (
                <div key={point} className="classroom-path-item rounded-full px-4 py-2">
                  <span className="classroom-path-index">{index + 1}</span>
                  <span className="text-sm text-[var(--text-primary)]">{point}</span>
                </div>
              )) ?? null}
            </div>
            <div className="flex flex-wrap gap-2">
              {primaryActions.slice(1).map((action) => (
                <button
                  key={action.id}
                  type="button"
                  disabled={props.busy}
                  onClick={() => props.onClassroomAction(action.instruction)}
                  className="classroom-action-button rounded-full px-4 py-2 text-sm disabled:opacity-60"
                >
                  {action.label}
                </button>
              ))}
              <button
                type="button"
                onClick={props.onSaveNotebook}
                disabled={!props.canSave}
                className="classroom-stage-control rounded-full px-4 py-2 text-sm disabled:opacity-50"
              >
                保存到笔记库
              </button>
            </div>
          </div>

          {secondaryActions.length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {secondaryActions.map((action) => (
                <button
                  key={action}
                  type="button"
                  className="workspace-quick-pill rounded-full px-4 py-2 text-sm"
                  onClick={() => props.onFollowupSubmit(action)}
                  disabled={props.busy}
                >
                  {compactActionLabel(action)}
                </button>
              ))}
            </div>
          ) : null}
        </footer>
      </div>
    </section>
  )
}

function DigitalTeacherCard({
  phaseLabel,
  directive,
  voiceEnabled,
  voiceSupported,
}: {
  phaseLabel: string
  directive: string
  voiceEnabled: boolean
  voiceSupported: boolean
}) {
  return (
    <section className="classroom-teacher-card rounded-[28px] px-5 py-5">
      <div className="flex items-center gap-4">
        <div className="classroom-avatar">
          <div className="classroom-avatar-core" />
          <div className="classroom-avatar-mouth" />
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">{phaseLabel}</p>
          <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">AI 课堂助教</h2>
        </div>
      </div>
      <div className="classroom-speech-bubble mt-4 rounded-[22px] px-4 py-4">
        <p className="text-sm leading-7 text-[var(--text-primary)]">{directive}</p>
      </div>
      <div className="mt-4 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
        <Mic size={14} />
        <span>{voiceEnabled ? '数字人讲解播报中' : '数字人讲解待命中'}</span>
        {!voiceSupported ? <span className="opacity-70">当前浏览器不支持语音播报</span> : null}
      </div>
    </section>
  )
}

function renderMainVisual(
  item: FunctionPlotterContentItem | GeometryLabContentItem,
  onInteraction: (event: ClassroomInteractionEvent) => void,
) {
  if (isFunctionPlotterItem(item)) {
    return <FunctionPlotterCard item={item} order={1} onInteraction={onInteraction} />
  }

  return <GeometryLabCard item={item} order={1} />
}

function selectMainVisual(items: ContentItem[]) {
  const functionPlotter = items.find(isFunctionPlotterItem)
  if (functionPlotter) {
    return functionPlotter
  }

  return items.find(isGeometryLabItem) ?? null
}

function buildVoiceScript(
  session: ClassroomSessionContentItem | null,
  currentStage: ClassroomStageDefinition | null,
  texts: TextContentItem[],
) {
  return [
    currentStage?.teacherScript ?? session?.teacherDirective,
    texts[0]?.content,
    texts[1]?.content,
  ]
    .filter(Boolean)
    .join('。')
}

function EmptyVisual() {
  return (
    <div className="flex min-h-[460px] items-center justify-center rounded-[22px] border border-dashed border-[var(--line-soft)] bg-[var(--surface-primary)] text-sm text-[var(--text-secondary)]">
      当前课堂还没有加载主视觉图板，系统会在下一轮自动补入自研图形组件。
    </div>
  )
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

function StageProgressPanel({
  session,
  currentStage,
}: {
  session: ClassroomSessionContentItem | null
  currentStage: ClassroomStageDefinition | null
}) {
  if (!session) {
    return null
  }

  return (
    <section className="classroom-task-panel rounded-[28px] p-5">
      <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">课堂进度</p>
      <div className="mt-4 space-y-2">
        {session.stages.map((stage) => {
          const isActive = stage.id === currentStage?.id
          const isCompleted = stage.order < (currentStage?.order ?? 1)
          return (
            <div
              key={stage.id}
              className={[
                'rounded-[18px] border px-4 py-3 transition',
                isActive
                  ? 'border-[var(--accent-strong)] bg-[var(--accent-soft)]/72'
                  : isCompleted
                    ? 'border-[var(--line-soft)] bg-[var(--surface-secondary)]/72 opacity-75'
                    : 'border-[var(--line-soft)] bg-[var(--surface-primary)]/88',
              ].join(' ')}
            >
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-[var(--text-primary)]">{stage.title}</p>
                <span className="text-xs text-[var(--text-tertiary)]">
                  {isActive ? '当前' : isCompleted ? '已完成' : '待进入'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-6 text-[var(--text-secondary)]">{stage.objective}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function StageSourceCard({ item }: { item: SourceReferenceContentItem }) {
  return (
    <section className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-4">
      <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
      <div className="mt-3 space-y-2">
        {item.segments.map((segment, index) => (
          <div key={segment.id} className="rounded-[16px] bg-[var(--surface-secondary)]/70 px-3 py-3 text-sm text-[var(--text-secondary)]">
            <span className="mr-2 text-xs text-[var(--text-tertiary)]">依据 {index + 1}</span>
            {segment.text}
          </div>
        ))}
      </div>
    </section>
  )
}

function labelForStageKind(kind: ClassroomStageDefinition['kind'] | undefined) {
  switch (kind) {
    case 'bridge':
      return '引入阶段'
    case 'practice':
      return '检查阶段'
    case 'review_choice':
      return '补讲决策'
    case 'assess':
      return '评估阶段'
    case 'summary':
      return '总结阶段'
    default:
      return '讲解阶段'
  }
}

function compactActionLabel(action: string) {
  if (action.length <= 14) {
    return action
  }

  if (action.includes('诊断')) {
    return '先做诊断'
  }

  if (action.includes('继续讲解')) {
    return '继续讲解'
  }

  if (action.includes('练习')) {
    return '再做一题'
  }

  if (action.includes('评估')) {
    return '开始评估'
  }

  return `${action.slice(0, 14)}...`
}

function getStageProgressPercent(
  session: ClassroomSessionContentItem | null,
  currentStage: ClassroomStageDefinition | null,
) {
  if (!session?.stages.length) {
    return 20
  }

  const currentIndex = session.stages.findIndex((stage) => stage.id === currentStage?.id)
  const safeIndex = currentIndex >= 0 ? currentIndex : Math.max((session.currentStageIndex ?? 1) - 1, 0)
  return ((safeIndex + 1) / session.stages.length) * 100
}

function CompactTeachingAssistCard({
  item,
}: {
  item: Extract<ContentItem, { kind: 'teaching_assist' }>
}) {
  return (
    <section className="classroom-task-panel rounded-[28px] p-4">
      <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">教学提示</p>
      {item.prompt ? (
        <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)] classroom-clamp-4">{item.prompt}</p>
      ) : null}
      {item.knowledgeCard ? (
        <div className="mt-3 rounded-[18px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/72 px-4 py-3">
          <p className="text-sm font-semibold text-[var(--text-primary)]">{item.knowledgeCard.title}</p>
          <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)] classroom-clamp-4">
            {item.knowledgeCard.content}
          </p>
        </div>
      ) : null}
      {item.stepsPanel?.steps?.length ? (
        <div className="mt-3 space-y-2">
          {item.stepsPanel.steps.slice(0, 3).map((step, index) => (
            <div key={step.id} className="rounded-[16px] bg-[var(--surface-primary)] px-3 py-3">
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--text-tertiary)] uppercase">
                步骤 {index + 1}
              </p>
              <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)] classroom-clamp-2">{step.content}</p>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  )
}

function roleLabel(role: string) {
  switch (role) {
    case 'problem_understanding':
      return '问题定位'
    case 'analysis_explanation':
      return '讲解说明'
    case 'verification':
      return '课堂评估'
    case 'summary':
    case 'method_summary':
      return '课堂总结'
    case 'standard_answer':
      return '规范表达'
    case 'task_understanding':
      return '任务说明'
    default:
      return '课堂笔记'
  }
}
