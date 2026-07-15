import {
  Blocks,
  BrainCircuit,
  ChartNoAxesCombined,
  FormInput,
  ListChecks,
  ListOrdered,
  MessageSquareQuote,
  PenLine,
  Ruler,
  Shapes,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import type { NoteComponentType, Subject } from '@zhiqiran/mvp-protocol'
import {
  getAvailableNoteComponents,
  noteComponentDefinitions,
  type NoteComponentDefinition,
} from './workspace-preferences'

const iconMap: Record<NoteComponentType, typeof Sparkles> = {
  single_choice_question: Sparkles,
  multiple_choice_question: ListChecks,
  numeric_input_question: PenLine,
  formula_input_question: FormInput,
  drag_order_question: ListOrdered,
  equation_building_question: FormInput,
  fraction_building_question: Blocks,
  number_line_question: Ruler,
  graph_plotting_question: ChartNoAxesCombined,
  geometry_construction_question: Shapes,
  free_response_question: MessageSquareQuote,
  stepwise_solution_question: ListOrdered,
  function_plotter: ChartNoAxesCombined,
  parameter_slider_group: SlidersHorizontal,
  geometry_lab: Shapes,
  teaching_assist: BrainCircuit,
}

function getVisibleComponents(subject: Subject): NoteComponentDefinition[] {
  return getAvailableNoteComponents(subject).map((componentId) => noteComponentDefinitions[componentId])
}

type NoteComponentSelectorProps = {
  subject: Subject
  selectedComponents: NoteComponentType[]
  onToggle: (component: NoteComponentType) => void
  onSelectAll: () => void
  onResetRecommended: () => void
  variant?: 'full' | 'compact'
}

export function NoteComponentSelector({
  subject,
  selectedComponents,
  onToggle,
  onSelectAll,
  onResetRecommended,
  variant = 'full',
}: NoteComponentSelectorProps) {
  const visibleComponents = getVisibleComponents(subject)
  const compact = variant === 'compact'

  return (
    <section
      className={[
        'workspace-component-selector',
        compact ? 'workspace-component-selector-compact rounded-[18px] p-3' : 'rounded-[20px] p-4',
      ].join(' ')}
    >
      <div className={`flex flex-wrap justify-between gap-3 ${compact ? 'items-center' : 'items-start'}`}>
        <div>
          <p className="workspace-kicker">组件工坊</p>
          <h3 className={`font-semibold text-[var(--text-primary)] ${compact ? 'mt-0.5 text-sm' : 'mt-1 text-base'}`}>
            当前学科允许调用的教学组件
          </h3>
          <p
            className={[
              'max-w-3xl text-[var(--text-secondary)]',
              compact ? 'mt-1 text-xs leading-6' : 'mt-2 text-sm leading-7',
            ].join(' ')}
          >
            {compact
              ? '这里只定义可用范围，课堂模式和笔记模式都会遵守。'
              : '这里控制的是“允许范围”，不是强制清单。AI 只会在当前内容确实有帮助时，再从这些组件里选择合适的教学组件，不会为了凑数量硬塞进答案。'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSelectAll}
            className={`workspace-secondary-button rounded-[12px] ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
          >
            <Blocks size={15} className="mr-2 inline-flex" />
            {compact ? '全选' : '全选可用组件'}
          </button>
          <button
            type="button"
            onClick={onResetRecommended}
            className={`workspace-secondary-button rounded-[12px] ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
          >
            {compact ? '推荐' : '恢复推荐组合'}
          </button>
        </div>
      </div>

      <div className={compact ? 'mt-3 flex flex-wrap gap-2' : 'mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3'}>
        {visibleComponents.map((component) => {
          const selected = selectedComponents.includes(component.id)
          const Icon = iconMap[component.id]

          return (
            <button
              key={component.id}
              type="button"
              onClick={() => onToggle(component.id)}
              className={[
                'workspace-component-chip text-left',
                compact ? 'workspace-component-chip-compact rounded-[12px] px-3 py-2' : 'rounded-[16px] p-4',
                selected ? 'workspace-component-chip-active' : '',
              ].join(' ')}
            >
              <div className={`flex gap-3 ${compact ? 'items-center' : 'items-start justify-between'}`}>
                <span className="workspace-component-chip-icon">
                  <Icon size={18} />
                </span>
                {compact ? null : (
                  <span className="workspace-component-chip-badge">
                    {component.stage === 'stable' ? '通用' : '数学专用'}
                  </span>
                )}
              </div>
              <p className={compact ? 'text-sm font-semibold text-[var(--text-primary)]' : 'mt-4 text-sm font-semibold text-[var(--text-primary)]'}>
                {component.label}
              </p>
              {compact ? null : (
                <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">{component.summary}</p>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
