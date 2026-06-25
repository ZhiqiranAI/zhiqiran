import { createFileRoute } from '@tanstack/react-router'

import type { SessionQuestionImage } from '#/lib/sessions'
import { requireRequestIdentity } from '#/server/auth'
import {
  attachQuestionImagesToSession,
  detachQuestionImageFromSession,
  getUserSessionDetail,
  recordZhiqishuAudit,
} from '#/server/zhiqishu-db'
import { persistUploadedQuestionImage } from '#/server/zhiqishu-upload'

export const Route = createFileRoute('/api/zhiqishu/sessions/$id/images')({
  server: {
    handlers: {
      DELETE: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const fileAssetId = new URL(request.url).searchParams.get('fileAssetId')

        if (!fileAssetId) {
          return Response.json(
            { message: '缺少 fileAssetId。' },
            { status: 400 },
          )
        }

        const sessionDetail = await getUserSessionDetail(
          params.id,
          identity.userId,
        )
        if (!sessionDetail && process.env.DATABASE_URL) {
          return Response.json({ message: '未找到对应会话。' }, { status: 404 })
        }

        if (!fileAssetId.startsWith('local:')) {
          await detachQuestionImageFromSession({
            sessionId: params.id,
            userId: identity.userId,
            fileAssetId,
          })
        }

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.session',
          actorUserId: identity.userId,
          action: 'remove_question_image',
          targetType: 'session_question_image',
          targetId: fileAssetId,
          payload: {
            sessionId: params.id,
          },
        })

        return Response.json({
          removedFileAssetId: fileAssetId,
        })
      },
      POST: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const sessionDetail = await getUserSessionDetail(
          params.id,
          identity.userId,
        )
        if (!sessionDetail && process.env.DATABASE_URL) {
          return Response.json({ message: '未找到对应会话。' }, { status: 404 })
        }

        const contentType = request.headers.get('content-type') ?? ''
        if (contentType.includes('application/json')) {
          const payload = asObject(await request.json().catch(() => null))
          const currentFileAssetId = readTrimmedString(
            payload?.currentFileAssetId,
          )
          const restoreImage = readSessionQuestionImage(payload?.restoreImage)

          if (payload?.action !== 'undo_replace') {
            return Response.json(
              { message: '不支持的题图操作。' },
              { status: 400 },
            )
          }

          if (!currentFileAssetId || !restoreImage) {
            return Response.json(
              { message: '撤销替换缺少必要参数。' },
              { status: 400 },
            )
          }

          try {
            if (!currentFileAssetId.startsWith('local:')) {
              await detachQuestionImageFromSession({
                sessionId: params.id,
                userId: identity.userId,
                fileAssetId: currentFileAssetId,
              })
            }

            if (!restoreImage.fileAssetId.startsWith('local:')) {
              await attachQuestionImagesToSession({
                sessionId: params.id,
                userId: identity.userId,
                fileAssetIds: [restoreImage.fileAssetId],
              })
            }

            await recordZhiqishuAudit({
              bizModule: 'zhiqishu.session',
              actorUserId: identity.userId,
              action: 'undo_replace_question_image',
              targetType: 'session_question_image',
              targetId: restoreImage.fileAssetId,
              payload: {
                sessionId: params.id,
                currentFileAssetId,
              },
            })

            return Response.json({
              image: restoreImage,
            })
          } catch (error) {
            return Response.json(
              {
                message:
                  error instanceof Error
                    ? error.message
                    : '撤销题图替换失败，请稍后重试。',
              },
              { status: 400 },
            )
          }
        }

        const formData = await request.formData()
        const image = formData.get('image')
        const replaceFileAssetId = formData.get('replaceFileAssetId')

        if (!(image instanceof File)) {
          return Response.json(
            { message: '缺少可替换的图片文件。' },
            { status: 400 },
          )
        }

        try {
          const uploaded = await persistUploadedQuestionImage({
            file: image,
            userId: identity.userId,
          })

          if (
            typeof replaceFileAssetId === 'string' &&
            replaceFileAssetId.trim()
          ) {
            const targetFileAssetId = replaceFileAssetId.trim()
            if (!targetFileAssetId.startsWith('local:')) {
              await detachQuestionImageFromSession({
                sessionId: params.id,
                userId: identity.userId,
                fileAssetId: targetFileAssetId,
              })
            }
          }

          if (!uploaded.asset.fileAssetId.startsWith('local:')) {
            await attachQuestionImagesToSession({
              sessionId: params.id,
              userId: identity.userId,
              fileAssetIds: [uploaded.asset.fileAssetId],
            })
          }

          await recordZhiqishuAudit({
            bizModule: 'zhiqishu.session',
            actorUserId: identity.userId,
            action:
              typeof replaceFileAssetId === 'string' &&
              replaceFileAssetId.trim()
                ? 'replace_question_image'
                : 'add_question_image',
            targetType: 'session_question_image',
            targetId: uploaded.asset.fileAssetId,
            payload: {
              sessionId: params.id,
              replaceFileAssetId:
                typeof replaceFileAssetId === 'string'
                  ? replaceFileAssetId.trim() || null
                  : null,
            },
          })

          return Response.json({
            image: uploaded.asset,
          })
        } catch (error) {
          return Response.json(
            {
              message:
                error instanceof Error
                  ? error.message
                  : '题图替换失败，请稍后重试。',
            },
            { status: 400 },
          )
        }
      },
    },
  },
})

function asObject(value: unknown) {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : null
}

function readTrimmedString(value: unknown) {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : null
}

function readSessionQuestionImage(value: unknown): SessionQuestionImage | null {
  const payload = asObject(value)
  const fileAssetId = readTrimmedString(payload?.fileAssetId)
  const url = readTrimmedString(payload?.url)
  const originalFilename = readTrimmedString(payload?.originalFilename)
  const mimeType =
    payload?.mimeType === null
      ? null
      : typeof payload?.mimeType === 'string'
        ? payload.mimeType
        : null
  const fileSize =
    typeof payload?.fileSize === 'number' && Number.isFinite(payload.fileSize)
      ? payload.fileSize
      : null

  if (!fileAssetId || !url || !originalFilename || fileSize === null) {
    return null
  }

  return {
    fileAssetId,
    url,
    originalFilename,
    mimeType,
    fileSize,
  }
}
