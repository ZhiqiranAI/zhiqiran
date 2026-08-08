import { useRef, useState } from 'react'
import { ImagePlus, LoaderCircle, SendHorizonal, X } from 'lucide-react'
import type { AskStreamRequest } from '@zhiqiran/mvp-protocol'

type ComposerProps = {
  composerId?: string
  placeholder: string
  loading: boolean
  sendShortcut?: 'enter' | 'mod+enter'
  title?: string
  description?: string
  submitLabel?: string
  onSubmit: (payload: AskStreamRequest) => Promise<void>
}

const IMAGE_ONLY_FALLBACK_QUESTION = '请识别图片中的题目，并生成完整的题解、步骤与验证。'
const EMPTY_INPUT_ERROR = '请先输入问题，或上传包含题目的图片后再提交。'
const INVALID_IMAGE_ERROR = '已上传的图片无法解析，请移除后重新上传有效的图片文件。'
const UPLOAD_TYPE_ERROR = '仅支持上传图片文件，请重新选择。'

export function Composer(props: ComposerProps) {
  const [question, setQuestion] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [error, setError] = useState('')
  const inputRef = useRef<HTMLInputElement | null>(null)
  const sendShortcut = props.sendShortcut ?? 'enter'
  const title = props.title ?? '直接提问就行'
  const description =
    props.description ?? '可以直接输入问题，也可以粘贴题目、原文或草稿。'
  const submitLabel = props.submitLabel ?? '开始讲解'

  async function handleFiles(fileList: FileList | null) {
    if (!fileList?.length) {
      return
    }

    const files = Array.from(fileList)
    if (files.some((file) => !file.type.startsWith('image/'))) {
      setError(UPLOAD_TYPE_ERROR)
      return
    }

    try {
      const nextImages = await Promise.all(files.map(fileToDataUrl))
      setImages((current) => [...current, ...nextImages])
      setError('')
    } catch {
      setError(INVALID_IMAGE_ERROR)
    }
  }

  async function handleSubmit() {
    const trimmedQuestion = question.trim()
    const validImages = images.filter(isValidImageDataUrl)

    if (!trimmedQuestion && validImages.length === 0) {
      setError(images.length > 0 ? INVALID_IMAGE_ERROR : EMPTY_INPUT_ERROR)
      return
    }

    if (images.length > 0 && validImages.length !== images.length) {
      setError(INVALID_IMAGE_ERROR)
      return
    }

    setError('')
    await props.onSubmit({
      question: trimmedQuestion || IMAGE_ONLY_FALLBACK_QUESTION,
      imageDataUrls: validImages,
      options: {
        audience: 'student',
      },
    })

    setQuestion('')
    setImages([])
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    const shouldSubmit =
      sendShortcut === 'enter'
        ? event.key === 'Enter' && !event.shiftKey
        : event.key === 'Enter' && (event.metaKey || event.ctrlKey)

    if (!shouldSubmit) {
      return
    }

    event.preventDefault()
    void handleSubmit()
  }

  return (
    <section
      id={props.composerId}
      className="workspace-composer-card workspace-composer-stage rounded-[20px] p-4 xl:p-5"
    >
      <div className="mb-4 flex items-start justify-between gap-4">
        <div>
          <p className="workspace-kicker mb-1">
            输入
          </p>
          <h2 className="text-[1.05rem] font-semibold text-[var(--text-primary)]">{title}</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{description}</p>
        </div>
        <div className="workspace-composer-shortcut">
          {sendShortcut === 'enter' ? 'Enter 发送 · Shift + Enter 换行' : 'Cmd/Ctrl + Enter 发送'}
        </div>
      </div>

      <label className="mb-4 block">
        <textarea
          rows={5}
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value)
            if (error) {
              setError('')
            }
          }}
          onKeyDown={handleKeyDown}
          className="workspace-composer-textarea w-full rounded-[14px] px-4 py-3 text-sm leading-7 outline-none transition"
          placeholder={`${props.placeholder}\n\n也可以直接粘贴题目、原文、作文题或需要讲解的内容。`}
        />
      </label>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="workspace-secondary-button workspace-command-button inline-flex items-center gap-2 rounded-[12px] px-4 py-2 text-sm font-medium"
        >
          <ImagePlus size={16} />
          上传图片
        </button>
        <button
          type="button"
          onClick={() => {
            setQuestion('')
            setImages([])
            setError('')
          }}
          className="workspace-secondary-button workspace-command-button inline-flex items-center gap-2 rounded-[12px] px-4 py-2 text-sm font-medium"
        >
          <X size={16} />
          清空重来
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => {
            void handleFiles(event.target.files)
            event.currentTarget.value = ''
          }}
        />
      </div>

      {images.length ? (
        <div className="mb-4 grid grid-cols-3 gap-3">
          {images.map((image) => (
            <div
              key={image}
              className="workspace-image-preview relative overflow-hidden rounded-[16px] border border-[var(--line-soft)] bg-[var(--surface-secondary)]"
            >
              <img src={image} alt="上传预览" className="h-28 w-full object-cover" />
              <button
                type="button"
                aria-label="移除已上传图片"
                className="workspace-image-preview-remove absolute right-2 top-2 rounded-[10px] bg-[rgba(21,34,50,0.76)] p-1 text-white shadow-[var(--shadow-soft)]"
                onClick={() => {
                  setImages((current) => current.filter((item) => item !== image))
                  setError('')
                }}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mb-3 text-sm text-[var(--text-danger,#c2410c)]">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={() => void handleSubmit()}
        disabled={props.loading}
        className="app-primary-button workspace-primary-command inline-flex w-full items-center justify-center gap-2 rounded-[12px] px-5 py-3 text-sm font-semibold disabled:opacity-70"
      >
        {props.loading ? <LoaderCircle className="animate-spin" size={16} /> : <SendHorizonal size={16} />}
        {props.loading ? '正在生成教学内容...' : submitLabel}
      </button>
    </section>
  )
}

function isValidImageDataUrl(value: string) {
  const match = /^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/.exec(value)
  if (!match) {
    return false
  }

  try {
    return atob(match[1]).length > 0
  } catch {
    return false
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}
