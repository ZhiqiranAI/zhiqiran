import { Link, createFileRoute } from '@tanstack/react-router'
import { Clock3, MessagesSquare } from 'lucide-react'
import { useState } from 'react'

import { SessionDeliveryPanel } from '#/components/session-delivery-panel'
import { QuestionComposer } from '#/components/question-composer'
import { ResponseBlockRenderer } from '#/components/response-block-renderer'
import type { SessionQuestionImage } from '#/lib/sessions'
import { getLatestResponse } from '#/lib/sessions'
import { useSessionStore } from '#/stores/session-store'

export const Route = createFileRoute('/app/sessions/$sessionId')({
  component: SessionDetailPage,
})

function SessionDetailPage() {
  const { sessionId } = Route.useParams()
  const session = useSessionStore((state) => state.getSessionById(sessionId))
  const removeSessionQuestionImage = useSessionStore(
    (state) => state.removeSessionQuestionImage,
  )
  const replaceSessionQuestionImage = useSessionStore(
    (state) => state.replaceSessionQuestionImage,
  )
  const undoReplaceSessionQuestionImage = useSessionStore(
    (state) => state.undoReplaceSessionQuestionImage,
  )
  const questionImageUndoMap = useSessionStore((state) =>
    Object.prototype.hasOwnProperty.call(state.questionImageUndoMap, sessionId)
      ? state.questionImageUndoMap[sessionId]
      : undefined,
  )
  const latestResponse = getLatestResponse(session)
  const [activeAnchor, setActiveAnchor] = useState<string | null>(null)
  const [imageActionError, setImageActionError] = useState<string | null>(null)
  const [pendingImageId, setPendingImageId] = useState<string | null>(null)
  const questionImageUndoEntries = questionImageUndoMap ?? {}

  function focusVisualAnchor(anchorKey: string) {
    setActiveAnchor(anchorKey)
    if (typeof document === 'undefined') {
      return
    }

    const element = document.querySelector<HTMLElement>(
      `[data-visual-anchor="${anchorKey}"]`,
    )
    element?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  async function handleRemoveQuestionImage(fileAssetId: string) {
    setPendingImageId(fileAssetId)
    setImageActionError(null)

    try {
      const response = await fetch(
        `/api/zhiqishu/sessions/${sessionId}/images?fileAssetId=${encodeURIComponent(fileAssetId)}`,
        {
          method: 'DELETE',
          credentials: 'include',
        },
      )

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(payload?.message || '移除题图失败。')
      }

      removeSessionQuestionImage(sessionId, fileAssetId)
    } catch (error) {
      setImageActionError(
        error instanceof Error ? error.message : '移除题图失败。',
      )
    } finally {
      setPendingImageId(null)
    }
  }

  async function handleReplaceQuestionImage(
    previousFileAssetId: string,
    file: File | null,
  ) {
    if (!file) {
      return
    }

    setPendingImageId(previousFileAssetId)
    setImageActionError(null)

    try {
      const formData = new FormData()
      formData.append('image', file)
      formData.append('replaceFileAssetId', previousFileAssetId)

      const response = await fetch(
        `/api/zhiqishu/sessions/${sessionId}/images`,
        {
          method: 'POST',
          credentials: 'include',
          body: formData,
        },
      )

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(payload?.message || '替换题图失败。')
      }

      const payload = (await response.json()) as {
        image: SessionQuestionImage
      }
      replaceSessionQuestionImage(sessionId, previousFileAssetId, payload.image)
    } catch (error) {
      setImageActionError(
        error instanceof Error ? error.message : '替换题图失败。',
      )
    } finally {
      setPendingImageId(null)
    }
  }

  async function handleUndoQuestionImage(
    currentFileAssetId: string,
    restoreImage: SessionQuestionImage,
  ) {
    setPendingImageId(currentFileAssetId)
    setImageActionError(null)

    try {
      const response = await fetch(
        `/api/zhiqishu/sessions/${sessionId}/images`,
        {
          method: 'POST',
          credentials: 'include',
          headers: {
            'content-type': 'application/json',
          },
          body: JSON.stringify({
            action: 'undo_replace',
            currentFileAssetId,
            restoreImage,
          }),
        },
      )

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          message?: string
        } | null
        throw new Error(payload?.message || '撤销替换失败。')
      }

      const payload = (await response.json().catch(() => null)) as {
        image?: SessionQuestionImage
      } | null
      undoReplaceSessionQuestionImage(
        sessionId,
        currentFileAssetId,
        payload?.image ?? restoreImage,
      )
    } catch (error) {
      setImageActionError(
        error instanceof Error ? error.message : '撤销替换失败。',
      )
    } finally {
      setPendingImageId(null)
    }
  }

  if (!session) {
    return (
      <section className="rounded-[28px] border border-dashed border-white/10 bg-slate-950/40 px-6 py-12 text-center">
        <h2 className="text-2xl font-semibold text-white">未找到对应会话</h2>
        <p className="mt-3 text-sm leading-7 text-slate-300">
          当前会话可能已被删除，请返回列表重新选择或创建新的题目会话。
        </p>
        <Link
          to="/app/sessions"
          className="mt-6 inline-flex rounded-full bg-cyan-300 px-5 py-3 text-sm font-medium text-slate-950 transition hover:bg-cyan-200"
        >
          返回会话列表
        </Link>
      </section>
    )
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 rounded-[28px] border border-white/10 bg-white/5 p-5 lg:grid-cols-[1.2fr_0.8fr]">
        <div>
          <p className="text-xs uppercase tracking-[0.3em] text-cyan-200">
            P2-09 / P2-10
          </p>
          <h2 className="mt-2 text-3xl font-semibold text-white">
            {session.title}
          </h2>
          <div className="mt-4 flex flex-wrap gap-3 text-sm text-slate-300">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
              <MessagesSquare className="h-4 w-4 text-cyan-300" />
              {session.messages.length} 条消息
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2">
              <Clock3 className="h-4 w-4 text-cyan-300" />
              最近更新：{new Date(session.updatedAt).toLocaleString('zh-CN')}
            </span>
          </div>
        </div>
        <div className="rounded-[24px] border border-cyan-300/20 bg-cyan-300/10 p-4 text-sm leading-6 text-cyan-50">
          当前详情页已接入 ask/stream、追问、结构化 block
          渲染和本地时间线同步。数据库可用时，同一条链路会继续把会话、
          消息、回答和回答块写入正式表。
        </div>
      </section>

      {session.questionImages.length > 0 ? (
        <section className="rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-medium text-white">已关联题图</h3>
            <span className="text-xs uppercase tracking-[0.2em] text-cyan-200">
              {session.questionImages.length} 张
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-400">
            继续追问时会自动沿用这些题图，无需重复上传；最近一次替换支持撤销。
          </p>
          {imageActionError ? (
            <p className="mt-3 text-sm text-rose-300">{imageActionError}</p>
          ) : null}
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {session.questionImages.map((image) => {
              const undoImage =
                questionImageUndoEntries[image.fileAssetId] ?? null

              return (
                <article
                  key={image.fileAssetId}
                  className="overflow-hidden rounded-2xl border border-white/10 bg-white/5"
                >
                  <img
                    src={image.url}
                    alt={image.originalFilename}
                    className="h-36 w-full object-cover"
                  />
                  <div className="space-y-2 px-3 py-3 text-xs text-slate-300">
                    <p className="line-clamp-2 min-h-[2.5rem]">
                      {image.originalFilename}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <span>
                        {Math.max(1, Math.round(image.fileSize / 1024))} KB
                      </span>
                      <span className="rounded-full border border-cyan-300/20 px-3 py-1 text-cyan-100">
                        会话级
                      </span>
                    </div>
                    {undoImage ? (
                      <p className="rounded-2xl border border-amber-300/20 bg-amber-300/10 px-3 py-2 text-[11px] leading-5 text-amber-100">
                        当前题图由“{undoImage.originalFilename}
                        ”替换而来，可一键撤销。
                      </p>
                    ) : null}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={pendingImageId === image.fileAssetId}
                        onClick={() =>
                          void handleRemoveQuestionImage(image.fileAssetId)
                        }
                        className="rounded-full border border-white/10 px-3 py-1 text-slate-200 transition hover:border-rose-300/40 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {pendingImageId === image.fileAssetId
                          ? '处理中...'
                          : '移除'}
                      </button>
                      <label className="cursor-pointer rounded-full border border-cyan-300/30 px-3 py-1 text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/10">
                        替换
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          className="hidden"
                          onChange={(event) => {
                            void handleReplaceQuestionImage(
                              image.fileAssetId,
                              event.currentTarget.files?.[0] ?? null,
                            )
                            event.currentTarget.value = ''
                          }}
                        />
                      </label>
                      {undoImage ? (
                        <button
                          type="button"
                          disabled={pendingImageId === image.fileAssetId}
                          onClick={() =>
                            void handleUndoQuestionImage(
                              image.fileAssetId,
                              undoImage,
                            )
                          }
                          className="rounded-full border border-amber-300/30 px-3 py-1 text-amber-100 transition hover:border-amber-200 hover:bg-amber-300/10 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {pendingImageId === image.fileAssetId
                            ? '处理中...'
                            : '撤销替换'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ) : null}

      <QuestionComposer sessionId={session.id} />

      <SessionDeliveryPanel session={session} />

      {latestResponse ? (
        <section className="space-y-3 rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-lg font-medium text-white">结构化回答</h3>
            <span className="text-xs uppercase tracking-[0.2em] text-cyan-200">
              {latestResponse.status}
            </span>
          </div>
          {latestResponse.blocks.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm leading-6 text-slate-400">
              当前正在等待 block 返回，生成后会在这里按结构化方式渲染。
            </div>
          ) : (
            latestResponse.blocks.map((block) => (
              <ResponseBlockRenderer
                key={block.id}
                block={block}
                activeAnchor={activeAnchor}
                onFocusAnchor={focusVisualAnchor}
              />
            ))
          )}
          {latestResponse.validationReport ? (
            <div className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-4 text-sm leading-6 text-emerald-50">
              <p className="font-medium">
                验证结论：{latestResponse.validationReport.summary}
              </p>
              <ul className="mt-2 space-y-1">
                {latestResponse.validationReport.checks.map((item) => (
                  <li key={item}>- {item}</li>
                ))}
              </ul>
              {Array.isArray(latestResponse.validationReport.mistakes) &&
              latestResponse.validationReport.mistakes.length > 0 ? (
                <div className="mt-3">
                  <p className="font-medium">易错点</p>
                  <ul className="mt-1 space-y-1">
                    {latestResponse.validationReport.mistakes.map((item) => (
                      <li key={item}>- {item}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {Array.isArray(latestResponse.validationReport.qualityRules) &&
              latestResponse.validationReport.qualityRules.length > 0 ? (
                <div className="mt-3 text-emerald-100/90">
                  质量规则：
                  {latestResponse.validationReport.qualityRules.join(' / ')}
                </div>
              ) : null}
              {latestResponse.validationReport.degradedReason ? (
                <div className="mt-3 text-amber-100">
                  降级说明：{latestResponse.validationReport.degradedReason}
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3 rounded-[28px] border border-white/10 bg-slate-950/40 p-5">
        <h3 className="text-lg font-medium text-white">会话时间线</h3>
        {session.messages.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-sm leading-6 text-slate-400">
            这里将展示用户问题、系统阶段消息和后续的结构化讲解 block。
          </div>
        ) : (
          session.messages.map((message) => (
            <article
              key={message.id}
              className={`rounded-2xl border px-4 py-4 ${
                message.role === 'user'
                  ? 'border-cyan-300/20 bg-cyan-300/10'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs uppercase tracking-[0.2em] text-slate-400">
                  {message.role === 'user'
                    ? '用户输入'
                    : message.role === 'assistant'
                      ? '回答摘要'
                      : '系统消息'}
                </span>
                <span className="text-xs text-slate-500">
                  {new Date(message.createdAt).toLocaleTimeString('zh-CN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-200">
                {message.content}
              </p>
            </article>
          ))
        )}
      </section>
    </div>
  )
}
