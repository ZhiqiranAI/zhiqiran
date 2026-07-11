import { BookMarked, Clapperboard, GraduationCap } from 'lucide-react'
import { teachingModeDefinitions, type TeachingMode } from './workspace-preferences'

const modeIcons = {
  classroom: GraduationCap,
  note: BookMarked,
  video: Clapperboard,
}

type ModeSwitcherProps = {
  activeMode: TeachingMode
  onChange: (mode: TeachingMode) => void
  variant?: 'default' | 'compact'
}

export function ModeSwitcher({ activeMode, onChange, variant = 'default' }: ModeSwitcherProps) {
  return (
    <div
      className={[
        'mode-switcher-shell',
        variant === 'compact' ? 'mode-switcher-shell-compact' : '',
      ].join(' ')}
    >
      {Object.values(teachingModeDefinitions).map((mode) => {
        const Icon = modeIcons[mode.id]
        const isActive = mode.id === activeMode

        return (
          <button
            key={mode.id}
            type="button"
            onClick={() => onChange(mode.id)}
            className={[
              'mode-switcher-chip',
              variant === 'compact' ? 'mode-switcher-chip-compact' : '',
              isActive ? 'mode-switcher-chip-active' : '',
            ].join(' ')}
          >
            <span className="mode-switcher-icon">
              <Icon size={16} />
            </span>
            <span className="mode-switcher-copy">
              <strong>{mode.label}</strong>
              {variant === 'default' ? <span>{mode.shortLabel}</span> : null}
            </span>
            {variant === 'default' && mode.availability === 'preview' ? (
              <span className="mode-switcher-badge">框架预览</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
