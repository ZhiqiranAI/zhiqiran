import { Activity, ArrowRight, BrainCircuit, GraduationCap, Target } from 'lucide-react'
import type { ClassroomSessionContentItem } from '@zhiqiran/mvp-protocol'
import { normalizeClassroomActions } from './classroom-action-copy'

type ClassroomSessionPanelProps = {
  item: ClassroomSessionContentItem
  onAction?: (instruction: string) => void
  busy?: boolean
}

const phaseOrder: ClassroomSessionContentItem['phase'][] = ['diagnose', 'teach', 'practice', 'assess', 'adjust']

const phaseLabelMap: Record<ClassroomSessionContentItem['phase'], string> = {
  diagnose: '诊断',
  teach: '讲解',
  practice: '练习',
  assess: '评估',
  adjust: '调整',
}

export function ClassroomSessionPanel({ item, onAction, busy = false }: ClassroomSessionPanelProps) {
  const activeIndex = phaseOrder.indexOf(item.phase)
  const normalizedActions = normalizeClassroomActions(item.suggestedActions, item.phase)

  return (
    <section className="app-shell-surface classroom-session-shell rounded-[20px] p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="workspace-kicker">课堂模式</p>
          <h3 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">{item.title}</h3>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-[var(--text-secondary)]">{item.objective}</p>
        </div>
        <span className="workspace-mode-pill">{item.phaseLabel}</span>
      </div>

      <div className="mt-5 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <div className="classroom-session-main rounded-[14px] p-4">
          <div className="flex flex-wrap gap-2">
            {phaseOrder.map((phase, index) => (
              <div
                key={phase}
                className={[
                  'classroom-phase-chip rounded-[12px] px-3 py-1.5 text-xs font-semibold',
                  index <= activeIndex ? 'classroom-phase-chip-active' : '',
                ].join(' ')}
              >
                {phaseLabelMap[phase]}
              </div>
            ))}
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <InfoCard icon={<GraduationCap size={16} />} label="教师指令" content={item.teacherDirective} />
            <InfoCard icon={<Activity size={16} />} label="当前判断" content={item.learnerState} />
            <InfoCard icon={<Target size={16} />} label="掌握状态" content={masteryLabel(item.mastery)} />
            <InfoCard icon={<BrainCircuit size={16} />} label="课堂焦点" content={item.focusPoints.join('；')} />
          </div>
        </div>

        <div className="classroom-session-side rounded-[14px] p-4">
          <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
            推荐下一步
          </p>
          <div className="mt-3 space-y-2">
            {normalizedActions.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={!onAction || busy}
                onClick={() => onAction?.(action.instruction)}
                className="classroom-action-button flex w-full items-center justify-between gap-3 rounded-[12px] px-4 py-3 text-left disabled:opacity-60"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--text-primary)]">{action.label}</p>
                  <p className="mt-1 text-xs leading-6 text-[var(--text-secondary)]">{action.instruction}</p>
                </div>
                <ArrowRight size={16} className="shrink-0 text-[var(--text-tertiary)]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function InfoCard({
  icon,
  label,
  content,
}: {
  icon: React.ReactNode
  label: string
  content: string
}) {
  return (
    <div className="classroom-session-info-card rounded-[12px] p-3">
      <div className="flex items-center gap-2 text-[var(--text-secondary)]">
        {icon}
        <p className="text-xs font-semibold tracking-[0.14em] uppercase">{label}</p>
      </div>
      <p className="mt-2 text-sm leading-7 text-[var(--text-primary)]">{content}</p>
    </div>
  )
}

function masteryLabel(mastery: ClassroomSessionContentItem['mastery']) {
  switch (mastery) {
    case 'emerging':
      return '正在建立'
    case 'developing':
      return '正在成形'
    case 'secure':
      return '掌握较稳'
    default:
      return '等待判断'
  }
}
