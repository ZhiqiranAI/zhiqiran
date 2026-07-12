import { Paintbrush, PanelLeftOpen, Send, Sparkles, X } from 'lucide-react'
import { applyThemeMode } from '../../components/theme-mode'
import type { WorkspaceSettings } from './workspace-preferences'

type WorkspaceSettingsDrawerProps = {
  open: boolean
  settings: WorkspaceSettings
  onClose: () => void
  onChange: (settings: WorkspaceSettings) => void
  onClearConversation: () => void
}

export function WorkspaceSettingsDrawer({
  open,
  settings,
  onClose,
  onChange,
  onClearConversation,
}: WorkspaceSettingsDrawerProps) {
  if (!open) {
    return null
  }

  function updateTheme(theme: WorkspaceSettings['theme']) {
    const next = { ...settings, theme }
    onChange(next)
    applyThemeMode(theme)
  }

  return (
    <>
      <button
        type="button"
        aria-label="关闭设置面板"
        className="workspace-settings-overlay"
        onClick={onClose}
      />
      <aside className="workspace-settings-drawer">
        <div className="workspace-settings-head">
          <div>
            <p className="workspace-settings-kicker">设置</p>
            <h2>知其然工作台</h2>
          </div>
          <button
            type="button"
            aria-label="关闭设置面板"
            onClick={onClose}
            className="workspace-settings-close"
          >
            <X size={16} />
          </button>
        </div>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <Paintbrush size={16} />
            <span>外观</span>
          </div>
          <div className="workspace-settings-grid">
            {[
              ['auto', '跟随系统'],
              ['light', '浅色'],
              ['dark', '深色'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={[
                  'workspace-settings-choice',
                  settings.theme === value ? 'workspace-settings-choice-active' : '',
                ].join(' ')}
                onClick={() => updateTheme(value as WorkspaceSettings['theme'])}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <Send size={16} />
            <span>发送方式</span>
          </div>
          <div className="workspace-settings-grid">
            <button
              type="button"
              className={[
                'workspace-settings-choice',
                settings.sendShortcut === 'enter' ? 'workspace-settings-choice-active' : '',
              ].join(' ')}
              onClick={() => onChange({ ...settings, sendShortcut: 'enter' })}
            >
              Enter 发送
            </button>
            <button
              type="button"
              className={[
                'workspace-settings-choice',
                settings.sendShortcut === 'mod+enter'
                  ? 'workspace-settings-choice-active'
                  : '',
              ].join(' ')}
              onClick={() => onChange({ ...settings, sendShortcut: 'mod+enter' })}
            >
              Ctrl / Cmd + Enter
            </button>
          </div>
        </section>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <PanelLeftOpen size={16} />
            <span>侧栏密度</span>
          </div>
          <div className="workspace-settings-grid">
            <button
              type="button"
              className={[
                'workspace-settings-choice',
                settings.sidebarDensity === 'comfortable'
                  ? 'workspace-settings-choice-active'
                  : '',
              ].join(' ')}
              onClick={() => onChange({ ...settings, sidebarDensity: 'comfortable' })}
            >
              宽松
            </button>
            <button
              type="button"
              className={[
                'workspace-settings-choice',
                settings.sidebarDensity === 'compact'
                  ? 'workspace-settings-choice-active'
                  : '',
              ].join(' ')}
              onClick={() => onChange({ ...settings, sidebarDensity: 'compact' })}
            >
              紧凑
            </button>
          </div>
        </section>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <Sparkles size={16} />
            <span>本地状态</span>
          </div>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.persistSessions}
              onChange={(event) =>
                onChange({ ...settings, persistSessions: event.target.checked })
              }
            />
            <span>保留对话和模式偏好</span>
          </label>
          <button
            type="button"
            className="workspace-settings-danger"
            onClick={onClearConversation}
          >
            清空当前学科对话
          </button>
        </section>
      </aside>
    </>
  )
}
