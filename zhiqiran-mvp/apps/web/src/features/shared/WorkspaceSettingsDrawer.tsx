import {
  BookOpenText,
  GraduationCap,
  LayoutGrid,
  PanelLeftOpen,
  Paintbrush,
  Send,
  Sparkles,
  X,
} from 'lucide-react'
import type { NoteComponentType, Subject } from '@zhiqiran/mvp-protocol'
import { applyThemeMode } from '../../components/theme-mode'
import { NoteComponentSelector } from './NoteComponentSelector'
import type { WorkspaceLandingView, WorkspaceSettings } from './workspace-preferences'

type WorkspaceSettingsDrawerProps = {
  open: boolean
  subject: Subject
  settings: WorkspaceSettings
  selectedNoteComponents: NoteComponentType[]
  onClose: () => void
  onChange: (settings: WorkspaceSettings) => void
  onClearConversation: () => void
  onToggleNoteComponent: (component: NoteComponentType) => void
  onSelectAllNoteComponents: () => void
  onResetRecommendedNoteComponents: () => void
}

export function WorkspaceSettingsDrawer({
  open,
  subject,
  settings,
  selectedNoteComponents,
  onClose,
  onChange,
  onClearConversation,
  onToggleNoteComponent,
  onSelectAllNoteComponents,
  onResetRecommendedNoteComponents,
}: WorkspaceSettingsDrawerProps) {
  if (!open) {
    return null
  }

  function updateTheme(theme: WorkspaceSettings['theme']) {
    const next = { ...settings, theme }
    onChange(next)
    applyThemeMode(theme)
  }

  function updateDefaultView(view: WorkspaceLandingView) {
    onChange({
      ...settings,
      defaultViewBySubject: {
        ...settings.defaultViewBySubject,
        [subject]: view,
      },
    })
  }

  return (
    <>
      <button
        type="button"
        aria-label="点击遮罩关闭设置"
        className="workspace-settings-overlay"
        onClick={onClose}
      />
      <aside className="workspace-settings-drawer" role="dialog" aria-modal="true" aria-label="工作台设置">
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
            <LayoutGrid size={16} />
            <span>默认落地页</span>
          </div>
          <p className="workspace-settings-helper">
            进入当前学科时，默认先打开哪一个页面。
          </p>
          <div className="workspace-settings-grid">
            {[
              ['workspace', '工作台'],
              ['library', '笔记库'],
              ['modes', '模式框架'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={[
                  'workspace-settings-choice',
                  settings.defaultViewBySubject[subject] === value
                    ? 'workspace-settings-choice-active'
                    : '',
                ].join(' ')}
                onClick={() => updateDefaultView(value as WorkspaceLandingView)}
              >
                {label}
              </button>
            ))}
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
            <GraduationCap size={16} />
            <span>课堂行为</span>
          </div>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.autoCollapseSidebarInClassroom}
              onChange={(event) =>
                onChange({ ...settings, autoCollapseSidebarInClassroom: event.target.checked })
              }
            />
            <span>课堂开始后自动收起左侧边栏</span>
          </label>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.autoEnableClassroomVoice}
              onChange={(event) =>
                onChange({ ...settings, autoEnableClassroomVoice: event.target.checked })
              }
            />
            <span>进入课堂时默认开启讲解</span>
          </label>
        </section>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <BookOpenText size={16} />
            <span>页面增强</span>
          </div>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.showPageNavigator}
              onChange={(event) =>
                onChange({ ...settings, showPageNavigator: event.target.checked })
              }
            />
            <span>显示页面导航切换条</span>
          </label>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.showWorkspaceInsights}
              onChange={(event) =>
                onChange({ ...settings, showWorkspaceInsights: event.target.checked })
              }
            />
            <span>显示页面概览信息</span>
          </label>
          <label className="workspace-settings-toggle">
            <input
              type="checkbox"
              checked={settings.showQuickActions}
              onChange={(event) =>
                onChange({ ...settings, showQuickActions: event.target.checked })
              }
            />
            <span>显示快捷操作入口</span>
          </label>
        </section>

        <section className="workspace-settings-section">
          <div className="workspace-settings-section-title">
            <Sparkles size={16} />
            <span>教学组件</span>
          </div>
          <p className="workspace-settings-helper">
            这里选择的是当前学科允许 AI 调用的全部教学组件范围，课堂模式和笔记模式都会遵守这份设置。
          </p>
          <div className="mt-3">
            <NoteComponentSelector
              subject={subject}
              selectedComponents={selectedNoteComponents}
              onToggle={onToggleNoteComponent}
              onSelectAll={onSelectAllNoteComponents}
              onResetRecommended={onResetRecommendedNoteComponents}
              variant="compact"
            />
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
