import { Blocks, BrainCircuit, ChartNoAxesCombined, FormInput, Shapes, Sparkles } from 'lucide-react'
import type { NoteComponentType, Subject } from '@zhiqiran/mvp-protocol'
import {
  getAvailableNoteComponents,
  noteComponentDefinitions,
  type NoteComponentDefinition,
} from './workspace-preferences'

const iconMap: Record<NoteComponentType, typeof Sparkles> = {
  single_choice_question: Sparkles,
  formula_input_question: FormInput,
  function_plotter: ChartNoAxesCombined,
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
        compact ? 'workspace-component-selector-compact rounded-[24px] p-3' : 'rounded-[28px] p-4',
      ].join(' ')}
    >
      <div className={`flex flex-wrap justify-between gap-3 ${compact ? 'items-center' : 'items-start'}`}>
        <div>
          <p className="workspace-kicker">组件工坊</p>
          <h3 className={`font-semibold text-[var(--text-primary)] ${compact ? 'mt-0.5 text-sm' : 'mt-1 text-base'}`}>
            选择这次笔记模式优先调用的组件
          </h3>
          <p
            className={[
              'max-w-3xl text-[var(--text-secondary)]',
              compact ? 'mt-1 text-xs leading-6' : 'mt-2 text-sm leading-7',
            ].join(' ')}
          >
            {compact
              ? '发送后只额外控制这些富组件，不再占据聊天区大面积空间。'
              : '已选组件会作为本次生成的优先能力传给 AI。数学可以额外启用公式作答、函数图板和几何实验，语文默认保留自测与教学提示。'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onSelectAll}
            className={`workspace-secondary-button rounded-full ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
          >
            <Blocks size={15} className="mr-2 inline-flex" />
            {compact ? '全选' : '全选可用组件'}
          </button>
          <button
            type="button"
            onClick={onResetRecommended}
            className={`workspace-secondary-button rounded-full ${compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'}`}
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
                compact ? 'workspace-component-chip-compact rounded-full px-3 py-2' : 'rounded-[22px] p-4',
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
