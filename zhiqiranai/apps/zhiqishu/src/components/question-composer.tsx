import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'

import type { AskMode } from '#/lib/auth'
import type { UploadedImageAsset } from '#/lib/zhiqishu-protocol'
import { useSessionStore } from '#/stores/session-store'

interface QuestionComposerProps {
  sessionId?: string
}

const quickPrompts = [
  '请先判断这道题考查的知识点',
  '换一种更适合初中生理解的方法讲解',
  '补一张函数图像来辅助说明',
  '结合我上传的题图，先识别条件再讲解',
]

export function QuestionComposer({ sessionId }: QuestionComposerProps) {
  const navigate = useNavigate()
  const { createSession, submitQuestion, getSessionById, isSubmitting } =
    useSessionStore()
  const [question, setQuestion] = useState('')
  const [mode, setMode] = useState<AskMode>('text_plus')
  const [error, setError] = useState<string | null>(null)
  const [uploadedImages, setUploadedImages] = useState<UploadedImageAsset[]>([])
  const [uploading, setUploading] = useState(false)
  const activeSession = sessionId ? getSessionById(sessionId) : undefined
  const submitting = sessionId ? isSubmitting(sessionId) : false
  const retainedImages = activeSession?.questionImages ?? []
  const effectiveImages = mergeImages(retainedImages, uploadedImages)

  function fillPrompt(prompt: string) {
    setQuestion(prompt)
    setError(null)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmed = question.trim()
    const normalizedQuestion =
      trimmed || effectiveImages.length > 0
        ? trimmed || '请先识别我上传的题图内容，再按教学讲解方式回答。'
        : ''

    if (!normalizedQuestion) {
      setError('请输入题目或追问内容。')
      return
    }

    if (normalizedQuestion.length > 400) {
      setError('当前输入超过 400 字，请先精简问题。')
      return
    }

    const targetSession = sessionId
      ? { id: sessionId }
      : createSession({ mode })
    submitQuestion({
      sessionId: targetSession.id,
      question: normalizedQuestion,
      mode,
      images: effectiveImages,
    })

    setQuestion('')
    setError(null)
    setUploadedImages([])

    if (!sessionId) {
      await navigate({
        to: '/app/sessions/$sessionId',
        params: { sessionId: targetSession.id },
      })
    }
  }

  async function handleImageUpload(files: FileList | null) {
    if (!files || files.length === 0) {
      return
    }

    const candidates = Array.from(files).slice(
      0,
      Math.max(0, 3 - effectiveImages.length),
    )
    if (candidates.length === 0) {
      setError('最多上传 3 张题图。')
      return
    }

    setUploading(true)
    setError(null)

    try {
      const nextImages: UploadedImageAsset[] = []
      for (const file of candidates) {
        const formData = new FormData()
        formData.append('image', file)

        const response = await fetch('/api/uploads/image', {
          method: 'POST',
          credentials: 'include',
          body: formData,
        })

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            message?: string
          } | null
          throw new Error(payload?.message || '题图上传失败。')
        }

        nextImages.push((await response.json()) as UploadedImageAsset)
      }

      setUploadedImages((current) => [...current, ...nextImages])
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : '题图上传失败。',
      )
    } finally {
      setUploading(false)
    }
  }

  function removeUploadedImage(fileAssetId: string) {
    setUploadedImages((current) =>
      current.filter((item) => item.fileAssetId !== fileAssetId),
    )
  }

  return (
    <section className="rounded-[28px] border border-white/10 bg-white/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-200">
            P2-10
          </p>
          <h2 className="mt-2 text-xl font-semibold text-white">题目输入区</h2>
          {activeSession?.stageLabel ? (
            <p className="mt-2 text-sm text-slate-400">
              当前阶段：{activeSession.stageLabel}
            </p>
          ) : null}
        </div>
        <label className="flex items-center gap-3 rounded-full border border-white/10 bg-slate-950/60 px-4 py-2 text-sm text-slate-200">
          模式
          <select
            value={mode}
            onChange={(event) => setMode(event.target.value as AskMode)}
            className="bg-transparent text-sm text-cyan-100 outline-none"
          >
            <option value="text_plus">图文讲解</option>
            <option value="animation">动画推导</option>
          </select>
        </label>
      </div>

      <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
        <textarea
          value={question}
          onChange={(event) => {
            setQuestion(event.target.value)
            setError(null)
          }}
          rows={6}
          placeholder="输入题目、追问或教学目标，例如：请解释为什么这个二次函数有两个零点。"
          className="w-full rounded-[24px] border border-white/10 bg-slate-950/80 px-4 py-4 text-sm leading-7 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40"
        />

        <div className="rounded-[24px] border border-dashed border-white/10 bg-slate-950/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-white">题图上传</p>
              <p className="text-xs leading-6 text-slate-400">
                支持 PNG、JPG、WEBP、GIF，单张不超过 8MB，最多 3 张。
              </p>
            </div>
            <label className="cursor-pointer rounded-full border border-cyan-300/30 px-4 py-2 text-sm text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/10">
              {uploading ? '正在上传...' : '选择题图'}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="hidden"
                onChange={(event) => {
                  void handleImageUpload(event.target.files)
                  event.currentTarget.value = ''
                }}
              />
            </label>
          </div>

          {effectiveImages.length > 0 ? (
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {effectiveImages.map((image) => {
                const isRetained = retainedImages.some(
                  (item) => item.fileAssetId === image.fileAssetId,
                )

                return (
                  <div
                    key={image.fileAssetId}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-white/5"
                  >
                    <img
                      src={image.url}
                      alt={image.originalFilename}
                      className="h-32 w-full object-cover"
                    />
                    <div className="space-y-2 px-3 py-3 text-xs text-slate-300">
                      <p className="line-clamp-2 min-h-[2.5rem]">
                        {image.originalFilename}
                      </p>
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          {Math.max(1, Math.round(image.fileSize / 1024))} KB
                        </span>
                        {isRetained ? (
                          <span className="rounded-full border border-cyan-300/20 px-3 py-1 text-cyan-100">
                            已关联
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              removeUploadedImage(image.fileAssetId)
                            }
                            className="rounded-full border border-white/10 px-3 py-1 text-slate-300 transition hover:border-rose-300/40 hover:text-rose-200"
                          >
                            移除
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
          {retainedImages.length > 0 ? (
            <p className="mt-3 text-xs leading-6 text-cyan-100/80">
              当前追问会自动沿用已关联题图；如需补充，可继续上传新的题图。
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => fillPrompt(prompt)}
              className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:border-cyan-300/30 hover:text-cyan-100"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-slate-400">
            {error ? (
              <span className="text-rose-300">{error}</span>
            ) : activeSession?.lastError ? (
              <span className="text-rose-300">{activeSession.lastError}</span>
            ) : (
              '基础校验已启用：必填、长度限制、模式选择、图片题上传，当前已接入 ask/stream 与 followup。'
            )}
          </div>
          <button
            type="submit"
            disabled={submitting || uploading}
            className="rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-200"
          >
            {uploading
              ? '题图上传中...'
              : submitting
                ? '正在生成结构化回答...'
                : sessionId
                  ? '提交当前问题'
                  : '创建会话并继续'}
          </button>
        </div>
      </form>
    </section>
  )
}

function mergeImages(
  retained: UploadedImageAsset[],
  incoming: UploadedImageAsset[],
) {
  const byId = new Map<string, UploadedImageAsset>()
  for (const item of [...retained, ...incoming]) {
    byId.set(item.fileAssetId, item)
  }

  return [...byId.values()]
}
