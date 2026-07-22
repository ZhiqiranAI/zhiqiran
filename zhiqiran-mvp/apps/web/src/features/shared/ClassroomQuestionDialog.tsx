import { ArrowUp, LoaderCircle } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type {
  ClassroomQuestionContext,
  ClassroomSessionContentItem,
  StructuredResponse,
  Subject,
  TeachingAssistContentItem,
  TextContentItem,
} from '@zhiqiran/mvp-protocol'
import { MarkdownBlock } from './MarkdownBlock'

type ClassroomQuestionDialogProps = {
  subject: Subject
  response: StructuredResponse
  stageId?: string
  stageTitle: string
  stageObjective: string
  teacherDirective: string
  phase: ClassroomSessionContentItem['phase'] | undefined
  phaseLabel: string | undefined
  sessionTitle: string | undefined
  focusPoints: string[]
  narrative: string
  relatedItemTitles: string[]
  disabled?: boolean
  onSubmitQuestion: (payload: ClassroomQuestionContext) => Promise<StructuredResponse>
}

type ClassroomQuestionEntry = {
  id: string
  question: string
  answer: string
  title: string
  status: 'loading' | 'done' | 'error'
  error?: string
}

export function ClassroomQuestionDialog({
  subject,
  response,
  stageId,
  stageTitle,
  stageObjective,
  teacherDirective,
  phase,
  phaseLabel,
  sessionTitle,
  focusPoints,
  narrative,
  relatedItemTitles,
  disabled = false,
  onSubmitQuestion,
}: ClassroomQuestionDialogProps) {
  const [draft, setDraft] = useState('')
  const [entries, setEntries] = useState<ClassroomQuestionEntry[]>([])
  const [loading, setLoading] = useState(false)
  const historyRef = useRef<HTMLDivElement | null>(null)

  const helperText = useMemo(
    () =>
      subject === 'wen'
        ? '例如：这一段依据为什么能支撑中心？这里的表达作用怎么判断？'
        : '例如：为什么这里先看顶点？参数 a 为什么不改变顶点？',
    [subject],
  )

  useEffect(() => {
    setDraft('')
    setEntries([])
    setLoading(false)
  }, [response.responseId])

  useEffect(() => {
    const node = historyRef.current
    if (!node) {
      return
    }

    if (typeof node.scrollTo === 'function') {
      node.scrollTo({
        top: node.scrollHeight,
        behavior: 'smooth',
      })
      return
    }

    node.scrollTop = node.scrollHeight
  }, [entries, loading])

  async function handleSubmit() {
    const question = draft.trim()
    if (!question || loading || disabled) {
      return
    }

    const entryId = createQuestionEntryId()
    setLoading(true)
    setDraft('')
    setEntries((current) => [
      ...current,
      {
        id: entryId,
        question,
        answer: '',
        title: stageTitle,
        status: 'loading',
      },
    ])

    try {
      const followupResponse = await onSubmitQuestion({
        question,
        sessionTitle,
        phase,
        phaseLabel,
        stageId,
        stageTitle,
        stageObjective,
        teacherDirective,
        focusPoints,
        narrative,
        relatedItemTitles,
      })

      const answer = buildQuestionAnswer(followupResponse)
      setEntries((current) =>
        current.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                title: followupResponse.title || stageTitle,
                answer,
                status: 'done',
                error: undefined,
              }
            : entry,
        ),
      )
    } catch (error) {
      const message = error instanceof Error ? error.message : '补充讲解生成失败，请稍后重试。'
      setEntries((current) =>
        current.map((entry) =>
          entry.id === entryId
            ? {
                ...entry,
                status: 'error',
                error: message,
              }
            : entry,
        ),
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <section
      id="classroom-question-dialog"
      className="classroom-question-dialog"
      aria-label="课堂疑问对话框"
      aria-busy={loading}
    >
      <header className="classroom-question-dialog-header">
        <div>
          <p className="classroom-question-dialog-kicker">即时补讲</p>
          <h3 className="classroom-question-dialog-title">{stageTitle}</h3>
          <p className="classroom-question-dialog-copy">
            系统会围绕当前课堂知识点补充讲解，不打断主课堂流程。
          </p>
        </div>
      </header>

      <div className="classroom-question-focus-row" aria-label="当前知识焦点">
        {focusPoints.slice(0, 3).map((point) => (
          <span key={point} className="classroom-question-focus-chip">
            {point}
          </span>
        ))}
      </div>

      <div ref={historyRef} className="classroom-question-history" aria-live="polite">
        {entries.length === 0 ? (
          <div className="classroom-question-empty">
            <p className="classroom-question-empty-title">可以随时针对当前知识点提问</p>
            <p className="classroom-question-empty-copy">
              {stageObjective || teacherDirective || '我会保持当前课堂的讲解风格，围绕这一步继续讲清楚。'}
            </p>
          </div>
        ) : (
          entries.map((entry) => (
            <article key={entry.id} className="classroom-question-thread">
              <div className="classroom-question-bubble classroom-question-bubble-user">
                <p className="classroom-question-bubble-label">你的疑问</p>
                <p className="classroom-question-bubble-text">{entry.question}</p>
              </div>

              <div className="classroom-question-bubble classroom-question-bubble-answer">
                <p className="classroom-question-bubble-label">{entry.title || '课堂补充讲解'}</p>
                {entry.status === 'loading' ? (
                  <div className="classroom-question-loading">
                    <LoaderCircle className="animate-spin" size={16} />
                    <span>正在围绕当前知识点补充讲解...</span>
                  </div>
                ) : null}
                {entry.status === 'done' ? (
                  <MarkdownBlock content={entry.answer} className="classroom-question-answer-markdown" />
                ) : null}
                {entry.status === 'error' ? (
                  <p className="classroom-question-error">{entry.error ?? '补充讲解生成失败，请稍后重试。'}</p>
                ) : null}
              </div>
            </article>
          ))
        )}
      </div>

      <div className="classroom-question-composer">
        <textarea
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) {
              return
            }

            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              void handleSubmit()
            }
          }}
          placeholder={helperText}
          rows={3}
          className="classroom-question-textarea"
          disabled={loading || disabled}
        />
        <div className="classroom-question-composer-footer">
          <p className="classroom-question-composer-hint">支持继续追问同一知识点，也可以切换到其他当前课堂重点。</p>
          <button
            type="button"
            className="classroom-question-submit"
            onClick={() => void handleSubmit()}
            disabled={loading || disabled || !draft.trim()}
          >
            {loading ? <LoaderCircle className="animate-spin" size={16} /> : <ArrowUp size={16} />}
            <span>发送疑问</span>
          </button>
        </div>
      </div>
    </section>
  )
}

function buildQuestionAnswer(response: StructuredResponse) {
  const session = response.items.find(
    (item): item is ClassroomSessionContentItem => item.kind === 'classroom_session',
  )
  const textItems = response.items.filter((item): item is TextContentItem => item.kind === 'text')
  const teachingAssist = response.items.find(
    (item): item is TeachingAssistContentItem => item.kind === 'teaching_assist',
  )

  const blocks = textItems
    .map((item) => item.content.trim())
    .filter(Boolean)
    .slice(0, 3)

  if (!blocks.length && session?.teacherDirective) {
    blocks.push(session.teacherDirective)
  }

  if (teachingAssist?.knowledgeCard?.content) {
    blocks.push(`### ${teachingAssist.knowledgeCard.title}\n${teachingAssist.knowledgeCard.content}`)
  }

  if (teachingAssist?.stepsPanel?.steps?.length) {
    blocks.push(
      `### 补充讲解路径\n${teachingAssist.stepsPanel.steps
        .map((step) => `- ${step.content}`)
        .join('\n')}`,
    )
  }

  if (session?.focusPoints.length) {
    blocks.push(`### 当前课堂抓手\n${session.focusPoints.map((point) => `- ${point}`).join('\n')}`)
  }

  return blocks.filter(Boolean).join('\n\n') || '我已经围绕当前课堂知识点补充讲解完成。'
}

function createQuestionEntryId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `classroom-question-${Date.now()}`
}
