import {
  BookOpenText,
  BrainCircuit,
  ChartSpline,
  Lightbulb,
  ScanSearch,
  ScrollText,
  Sparkles,
} from 'lucide-react'
import type { ReactNode } from 'react'
import type { ContentItem, StructuredResponse } from '@zhiqiran/mvp-protocol'
import {
  isClassroomSessionItem,
  isDragOrderQuestionItem,
  isEquationBuildingQuestionItem,
  isFormulaInputQuestionItem,
  isFractionBuildingQuestionItem,
  isFreeResponseQuestionItem,
  isFunctionPlotterItem,
  isGeoGebraItem,
  isGraphPlottingQuestionItem,
  isGeometryConstructionQuestionItem,
  isGeometryLabItem,
  isMindMapItem,
  isMultipleChoiceQuestionItem,
  isNumberLineQuestionItem,
  isNumericInputQuestionItem,
  isOutlineItem,
  isParameterSliderGroupItem,
  isSingleChoiceQuestionItem,
  isSourceReferenceItem,
  isStepwiseSolutionQuestionItem,
  isTeachingAssistItem,
} from '@zhiqiran/mvp-protocol'
import { OutlinePanel } from './OutlinePanel'
import { ClassroomSessionPanel } from './ClassroomSessionPanel'
import { MarkdownBlock } from './MarkdownBlock'
import {
  DragOrderQuestionCard,
  EquationBuildingQuestionCard,
  FractionBuildingQuestionCard,
  FreeResponseQuestionCard,
  FormulaInputQuestionCard,
  FunctionPlotterCard,
  GraphPlottingQuestionCard,
  GeometryConstructionQuestionCard,
  GeometryLabCard,
  MultipleChoiceQuestionCard,
  NumberLineQuestionCard,
  NumericInputQuestionCard,
  ParameterSliderGroupCard,
  StepwiseSolutionQuestionCard,
  TeachingAssistCard,
} from './RichStudyComponentCards'
import { SingleChoiceQuestionCard } from './SingleChoiceQuestionCard'
import { ShuVisualPanel } from '../shu/ShuVisualPanel'
import { WenMindMapPanel } from '../wen/WenMindMapPanel'
import { WenSourcePanel } from '../wen/WenSourcePanel'
import type { ClassroomInteractionEvent } from './classroom-interactions'

type ResultFeedProps = {
  response: StructuredResponse | null
  question: string
  subject: 'shu' | 'wen'
  activeStepIndex: number
  activeSegmentId: string | null
  busy: boolean
  onStepChange: (index: number) => void
  onSegmentSelect: (segmentId: string | null) => void
  onItemUpdate: (itemId: string, updater: (item: ContentItem) => ContentItem) => void
  onClassroomAction?: (instruction: string) => void
  onClassroomInteraction?: (event: ClassroomInteractionEvent) => void
  outlineConfirmFlowActive?: boolean
  onOutlineAction: (
    itemId: string,
    action: 'confirm' | 'regenerate',
    payload: { editedOutline: string; feedback?: string },
  ) => void
}

export function ResultFeed(props: ResultFeedProps) {
  if (!props.response) {
    return (
      <section className="app-shell-surface result-feed-summary rounded-[28px] p-7 backdrop-blur">
        <p className="text-xs font-semibold tracking-[0.24em] text-[var(--text-tertiary)] uppercase">内容流</p>
        <h2 className="mt-3 text-2xl font-semibold text-[var(--text-primary)]">等待一次真正的教学型回答</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
          这里会按教学顺序穿插展示正文、图形、依据定位、导图和交互步骤，而不是只显示一段聊天文本。
        </p>
      </section>
    )
  }

  const response = props.response

  return (
    <div className="space-y-5">
      <section className="app-shell-surface result-feed-summary rounded-[28px] p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.24em] text-[var(--text-tertiary)] uppercase">当前回答</p>
            <h2 className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">{response.title}</h2>
            {response.summary ? (
              <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">{response.summary}</p>
            ) : null}
          </div>
          <div className="result-feed-badge rounded-full border border-[#d6dde8] bg-white/90 px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)]">
            {props.subject === 'shu' ? '知其数内容流' : '知其文内容流'}
          </div>
        </div>
      </section>

      {response.items.map((item, index) => (
        <ResultItem
          key={item.id}
          item={item}
          index={index}
          question={props.question}
          outline={extractOutlineSummary(response)}
          activeStepIndex={props.activeStepIndex}
          activeSegmentId={props.activeSegmentId}
          busy={props.busy}
          onStepChange={props.onStepChange}
          onSegmentSelect={props.onSegmentSelect}
          onItemUpdate={props.onItemUpdate}
          onClassroomAction={props.onClassroomAction}
          onClassroomInteraction={props.onClassroomInteraction}
          outlineConfirmFlowActive={props.outlineConfirmFlowActive}
          onOutlineAction={props.onOutlineAction}
        />
      ))}
    </div>
  )
}

function ResultItem({
  item,
  index,
  question,
  outline,
  activeSegmentId,
  busy,
  onSegmentSelect,
  onItemUpdate,
  onClassroomAction,
  onClassroomInteraction,
  outlineConfirmFlowActive = false,
  onOutlineAction,
}: {
  item: ContentItem
  index: number
  question: string
  outline?: string
  activeStepIndex: number
  activeSegmentId: string | null
  busy: boolean
  onStepChange: (index: number) => void
  onSegmentSelect: (segmentId: string | null) => void
  onItemUpdate: (itemId: string, updater: (item: ContentItem) => ContentItem) => void
  onClassroomAction?: (instruction: string) => void
  onClassroomInteraction?: (event: ClassroomInteractionEvent) => void
  outlineConfirmFlowActive?: boolean
  onOutlineAction: (
    itemId: string,
    action: 'confirm' | 'regenerate',
    payload: { editedOutline: string; feedback?: string },
  ) => void
}) {
  if (isClassroomSessionItem(item)) {
    return <ClassroomSessionPanel item={item} onAction={onClassroomAction} busy={busy} />
  }

  if (isOutlineItem(item)) {
    return (
      <OutlinePanel
        item={item}
        order={index + 1}
        busy={busy}
        confirmFlowActive={outlineConfirmFlowActive}
        onConfirm={(editedOutline) =>
          onOutlineAction(item.id, 'confirm', {
            editedOutline,
          })
        }
        onRegenerate={(editedOutline, feedback) =>
          onOutlineAction(item.id, 'regenerate', {
            editedOutline,
            feedback,
          })
        }
      />
    )
  }

  if (isGeoGebraItem(item)) {
    return (
      <ShuVisualPanel
        item={item}
        order={index + 1}
        question={question}
        outline={outline}
        onItemUpdate={onItemUpdate}
      />
    )
  }

  if (isSingleChoiceQuestionItem(item)) {
    return <SingleChoiceQuestionCard item={item} order={index + 1} onInteraction={onClassroomInteraction} />
  }

  if (isFormulaInputQuestionItem(item)) {
    return <FormulaInputQuestionCard item={item} order={index + 1} onInteraction={onClassroomInteraction} />
  }

  if (isMultipleChoiceQuestionItem(item)) {
    return <MultipleChoiceQuestionCard item={item} order={index + 1} />
  }

  if (isNumericInputQuestionItem(item)) {
    return <NumericInputQuestionCard item={item} order={index + 1} />
  }

  if (isDragOrderQuestionItem(item)) {
    return <DragOrderQuestionCard item={item} order={index + 1} />
  }

  if (isEquationBuildingQuestionItem(item)) {
    return <EquationBuildingQuestionCard item={item} order={index + 1} />
  }

  if (isFractionBuildingQuestionItem(item)) {
    return <FractionBuildingQuestionCard item={item} order={index + 1} />
  }

  if (isNumberLineQuestionItem(item)) {
    return <NumberLineQuestionCard item={item} order={index + 1} />
  }

  if (isGraphPlottingQuestionItem(item)) {
    return <GraphPlottingQuestionCard item={item} order={index + 1} />
  }

  if (isGeometryConstructionQuestionItem(item)) {
    return <GeometryConstructionQuestionCard item={item} order={index + 1} />
  }

  if (isFreeResponseQuestionItem(item)) {
    return <FreeResponseQuestionCard item={item} order={index + 1} />
  }

  if (isStepwiseSolutionQuestionItem(item)) {
    return <StepwiseSolutionQuestionCard item={item} order={index + 1} />
  }

  if (isFunctionPlotterItem(item)) {
    return <FunctionPlotterCard item={item} order={index + 1} onInteraction={onClassroomInteraction} />
  }

  if (isParameterSliderGroupItem(item)) {
    return <ParameterSliderGroupCard item={item} order={index + 1} />
  }

  if (isGeometryLabItem(item)) {
    return <GeometryLabCard item={item} order={index + 1} />
  }

  if (isTeachingAssistItem(item)) {
    return <TeachingAssistCard item={item} order={index + 1} onInteraction={onClassroomInteraction} />
  }

  if (isSourceReferenceItem(item)) {
    return (
      <WenSourcePanel
        title={item.title}
        segments={item.segments}
        citations={item.citations ?? []}
        activeSegmentId={activeSegmentId}
        onSegmentSelect={onSegmentSelect}
      />
    )
  }

  if (isMindMapItem(item)) {
    return <WenMindMapPanel title={item.title} mermaid={item.mermaid} />
  }

  if (item.kind === 'divider') {
    return (
      <div className="result-feed-divider flex items-center gap-4 px-1">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-semibold tracking-[0.22em] text-slate-400 uppercase">{item.title}</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>
    )
  }

  if (item.kind === 'steps') {
    return (
      <section className="app-shell-surface result-feed-card rounded-[26px] p-5">
        <ResultCardHeader eyebrow={`内容 ${index + 1}`} title={item.title} icon={<ScrollText size={18} />} />
        <div className="space-y-3">
          {item.steps.map((step, stepIndex) => (
            <article
              key={step.id}
              className="result-feed-step-card rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/74 px-4 py-4"
            >
              <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
                Step {stepIndex + 1}
              </p>
              <h4 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">{step.title}</h4>
              <MarkdownBlock content={step.content} className="mt-2 text-sm" />
            </article>
          ))}
        </div>
      </section>
    )
  }

  if (item.kind === 'text') {
    return (
      <section className="app-shell-surface result-feed-card rounded-[26px] p-5">
        <ResultCardHeader
          eyebrow={`内容 ${index + 1}`}
          title={item.title ?? roleLabel(item.role)}
          icon={iconForRole(item.role)}
        />
        <div className="result-feed-text-card rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]/68 px-4 py-4">
          <MarkdownBlock content={item.content} className="text-sm" />
        </div>
      </section>
    )
  }

  return null
}

function extractOutlineSummary(response: StructuredResponse): string | undefined {
  const outlineItem = response.items.find(isOutlineItem)
  if (!outlineItem) {
    return undefined
  }

  return outlineItem.sections.map((section, index) => `${index + 1}. ${section.title}：${section.summary}`).join('\n')
}

function ResultCardHeader({
  eyebrow,
  title,
  icon,
}: {
  eyebrow: string
  title: string
  icon: ReactNode
}) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <div className="result-feed-header-icon rounded-2xl bg-[var(--accent-soft)] p-2 text-[var(--accent-strong)]">{icon}</div>
      <div>
        <p className="text-xs font-semibold tracking-[0.22em] text-[var(--text-tertiary)] uppercase">{eyebrow}</p>
        <h3 className="text-lg font-semibold text-[var(--text-primary)]">{title}</h3>
      </div>
    </div>
  )
}

function iconForRole(role: string) {
  switch (role) {
    case 'problem_understanding':
    case 'task_understanding':
      return <BrainCircuit size={18} />
    case 'strategy_analysis':
    case 'analysis_explanation':
      return <ScanSearch size={18} />
    case 'verification':
    case 'standard_answer':
      return <BookOpenText size={18} />
    case 'summary':
    case 'method_summary':
      return <Sparkles size={18} />
    case 'callout':
      return <Lightbulb size={18} />
    default:
      return <ChartSpline size={18} />
  }
}

function roleLabel(role: string) {
  switch (role) {
    case 'problem_understanding':
      return '题目理解'
    case 'task_understanding':
      return '任务理解'
    case 'strategy_analysis':
      return '思路分析'
    case 'analysis_explanation':
      return '分析过程'
    case 'verification':
      return '结果验证'
    case 'standard_answer':
      return '规范答案'
    case 'summary':
      return '方法总结'
    case 'method_summary':
      return '方法总结'
    case 'callout':
      return '提示'
    default:
      return '内容单元'
  }
}
