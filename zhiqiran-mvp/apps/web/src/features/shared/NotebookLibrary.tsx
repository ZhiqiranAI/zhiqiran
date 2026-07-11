import { Download, FilePlus2, FolderPlus, Import, PencilLine, Search, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MarkdownBlock } from './MarkdownBlock'
import { WenMindMapPanel } from '../wen/WenMindMapPanel'
import {
  getFolderPath,
  sanitizeKnowledgeData,
  type KnowledgeBaseData,
  type KnowledgeFolder,
  type KnowledgeNote,
} from './knowledge-base'

function parseTags(raw: string): string[] {
  return raw
    .split(/[,\n，]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12)
}

function formatTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function collectDescendantFolderIds(folders: KnowledgeFolder[], folderId: string) {
  const ids = new Set<string>([folderId])
  let changed = true
  while (changed) {
    changed = false
    folders.forEach((folder) => {
      if (folder.parentId && ids.has(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id)
        changed = true
      }
    })
  }

  return ids
}

function extractMermaidBlocks(markdown: string) {
  return Array.from(markdown.matchAll(/```mermaid\s*([\s\S]*?)```/g)).map((match, index) => ({
    id: `mermaid-${index}`,
    source: match[1]?.trim() ?? '',
  }))
}

type NotebookLibraryProps = {
  data: KnowledgeBaseData
  onCreateFolder: (name: string, parentId?: string | null) => string | null
  onRenameFolder: (folderId: string, name: string) => void
  onDeleteFolder: (folderId: string) => void
  onCreateNote: (folderId?: string | null) => string | null
  onUpdateNote: (noteId: string, patch: Partial<KnowledgeNote>) => void
  onDeleteNote: (noteId: string) => void
  onReplaceData: (data: KnowledgeBaseData) => void
}

export function NotebookLibrary({
  data,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onReplaceData,
}: NotebookLibraryProps) {
  const safeData = useMemo(() => sanitizeKnowledgeData(data), [data])
  const [search, setSearch] = useState('')
  const [activeFolderId, setActiveFolderId] = useState<string | 'all'>('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(safeData.notes[0]?.id ?? null)
  const importInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (selectedNoteId && safeData.notes.some((note) => note.id === selectedNoteId)) {
      return
    }

    setSelectedNoteId(safeData.notes[0]?.id ?? null)
  }, [safeData.notes, selectedNoteId])

  const filteredNotes = useMemo(() => {
    const keyword = search.trim().toLowerCase()
    const scopedFolderIds =
      activeFolderId === 'all' ? null : collectDescendantFolderIds(safeData.folders, activeFolderId)
    return [...safeData.notes]
      .filter((note) => (scopedFolderIds ? Boolean(note.folderId && scopedFolderIds.has(note.folderId)) : true))
      .filter((note) => {
        if (!keyword) {
          return true
        }

        const haystack =
          `${note.title}\n${note.summary}\n${note.content}\n${note.tags.join(' ')}`.toLowerCase()
        return haystack.includes(keyword)
      })
      .sort((a, b) => b.updatedAt - a.updatedAt)
  }, [activeFolderId, safeData.folders, safeData.notes, search])

  const selectedNote =
    filteredNotes.find((note) => note.id === selectedNoteId) ??
    safeData.notes.find((note) => note.id === selectedNoteId) ??
    null
  const activeFolder =
    activeFolderId === 'all'
      ? null
      : safeData.folders.find((folder) => folder.id === activeFolderId) ?? null
  const selectedFolderPath = selectedNote ? getFolderPath(safeData.folders, selectedNote.folderId) : []
  const mermaidBlocks = selectedNote ? extractMermaidBlocks(selectedNote.content) : []
  const previewMarkdown = selectedNote
    ? selectedNote.content.replace(/```mermaid\s*[\s\S]*?```/g, '').trim()
    : ''
  const folderOptions = useMemo(
    () =>
      [...safeData.folders]
        .map((folder) => ({
          folder,
          path: getFolderPath(safeData.folders, folder.id),
        }))
        .sort((left, right) => left.path.join('/').localeCompare(right.path.join('/'), 'zh-CN')),
    [safeData.folders],
  )

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(safeData, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `zhiqiran-notebook-library-${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleImportClick = () => {
    importInputRef.current?.click()
  }

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) {
      return
    }

    try {
      const raw = await file.text()
      const parsed = JSON.parse(raw) as KnowledgeBaseData
      onReplaceData(sanitizeKnowledgeData(parsed))
    } catch {
      window.alert('导入失败，文件内容不是有效的笔记库 JSON。')
    }
  }

  const handleCreateFolder = () => {
    const name = window.prompt('新建文件夹名称')
    if (!name?.trim()) {
      return
    }

    const folderId = onCreateFolder(name.trim(), activeFolderId === 'all' ? null : activeFolderId)
    if (folderId) {
      setActiveFolderId(folderId)
    }
  }

  const handleCreateNote = () => {
    const noteId = onCreateNote(activeFolderId === 'all' ? null : activeFolderId)
    if (noteId) {
      setSelectedNoteId(noteId)
    }
  }

  const handleRenameFolder = () => {
    if (!activeFolder) {
      return
    }

    const name = window.prompt('重命名文件夹', activeFolder.name)
    if (!name?.trim()) {
      return
    }

    onRenameFolder(activeFolder.id, name.trim())
  }

  return (
    <div className="notebook-library-shell">
      <aside className="notebook-library-sidebar">
        <div className="notebook-library-head">
          <p className="notebook-library-kicker">笔记库</p>
          <h2>结构化沉淀中心</h2>
          <p>
            把当前工作台的讲解、图形说明、思维导图和结论整理到可管理的文件夹与笔记中。
          </p>
        </div>

        <div className="notebook-library-toolbar">
          <button type="button" className="notebook-library-toolbar-button" onClick={handleCreateFolder}>
            <FolderPlus size={15} />
            新建文件夹
          </button>
          <button
            type="button"
            className="notebook-library-toolbar-button"
            onClick={handleRenameFolder}
            disabled={!activeFolder}
          >
            <PencilLine size={15} />
            重命名
          </button>
          <button type="button" className="notebook-library-toolbar-button" onClick={handleCreateNote}>
            <FilePlus2 size={15} />
            新建笔记
          </button>
          <button type="button" className="notebook-library-toolbar-button" onClick={handleImportClick}>
            <Import size={15} />
            导入
          </button>
          <button type="button" className="notebook-library-toolbar-button" onClick={handleExport}>
            <Download size={15} />
            导出
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json"
            hidden
            onChange={handleImportFile}
          />
        </div>

        <label className="notebook-library-search">
          <Search size={15} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="搜索标题、摘要、标签"
          />
        </label>

        <div className="notebook-library-folder-list">
          <button
            type="button"
            className={[
              'notebook-library-folder-chip',
              activeFolderId === 'all' ? 'notebook-library-folder-chip-active' : '',
            ].join(' ')}
            onClick={() => setActiveFolderId('all')}
          >
            全部笔记
          </button>
          {safeData.folders.map((folder) => (
            <button
              key={folder.id}
              type="button"
              className={[
                'notebook-library-folder-chip',
                activeFolderId === folder.id ? 'notebook-library-folder-chip-active' : '',
              ].join(' ')}
              onClick={() => setActiveFolderId(folder.id)}
              style={{
                paddingLeft: `${1 + (getFolderPath(safeData.folders, folder.id).length - 1) * 0.85}rem`,
              }}
            >
              {folder.name}
              <span className="notebook-library-folder-count">
                {
                  safeData.notes.filter(
                    (note) =>
                      note.folderId &&
                      collectDescendantFolderIds(safeData.folders, folder.id).has(note.folderId),
                  ).length
                }
              </span>
            </button>
          ))}
        </div>

        <div className="notebook-library-note-list">
          {filteredNotes.length === 0 ? (
            <div className="notebook-library-empty-card">当前筛选下还没有笔记。</div>
          ) : (
            filteredNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                className={[
                  'notebook-library-note-card',
                  selectedNote?.id === note.id ? 'notebook-library-note-card-active' : '',
                ].join(' ')}
                onClick={() => setSelectedNoteId(note.id)}
              >
                <div className="notebook-library-note-card-head">
                  <p>{note.title}</p>
                  <span>{formatTime(note.updatedAt)}</span>
                </div>
                <p className="notebook-library-note-card-summary">
                  {note.summary || '暂无摘要'}
                </p>
                <div className="notebook-library-tag-row">
                  <span className="notebook-library-tag notebook-library-tag-accent">
                    {note.subject === 'shu' ? '知其数' : '知其文'}
                  </span>
                  <span className="notebook-library-tag">
                    {note.mode === 'note'
                      ? '笔记模式'
                      : note.mode === 'classroom'
                        ? '课堂模式'
                        : '视频模式'}
                  </span>
                  {note.tags.slice(0, 3).map((tag) => (
                    <span key={`${note.id}-${tag}`} className="notebook-library-tag">
                      {tag}
                    </span>
                  ))}
                </div>
                {note.categoryPath.length ? (
                  <p className="mt-2 text-xs text-[var(--text-tertiary)]">{note.categoryPath.join(' / ')}</p>
                ) : null}
              </button>
            ))
          )}
        </div>
      </aside>

      <section className="notebook-library-detail">
        {!selectedNote ? (
          <div className="notebook-library-empty-state">
            <h3>还没有选中的笔记</h3>
            <p>你可以从当前回答存入笔记库，或直接在这里创建一份新的结构化笔记。</p>
          </div>
        ) : (
          <>
            <div className="notebook-library-detail-head">
              <div>
                <p className="notebook-library-kicker">笔记详情</p>
                <h3>{selectedNote.title}</h3>
                <p className="notebook-library-detail-meta">
                  创建于 {formatTime(selectedNote.createdAt)}，更新于{' '}
                  {formatTime(selectedNote.updatedAt)}
                </p>
                {selectedFolderPath.length ? (
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    目录：{selectedFolderPath.join(' / ')}
                  </p>
                ) : null}
              </div>
              <div className="notebook-library-detail-actions">
                {activeFolder ? (
                  <button
                    type="button"
                    className="notebook-library-secondary-button"
                    onClick={handleRenameFolder}
                  >
                    <PencilLine size={15} />
                    重命名文件夹
                  </button>
                ) : null}
                {selectedNote.folderId ? (
                  <button
                    type="button"
                    className="notebook-library-danger-button"
                    onClick={() => onDeleteFolder(selectedNote.folderId!)}
                  >
                    删除文件夹
                  </button>
                ) : null}
                <button
                  type="button"
                  className="notebook-library-danger-button"
                  onClick={() => onDeleteNote(selectedNote.id)}
                >
                  <Trash2 size={15} />
                  删除笔记
                </button>
              </div>
            </div>

            <div className="notebook-library-editor-grid">
              <label className="notebook-library-field">
                <span>标题</span>
                <input
                  value={selectedNote.title}
                  onChange={(event) => onUpdateNote(selectedNote.id, { title: event.target.value })}
                />
              </label>

              <label className="notebook-library-field">
                <span>文件夹</span>
                <select
                  value={selectedNote.folderId || ''}
                  onChange={(event) => {
                    const nextFolderId = event.target.value || null
                    onUpdateNote(selectedNote.id, {
                      folderId: nextFolderId,
                      categoryPath: getFolderPath(safeData.folders, nextFolderId),
                    })
                  }}
                >
                  <option value="">未分类</option>
                  {folderOptions.map(({ folder, path }) => (
                    <option key={folder.id} value={folder.id}>
                      {path.join(' / ')}
                    </option>
                  ))}
                </select>
              </label>

              <label className="notebook-library-field notebook-library-field-full">
                <span>摘要</span>
                <textarea
                  rows={4}
                  value={selectedNote.summary}
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, { summary: event.target.value })
                  }
                />
              </label>

              <label className="notebook-library-field notebook-library-field-full">
                <span>标签</span>
                <input
                  value={selectedNote.tags.join('，')}
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, { tags: parseTags(event.target.value) })
                  }
                />
              </label>

              <label className="notebook-library-field notebook-library-field-full">
                <span>正文</span>
                <textarea
                  rows={18}
                  value={selectedNote.content}
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, { content: event.target.value })
                  }
                />
              </label>
            </div>

            <section className="notebook-library-preview">
              <div className="notebook-library-preview-head">
                <p className="notebook-library-kicker">Markdown 预览</p>
                <p className="text-sm text-[var(--text-secondary)]">
                  存储后的笔记会按 Markdown 自动渲染，Mermaid 会单独预览。
                </p>
              </div>
              <div className="notebook-library-preview-body">
                {previewMarkdown ? (
                  <MarkdownBlock content={previewMarkdown} className="text-sm leading-7" />
                ) : (
                  <p className="text-sm text-[var(--text-secondary)]">当前正文里还没有可预览的 Markdown 文本。</p>
                )}
              </div>
              {mermaidBlocks.length ? (
                <div className="mt-4 space-y-4">
                  {mermaidBlocks.map((block, index) => (
                    <WenMindMapPanel
                      key={block.id}
                      title={`Mermaid 预览 ${index + 1}`}
                      mermaid={block.source}
                    />
                  ))}
                </div>
              ) : null}
            </section>
          </>
        )}
      </section>
    </div>
  )
}
