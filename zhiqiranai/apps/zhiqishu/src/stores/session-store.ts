import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { AskMode } from '#/lib/auth'
import type {
  ResponseBlockRecord,
  SessionMessage,
  SessionQuestionImage,
  SessionRecord,
  SessionResponseRecord,
} from '#/lib/sessions'
import {
  buildAssistantMessageFromBlocks,
  buildSessionTitle,
  getLatestResponse,
} from '#/lib/sessions'
import { consumeZhiqishuSseStream } from '#/lib/zhiqishu-protocol'
import type {
  FollowupResponse,
  UploadedImageAsset,
  ZhiqishuStreamEvent,
} from '#/lib/zhiqishu-protocol'

interface CreateSessionInput {
  title?: string
  mode?: AskMode
}

type QuestionImageUndoMap = Record<
  string,
  Partial<Record<string, SessionQuestionImage>>
>

interface SessionStoreState {
  sessions: SessionRecord[]
  pendingSessionIds: string[]
  questionImageUndoMap: QuestionImageUndoMap
  createSession: (input?: CreateSessionInput) => SessionRecord
  deleteSession: (sessionId: string) => void
  setSessionQuestionImages: (
    sessionId: string,
    questionImages: SessionQuestionImage[],
  ) => void
  removeSessionQuestionImage: (sessionId: string, fileAssetId: string) => void
  replaceSessionQuestionImage: (
    sessionId: string,
    previousFileAssetId: string,
    nextImage: SessionQuestionImage,
  ) => void
  undoReplaceSessionQuestionImage: (
    sessionId: string,
    currentFileAssetId: string,
    restoreImage: SessionQuestionImage,
  ) => void
  submitQuestion: (input: {
    sessionId: string
    question: string
    mode: AskMode
    images?: UploadedImageAsset[]
  }) => SessionRecord | null
  getSessionById: (sessionId: string) => SessionRecord | undefined
  isSubmitting: (sessionId: string) => boolean
}

function createId(prefix: string) {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID()
  }

  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

function createEmptySession(input?: CreateSessionInput): SessionRecord {
  const now = new Date().toISOString()
  return {
    id: createId('session'),
    title: input?.title?.trim() || '未命名会话',
    createdAt: now,
    updatedAt: now,
    mode: input?.mode ?? 'text_plus',
    subject: 'math',
    status: 'running',
    messages: [],
    questionImages: [],
    responses: [],
    latestResponseId: null,
    stageLabel: null,
    lastError: null,
  }
}

function normalizeSession(
  input: Partial<SessionRecord> & Pick<SessionRecord, 'id'>,
) {
  return {
    id: input.id,
    title: input.title ?? '未命名会话',
    createdAt: input.createdAt ?? new Date().toISOString(),
    updatedAt: input.updatedAt ?? new Date().toISOString(),
    mode: input.mode ?? 'text_plus',
    subject: input.subject ?? 'math',
    status: input.status ?? 'running',
    messages: input.messages ?? [],
    questionImages: input.questionImages ?? [],
    responses: input.responses ?? [],
    latestResponseId: input.latestResponseId ?? null,
    stageLabel: input.stageLabel ?? null,
    lastError: input.lastError ?? null,
  } satisfies SessionRecord
}

function createUserMessage(input: {
  question: string
  mode: AskMode
}): SessionMessage {
  return {
    id: createId('msg'),
    role: 'user',
    content: input.question,
    createdAt: new Date().toISOString(),
    mode: input.mode,
  }
}

function createPendingResponse(input: {
  responseId: string
  questionMessageId: string
  instruction?: string | null
}): SessionResponseRecord {
  const now = new Date().toISOString()
  return {
    id: input.responseId,
    questionMessageId: input.questionMessageId,
    answerMessageId: null,
    instruction: input.instruction ?? null,
    status: 'streaming',
    blocks: [],
    validationReport: null,
    summary: {
      hasVerification: false,
      hasSummary: false,
    },
    createdAt: now,
    updatedAt: now,
  }
}

export const useSessionStore = create<SessionStoreState>()(
  persist(
    (set, get) => ({
      sessions: [],
      pendingSessionIds: [],
      questionImageUndoMap: {},
      createSession(input) {
        const session = createEmptySession(input)

        set((state) => ({ sessions: [session, ...state.sessions] }))
        return session
      },
      deleteSession(sessionId) {
        set((state) => ({
          sessions: state.sessions.filter(
            (session) => session.id !== sessionId,
          ),
          questionImageUndoMap: Object.fromEntries(
            Object.entries(state.questionImageUndoMap).filter(
              ([key]) => key !== sessionId,
            ),
          ),
        }))

        void fetch(`/api/zhiqishu/sessions/${sessionId}`, {
          method: 'DELETE',
          credentials: 'include',
        }).catch(() => undefined)
      },
      setSessionQuestionImages(sessionId, questionImages) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  questionImages,
                  updatedAt: new Date().toISOString(),
                }
              : session,
          ),
        }))
      },
      removeSessionQuestionImage(sessionId, fileAssetId) {
        set((state) => ({
          sessions: state.sessions.map((session) =>
            session.id === sessionId
              ? {
                  ...session,
                  questionImages: session.questionImages.filter(
                    (item) => item.fileAssetId !== fileAssetId,
                  ),
                  updatedAt: new Date().toISOString(),
                }
              : session,
          ),
          questionImageUndoMap: {
            ...state.questionImageUndoMap,
            [sessionId]: Object.fromEntries(
              Object.entries(
                state.questionImageUndoMap[sessionId] ?? {},
              ).filter(([key]) => key !== fileAssetId),
            ),
          },
        }))
      },
      replaceSessionQuestionImage(sessionId, previousFileAssetId, nextImage) {
        set((state) => ({
          sessions: state.sessions.map((session) => {
            if (session.id !== sessionId) {
              return session
            }

            const nextQuestionImages = session.questionImages.map((item) =>
              item.fileAssetId === previousFileAssetId ? nextImage : item,
            )

            return {
              ...session,
              questionImages: nextQuestionImages.some(
                (item) => item.fileAssetId === nextImage.fileAssetId,
              )
                ? nextQuestionImages
                : [...nextQuestionImages, nextImage],
              updatedAt: new Date().toISOString(),
            }
          }),
          questionImageUndoMap: {
            ...state.questionImageUndoMap,
            [sessionId]: {
              ...(state.questionImageUndoMap[sessionId] ?? {}),
              ...(state.sessions
                .find((session) => session.id === sessionId)
                ?.questionImages.some(
                  (item) => item.fileAssetId === previousFileAssetId,
                )
                ? previousImageForUndo(
                    state.sessions,
                    sessionId,
                    previousFileAssetId,
                    nextImage,
                  )
                : {}),
            },
          },
        }))
      },
      undoReplaceSessionQuestionImage(
        sessionId,
        currentFileAssetId,
        restoreImage,
      ) {
        set((state) => {
          const currentUndoMap = {
            ...(state.questionImageUndoMap[sessionId] ?? {}),
          }
          delete currentUndoMap[currentFileAssetId]

          return {
            sessions: state.sessions.map((session) => {
              if (session.id !== sessionId) {
                return session
              }

              return {
                ...session,
                questionImages: session.questionImages.map((item) =>
                  item.fileAssetId === currentFileAssetId ? restoreImage : item,
                ),
                updatedAt: new Date().toISOString(),
              }
            }),
            questionImageUndoMap: {
              ...state.questionImageUndoMap,
              [sessionId]: currentUndoMap,
            },
          }
        })
      },
      submitQuestion({ sessionId, question, mode, images }) {
        const normalizedQuestion = question.trim()
        if (!normalizedQuestion) {
          return null
        }

        const existingSession = get().getSessionById(sessionId)
        const baseSession = existingSession ?? get().createSession({ mode })
        const latestResponse = getLatestResponse(baseSession)
        const mergedImages = mergeQuestionImages(
          baseSession.questionImages,
          images ?? [],
        )
        const questionMessage = createUserMessage({
          question: normalizedQuestion,
          mode,
        })
        const provisionalResponseId = createId('response')

        set((state) => ({
          pendingSessionIds: Array.from(
            new Set([...state.pendingSessionIds, sessionId]),
          ),
          sessions: state.sessions.map((item) => {
            if (item.id !== sessionId) {
              return item
            }

            const hasQuestion = item.messages.some(
              (message) => message.role === 'user',
            )
            return {
              ...item,
              title: hasQuestion
                ? item.title
                : buildSessionTitle(normalizedQuestion),
              mode,
              status: 'running',
              updatedAt: questionMessage.createdAt,
              stageLabel: '已提交问题，正在连接问答服务。',
              lastError: null,
              messages: [...item.messages, questionMessage],
              questionImages: mergedImages,
              responses: [
                ...item.responses,
                createPendingResponse({
                  responseId: provisionalResponseId,
                  questionMessageId: questionMessage.id,
                  instruction: latestResponse ? normalizedQuestion : null,
                }),
              ],
              latestResponseId: provisionalResponseId,
            }
          }),
        }))

        const finishPending = () => {
          set((state) => ({
            pendingSessionIds: state.pendingSessionIds.filter(
              (item) => item !== sessionId,
            ),
          }))
        }

        if (latestResponse) {
          void submitFollowupRequest({
            sessionId,
            instruction: normalizedQuestion,
            responseId: latestResponse.id,
            provisionalResponseId,
            questionMessageId: questionMessage.id,
            images: mergedImages,
            onResult: (result) => {
              applyFollowupResult({
                sessionId,
                result,
                questionMessageId: questionMessage.id,
              })
            },
            onError: (message) => {
              markResponseFailed({
                sessionId,
                responseId: provisionalResponseId,
                message,
              })
            },
          }).finally(finishPending)

          return get().getSessionById(sessionId) ?? null
        }

        void submitAskStream({
          sessionId,
          question: normalizedQuestion,
          mode,
          images: mergedImages,
          provisionalResponseId,
          questionMessageId: questionMessage.id,
          onEvent: (event) => {
            applyStreamEvent({
              sessionId,
              provisionalResponseId,
              questionMessageId: questionMessage.id,
              event,
            })
          },
          onError: (message) => {
            markResponseFailed({
              sessionId,
              responseId: provisionalResponseId,
              message,
            })
          },
        }).finally(finishPending)

        return get().getSessionById(sessionId) ?? null
      },
      getSessionById(sessionId) {
        return get().sessions.find((item) => item.id === sessionId)
      },
      isSubmitting(sessionId) {
        return get().pendingSessionIds.includes(sessionId)
      },
    }),
    {
      name: 'zhiqishu-session-store',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        sessions: state.sessions,
        questionImageUndoMap: state.questionImageUndoMap,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<SessionStoreState>
          | undefined
        return {
          ...currentState,
          sessions: Array.isArray(persisted?.sessions)
            ? persisted.sessions.map((item) => normalizeSession(item))
            : currentState.sessions,
          pendingSessionIds: [],
          questionImageUndoMap:
            persisted?.questionImageUndoMap &&
            typeof persisted.questionImageUndoMap === 'object'
              ? persisted.questionImageUndoMap
              : {},
        }
      },
    },
  ),
)

async function submitAskStream(input: {
  sessionId: string
  question: string
  mode: AskMode
  images: UploadedImageAsset[]
  provisionalResponseId: string
  questionMessageId: string
  onEvent: (event: ZhiqishuStreamEvent) => void | Promise<void>
  onError: (message: string) => void
}) {
  const response = await fetch('/api/zhiqishu/ask/stream', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sessionId: input.sessionId,
      question: input.question,
      mode: input.mode,
      subject: 'math',
      features: [],
      images: input.images,
      clientRequestId: createRequestId('ask'),
    }),
  })

  if (!response.ok) {
    input.onError('问答主链路暂时不可用，请稍后重试。')
    return
  }

  await consumeZhiqishuSseStream({
    response,
    onEvent: input.onEvent,
  })
}

function createRequestId(prefix: string) {
  return `${prefix}_${createId(prefix).replace(/-/g, '')}`
}

async function submitFollowupRequest(input: {
  sessionId: string
  responseId: string
  instruction: string
  provisionalResponseId: string
  questionMessageId: string
  images: UploadedImageAsset[]
  onResult: (result: FollowupResponse) => void
  onError: (message: string) => void
}) {
  const response = await fetch('/api/zhiqishu/followup', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      sessionId: input.sessionId,
      responseId: input.responseId,
      instruction: input.instruction,
      images: input.images,
    }),
  })

  if (!response.ok) {
    input.onError('继续追问暂时不可用，请稍后重试。')
    return
  }

  input.onResult((await response.json()) as FollowupResponse)
}

function applyStreamEvent(input: {
  sessionId: string
  provisionalResponseId: string
  questionMessageId: string
  event: ZhiqishuStreamEvent
}) {
  useSessionStore.setState((state) => ({
    sessions: state.sessions.map((session) => {
      if (session.id !== input.sessionId) {
        return session
      }

      const nextSession = normalizeSession(session)
      const currentResponseIndex = nextSession.responses.findIndex(
        (item) => item.id === input.provisionalResponseId,
      )
      const currentResponse =
        currentResponseIndex === -1
          ? createPendingResponse({
              responseId: input.provisionalResponseId,
              questionMessageId: input.questionMessageId,
            })
          : nextSession.responses[currentResponseIndex]

      if (currentResponseIndex === -1) {
        nextSession.responses = [...nextSession.responses, currentResponse]
      }

      if (input.event.event === 'stage.changed') {
        nextSession.stageLabel = input.event.data.message
      }

      if (input.event.event === 'block.completed') {
        currentResponse.blocks = mergeResponseBlock(
          currentResponse.blocks,
          input.event.data.block,
        )
        currentResponse.updatedAt = new Date().toISOString()
      }

      if (input.event.event === 'validation.reported') {
        currentResponse.validationReport = input.event.data.report
      }

      if (input.event.event === 'response.completed') {
        currentResponse.status = 'completed'
        currentResponse.summary = {
          hasVerification: input.event.data.stats.hasVerification,
          hasSummary: input.event.data.stats.hasSummary,
        }
        currentResponse.updatedAt = new Date().toISOString()
        nextSession.stageLabel = '结构化回答已完成。'
        nextSession.latestResponseId = currentResponse.id
        nextSession.status = 'completed'

        const assistantText = buildAssistantMessageFromBlocks(
          currentResponse.blocks,
        )
        nextSession.messages = ensureAssistantMessage({
          messages: nextSession.messages,
          questionMessageId: input.questionMessageId,
          assistantText,
        })
      }

      if (input.event.event === 'response.failed') {
        currentResponse.status = 'failed'
        nextSession.lastError = input.event.data.message
        nextSession.stageLabel = '问答链路失败。'
        nextSession.status = 'failed'
      }

      nextSession.updatedAt = new Date().toISOString()
      return nextSession
    }),
  }))
}

function applyFollowupResult(input: {
  sessionId: string
  questionMessageId: string
  result: FollowupResponse
}) {
  useSessionStore.setState((state) => ({
    sessions: state.sessions.map((session) => {
      if (session.id !== input.sessionId) {
        return session
      }

      const nextSession = normalizeSession(session)
      const existingIndex = nextSession.responses.findIndex(
        (item) => item.id === nextSession.latestResponseId,
      )

      const nextResponse: SessionResponseRecord = {
        id: input.result.responseId,
        questionMessageId: input.questionMessageId,
        answerMessageId: null,
        instruction:
          nextSession.messages[nextSession.messages.length - 1]?.content ??
          null,
        status: 'completed',
        blocks: input.result.blocks,
        validationReport: input.result.validationReport,
        summary: input.result.summary,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }

      if (existingIndex === -1) {
        nextSession.responses = [...nextSession.responses, nextResponse]
      } else {
        nextSession.responses[existingIndex] = nextResponse
      }

      nextSession.latestResponseId = nextResponse.id
      nextSession.stageLabel = '追问回答已完成。'
      nextSession.status = 'completed'
      nextSession.updatedAt = new Date().toISOString()
      nextSession.messages = ensureAssistantMessage({
        messages: nextSession.messages,
        questionMessageId: input.questionMessageId,
        assistantText: buildAssistantMessageFromBlocks(nextResponse.blocks),
      })
      return nextSession
    }),
  }))
}

function markResponseFailed(input: {
  sessionId: string
  responseId: string
  message: string
}) {
  useSessionStore.setState((state) => ({
    sessions: state.sessions.map((session) => {
      if (session.id !== input.sessionId) {
        return session
      }

      const nextSession = normalizeSession(session)
      nextSession.lastError = input.message
      nextSession.stageLabel = '问答链路失败。'
      nextSession.status = 'failed'
      nextSession.updatedAt = new Date().toISOString()
      nextSession.responses = nextSession.responses.map((response) =>
        response.id === input.responseId
          ? {
              ...response,
              status: 'failed',
              updatedAt: new Date().toISOString(),
            }
          : response,
      )
      return nextSession
    }),
  }))
}

function mergeResponseBlock(
  blocks: ResponseBlockRecord[],
  block: ResponseBlockRecord,
) {
  const existingIndex = blocks.findIndex((item) => item.id === block.id)
  if (existingIndex === -1) {
    return [...blocks, block].sort(
      (left, right) => left.blockOrder - right.blockOrder,
    )
  }

  return blocks.map((item) => (item.id === block.id ? block : item))
}

function mergeQuestionImages(
  persisted: SessionQuestionImage[],
  incoming: UploadedImageAsset[],
) {
  const byId = new Map<string, SessionQuestionImage>()

  for (const item of [...persisted, ...incoming]) {
    byId.set(item.fileAssetId, item)
  }

  return [...byId.values()]
}

function ensureAssistantMessage(input: {
  messages: SessionMessage[]
  questionMessageId: string
  assistantText: string
}) {
  const nextMessages = [...input.messages]
  const questionIndex = nextMessages.findIndex(
    (message) => message.id === input.questionMessageId,
  )
  const existingAssistant = nextMessages.at(questionIndex + 1) ?? null

  if (existingAssistant && existingAssistant.role === 'assistant') {
    nextMessages[questionIndex + 1] = {
      ...existingAssistant,
      content: input.assistantText,
    }
    return nextMessages
  }

  nextMessages.splice(questionIndex + 1, 0, {
    id: createId('msg'),
    role: 'assistant',
    content: input.assistantText,
    createdAt: new Date().toISOString(),
  })
  return nextMessages
}

function previousImageForUndo(
  sessions: SessionRecord[],
  sessionId: string,
  previousFileAssetId: string,
  nextImage: SessionQuestionImage,
) {
  const previousImage =
    sessions
      .find((session) => session.id === sessionId)
      ?.questionImages.find(
        (item) => item.fileAssetId === previousFileAssetId,
      ) ?? null

  if (!previousImage) {
    return {}
  }

  return {
    [nextImage.fileAssetId]: previousImage,
  }
}
