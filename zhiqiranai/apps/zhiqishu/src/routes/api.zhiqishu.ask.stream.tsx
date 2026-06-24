import { randomUUID } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'

import { encodeSseEvent } from '#/lib/zhiqishu-protocol'
import { requireRequestIdentity } from '#/server/auth'
import {
  attachQuestionImagesToSession,
  completeResponsePersistence,
  createAskPersistence,
  persistResponseBlock,
  recordZhiqishuAudit,
} from '#/server/zhiqishu-db'
import { parseAskStreamRequest } from '#/server/zhiqishu-request'
import { streamStructuredResponse } from '#/server/zhiqishu-orchestrator'
import { resolveUploadedQuestionImages } from '#/server/zhiqishu-upload'
import { analyzeQuestionImages } from '#/server/zhiqishu-vision'

export const Route = createFileRoute('/api/zhiqishu/ask/stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const userId = identity.userId
        const payload = parseAskStreamRequest(await request.json())
        const sessionId = payload.sessionId ?? randomUUID()
        const responseId = randomUUID()
        const persistence = (await createAskPersistence({
          sessionId,
          responseId,
          userId,
          question: payload.question,
          mode: payload.mode,
        })) ?? {
          sessionId,
          questionMessageId: randomUUID(),
          responseId,
        }

        const encoder = new TextEncoder()

        const stream = new ReadableStream<Uint8Array>({
          async start(controller) {
            const blocks = []
            let validationReport = null

            const send = (value: string) => {
              controller.enqueue(encoder.encode(value))
            }

            try {
              const resolvedImages = await resolveUploadedQuestionImages({
                userId,
                images: payload.images,
              })
              const imageAnalysis = await analyzeQuestionImages({
                question: payload.question,
                images: resolvedImages,
                requestId: payload.clientRequestId,
              })
              const mergedFeatures = Array.from(
                new Set([
                  ...payload.features,
                  ...(imageAnalysis?.suggestedFeatures ?? []),
                ]),
              )

              send(
                encodeSseEvent({
                  event: 'session.created',
                  data: {
                    sessionId: persistence.sessionId,
                  },
                }),
              )

              send(
                encodeSseEvent({
                  event: 'message.accepted',
                  data: {
                    messageId: persistence.questionMessageId,
                    sessionId: persistence.sessionId,
                    responseId: persistence.responseId,
                  },
                }),
              )

              if (resolvedImages.length > 0) {
                send(
                  encodeSseEvent({
                    event: 'stage.changed',
                    data: {
                      stage: 'vision',
                      message: imageAnalysis?.degradedReason
                        ? `正在按图片题降级策略继续：${imageAnalysis.degradedReason}`
                        : '正在识别题图并注入问答主链路。',
                    },
                  }),
                )

                await attachQuestionImagesToSession({
                  sessionId: persistence.sessionId,
                  userId,
                  fileAssetIds: resolvedImages
                    .map((item) => item.fileAssetId)
                    .filter((item) => !item.startsWith('local:')),
                  requestId: payload.clientRequestId,
                })
              }

              for await (const event of streamStructuredResponse({
                sessionId: persistence.sessionId,
                responseId: persistence.responseId,
                question: payload.question,
                mode: payload.mode,
                features: mergedFeatures,
                imageAnalysis,
              })) {
                if (event.event === 'block.completed') {
                  blocks.push(event.data.block)
                  await persistResponseBlock({
                    responseId: persistence.responseId,
                    block: event.data.block,
                  })
                }

                if (event.event === 'validation.reported') {
                  validationReport = event.data.report
                }

                if (event.event === 'response.completed') {
                  await completeResponsePersistence({
                    sessionId: persistence.sessionId,
                    responseId: persistence.responseId,
                    userId,
                    questionMessageId: persistence.questionMessageId,
                    blocks,
                    validationReport,
                  })
                }

                send(encodeSseEvent(event))
              }

              await recordZhiqishuAudit({
                bizModule: 'zhiqishu.ask',
                actorUserId: identity.userId,
                action: 'stream_answer',
                targetType: 'zhiqishu_session',
                targetId: persistence.sessionId,
                payload: {
                  requestId: payload.clientRequestId,
                  responseId: persistence.responseId,
                  mode: payload.mode,
                  blockCount: blocks.length,
                  imageCount: resolvedImages.length,
                  visionSource: imageAnalysis?.source ?? null,
                },
              })
            } catch (error) {
              send(
                encodeSseEvent({
                  event: 'response.failed',
                  data: {
                    responseId: persistence.responseId,
                    errorCode: 'STREAM_FAILED',
                    message:
                      error instanceof Error
                        ? error.message
                        : '问答流式接口执行失败。',
                  },
                }),
              )

              await recordZhiqishuAudit({
                bizModule: 'zhiqishu.ask',
                actorUserId: identity.userId,
                action: 'stream_failed',
                targetType: 'zhiqishu_session',
                targetId: persistence.sessionId,
                payload: {
                  requestId: payload.clientRequestId,
                  responseId: persistence.responseId,
                  error: error instanceof Error ? error.message : String(error),
                },
              })
            } finally {
              controller.close()
            }
          },
        })

        return new Response(stream, {
          headers: {
            'content-type': 'text/event-stream; charset=utf-8',
            'cache-control': 'no-cache, no-transform',
            connection: 'keep-alive',
          },
        })
      },
    },
  },
})
