import { randomUUID } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import {
  attachQuestionImagesToSession,
  completeResponsePersistence,
  createAskPersistence,
  getUserSessionDetail,
  listSessionQuestionImages,
  persistResponseBlock,
  recordZhiqishuAudit,
} from '#/server/zhiqishu-db'
import { parseFollowupRequest } from '#/server/zhiqishu-request'
import { generateStructuredResponse } from '#/server/zhiqishu-orchestrator'
import { analyzeQuestionImages } from '#/server/zhiqishu-vision'
import { resolveUploadedQuestionImages } from '#/server/zhiqishu-upload'

export const Route = createFileRoute('/api/zhiqishu/followup')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const payload = parseFollowupRequest(await request.json())
        const sessionDetail = await getUserSessionDetail(
          payload.sessionId,
          identity.userId,
        )
        const mode = sessionDetail?.mode ?? 'text_plus'
        const responseId = randomUUID()
        const userId = identity.userId
        const carriedImages =
          payload.images.length > 0
            ? payload.images
            : await listSessionQuestionImages(payload.sessionId, userId)

        const persistence = (await createAskPersistence({
          sessionId: payload.sessionId,
          responseId,
          userId,
          question: payload.instruction,
          mode,
        })) ?? {
          sessionId: payload.sessionId,
          questionMessageId: randomUUID(),
          responseId,
        }

        const resolvedImages = await resolveUploadedQuestionImages({
          userId,
          images: carriedImages,
        })
        const imageAnalysis = await analyzeQuestionImages({
          question: payload.instruction,
          images: resolvedImages,
          requestId: `followup_${responseId}`,
        })
        const mergedFeatures = Array.from(
          new Set([
            'text',
            ...(imageAnalysis?.suggestedFeatures ?? []),
          ]),
        )

        await attachQuestionImagesToSession({
          sessionId: payload.sessionId,
          userId,
          fileAssetIds: resolvedImages
            .map((item) => item.fileAssetId)
            .filter((item) => !item.startsWith('local:')),
          requestId: `followup_${responseId}`,
        })

        const result = generateStructuredResponse({
          sessionId: persistence.sessionId,
          responseId: persistence.responseId,
          question: payload.instruction,
          instruction: payload.instruction,
          mode,
          features: mergedFeatures,
          imageAnalysis,
        })

        for (const block of result.blocks) {
          await persistResponseBlock({
            responseId: persistence.responseId,
            block,
          })
        }

        await completeResponsePersistence({
          sessionId: persistence.sessionId,
          responseId: persistence.responseId,
          userId,
          questionMessageId: persistence.questionMessageId,
          blocks: result.blocks,
          validationReport: result.validationReport,
        })

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.followup',
          actorUserId: identity.userId,
          action: 'followup_answer',
          targetType: 'zhiqishu_session',
          targetId: persistence.sessionId,
          payload: {
            sourceResponseId: payload.responseId,
            responseId: persistence.responseId,
            imageCount: resolvedImages.length,
            visionSource: imageAnalysis?.source ?? null,
          },
        })

        return Response.json({
          sessionId: persistence.sessionId,
          responseId: persistence.responseId,
          status: 'completed',
          blocks: result.blocks,
          summary: {
            hasVerification: true,
            hasSummary: true,
          },
          validationReport: result.validationReport,
        })
      },
    },
  },
})
