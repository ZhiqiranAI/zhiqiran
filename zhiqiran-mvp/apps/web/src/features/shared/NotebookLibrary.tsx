import {
  CopyPlus,
  Download,
  FilePlus2,
  FolderPlus,
  Import,
  PencilLine,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react'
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

type LibrarySortMode = 'updated_desc' | 'created_desc' | 'title_asc'
type LibraryModeFilter = 'all' | 'note' | 'classroom' | 'video'
type LibrarySubjectFilter = 'all' | 'shu' | 'wen'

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
  const [activeFolderId, setActiveFolderId] = useState<string | 'all' | 'uncategorized'>('all')
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(safeData.notes[0]?.id ?? null)
  const [modeFilter, setModeFilter] = useState<LibraryModeFilter>('all')
  const [subjectFilter, setSubjectFilter] = useState<LibrarySubjectFilter>('all')
  const [selectedTag, setSelectedTag] = useState<string | null>(null)
  const [sortMode, setSortMode] = useState<LibrarySortMode>('updated_desc')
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
      activeFolderId === 'all' || activeFolderId === 'uncategorized'
        ? null
        : collectDescendantFolderIds(safeData.folders, activeFolderId)
    return [...safeData.notes]
      .filter((note) =>
        activeFolderId === 'uncategorized'
          ? !note.folderId
          : scopedFolderIds
            ? Boolean(note.folderId && scopedFolderIds.has(note.folderId))
            : true,
      )
      .filter((note) => (modeFilter === 'all' ? true : note.mode === modeFilter))
      .filter((note) => (subjectFilter === 'all' ? true : note.subject === subjectFilter))
      .filter((note) => (selectedTag ? note.tags.includes(selectedTag) : true))
      .filter((note) => {
        if (!keyword) {
          return true
        }

        const haystack =
          `${note.title}\n${note.summary}\n${note.content}\n${note.tags.join(' ')}\n${note.categoryPath.join(' ')}`.toLowerCase()
        return haystack.includes(keyword)
      })
      .sort((left, right) => {
        switch (sortMode) {
          case 'created_desc':
            return right.createdAt - left.createdAt
          case 'title_asc':
            return left.title.localeCompare(right.title, 'zh-CN')
          case 'updated_desc':
          default:
            return right.updatedAt - left.updatedAt
        }
      })
  }, [activeFolderId, modeFilter, safeData.folders, safeData.notes, search, selectedTag, sortMode, subjectFilter])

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
  const allTags = useMemo(() => {
    const counts = new Map<string, number>()
    safeData.notes.forEach((note) => {
      note.tags.forEach((tag) => counts.set(tag, (counts.get(tag) ?? 0) + 1))
    })
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0], 'zh-CN'))
      .map(([tag, count]) => ({ tag, count }))
  }, [safeData.notes])
  const topTags = allTags.slice(0, 8)
  const libraryStats = useMemo(
    () => [
      { label: '笔记总数', value: String(safeData.notes.length), hint: '已沉淀的结构化内容' },
      { label: '文件夹', value: String(safeData.folders.length), hint: '可继续分层整理' },
      {
        label: '未分类',
        value: String(safeData.notes.filter((note) => !note.folderId).length),
        hint: '还没有归档的笔记',
      },
      { label: '标签', value: String(allTags.length), hint: '可用于检索和回看' },
    ],
    [allTags.length, safeData.folders.length, safeData.notes],
  )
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

  const handleDuplicateNote = () => {
    if (!selectedNote) {
      return
    }

    const nextId = onCreateNote(selectedNote.folderId)
    if (!nextId) {
      return
    }

    onUpdateNote(nextId, {
      title: `${selectedNote.title}（副本）`,
      summary: selectedNote.summary,
      content: selectedNote.content,
      tags: selectedNote.tags,
      categoryPath: selectedNote.categoryPath,
      subject: selectedNote.subject,
      mode: selectedNote.mode,
      sourceResponseId: selectedNote.sourceResponseId ?? null,
    })
    setSelectedNoteId(nextId)
  }

  const handleExportCurrentMarkdown = () => {
    if (!selectedNote) {
      return
    }

    const blob = new Blob([selectedNote.content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${selectedNote.title || '未命名笔记'}.md`
    link.click()
    URL.revokeObjectURL(url)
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

  const selectedNoteWordCount = selectedNote
    ? selectedNote.content.replace(/\s+/g, '').length
    : 0
  const selectedNoteHeadingCount = selectedNote
    ? Array.from(selectedNote.content.matchAll(/^#{1,6}\s+/gm)).length
    : 0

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

        <div className="notebook-library-stats-grid">
          {libraryStats.map((item) => (
            <article key={item.label} className="notebook-library-stat-card">
              <p>{item.label}</p>
              <h3>{item.value}</h3>
              <span>{item.hint}</span>
            </article>
          ))}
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
            placeholder="搜索标题、摘要、正文、标签、目录"
          />
        </label>

        <section className="notebook-library-filter-panel">
          <div className="notebook-library-filter-head">
            <p className="notebook-library-kicker">检索条件</p>
            <span className="notebook-library-filter-head-icon">
              <SlidersHorizontal size={15} />
            </span>
          </div>
          <div className="notebook-library-filter-grid">
            <label className="notebook-library-field">
              <span>模式</span>
              <select value={modeFilter} onChange={(event) => setModeFilter(event.target.value as LibraryModeFilter)}>
                <option value="all">全部模式</option>
                <option value="classroom">课堂模式</option>
                <option value="note">笔记模式</option>
                <option value="video">视频模式</option>
              </select>
            </label>
            <label className="notebook-library-field">
              <span>学科</span>
              <select
                value={subjectFilter}
                onChange={(event) => setSubjectFilter(event.target.value as LibrarySubjectFilter)}
              >
                <option value="all">全部学科</option>
                <option value="shu">知其数</option>
                <option value="wen">知其文</option>
              </select>
            </label>
            <label className="notebook-library-field notebook-library-field-full">
              <span>排序</span>
              <select value={sortMode} onChange={(event) => setSortMode(event.target.value as LibrarySortMode)}>
                <option value="updated_desc">按最近更新</option>
                <option value="created_desc">按创建时间</option>
                <option value="title_asc">按标题名称</option>
              </select>
            </label>
          </div>
          {topTags.length ? (
            <div className="notebook-library-tag-filter-row">
              <button
                type="button"
                className={[
                  'notebook-library-tag-filter',
                  selectedTag === null ? 'notebook-library-tag-filter-active' : '',
                ].join(' ')}
                onClick={() => setSelectedTag(null)}
              >
                全部标签
              </button>
              {topTags.map(({ tag, count }) => (
                <button
                  key={tag}
                  type="button"
                  className={[
                    'notebook-library-tag-filter',
                    selectedTag === tag ? 'notebook-library-tag-filter-active' : '',
                  ].join(' ')}
                  onClick={() => setSelectedTag(tag)}
                >
                  {tag}
                  <span>{count}</span>
                </button>
              ))}
            </div>
          ) : null}
          <p className="notebook-library-filter-summary">
            当前筛出 {filteredNotes.length} 篇笔记
            {selectedTag ? ` · 标签：${selectedTag}` : ''}
          </p>
        </section>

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
            <span className="notebook-library-folder-count">{safeData.notes.length}</span>
          </button>
          <button
            type="button"
            className={[
              'notebook-library-folder-chip',
              activeFolderId === 'uncategorized' ? 'notebook-library-folder-chip-active' : '',
            ].join(' ')}
            onClick={() => setActiveFolderId('uncategorized')}
          >
            未分类
            <span className="notebook-library-folder-count">
              {safeData.notes.filter((note) => !note.folderId).length}
            </span>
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
                <div className="notebook-library-detail-metrics">
                  <span>字数 {selectedNoteWordCount}</span>
                  <span>标签 {selectedNote.tags.length}</span>
                  <span>标题层级 {selectedNoteHeadingCount}</span>
                  <span>Mermaid {mermaidBlocks.length}</span>
                </div>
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
                  className="notebook-library-secondary-button"
                  onClick={handleDuplicateNote}
                >
                  <CopyPlus size={15} />
                  复制笔记
                </button>
                <button
                  type="button"
                  className="notebook-library-secondary-button"
                  onClick={handleExportCurrentMarkdown}
                >
                  <Download size={15} />
                  导出 Markdown
                </button>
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

              <label className="notebook-library-field">
                <span>模式</span>
                <select
                  value={selectedNote.mode}
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, {
                      mode: event.target.value as KnowledgeNote['mode'],
                    })
                  }
                >
                  <option value="classroom">课堂模式</option>
                  <option value="note">笔记模式</option>
                  <option value="video">视频模式</option>
                </select>
              </label>

              <label className="notebook-library-field">
                <span>学科</span>
                <select
                  value={selectedNote.subject}
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, {
                      subject: event.target.value as KnowledgeNote['subject'],
                    })
                  }
                >
                  <option value="shu">知其数</option>
                  <option value="wen">知其文</option>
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
                <span>来源响应 ID</span>
                <input
                  value={selectedNote.sourceResponseId ?? ''}
                  placeholder="没有来源时可留空"
                  onChange={(event) =>
                    onUpdateNote(selectedNote.id, {
                      sourceResponseId: event.target.value.trim() || null,
                    })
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
