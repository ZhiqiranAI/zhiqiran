import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import {
  persistUploadedQuestionImage,
  readQuestionImageBuffer,
} from '#/server/zhiqishu-upload'
import { recordZhiqishuAudit } from '#/server/zhiqishu-db'

export const Route = createFileRoute('/api/uploads/image')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        await requireRequestIdentity(request)
        const url = new URL(request.url)
        const storageKey = url.searchParams.get('asset')
        const mimeType =
          url.searchParams.get('mimeType') || 'application/octet-stream'

        if (!storageKey) {
          return new Response('Missing asset', { status: 400 })
        }

        try {
          const buffer = await readQuestionImageBuffer(storageKey)
          return new Response(buffer, {
            headers: {
              'content-type': mimeType,
              'cache-control': 'private, max-age=300',
            },
          })
        } catch {
          return new Response('Not Found', { status: 404 })
        }
      },
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const formData = await request.formData()
        const image = formData.get('image')

        if (!(image instanceof File)) {
          return Response.json(
            { message: '缺少可用图片文件。' },
            { status: 400 },
          )
        }

        try {
          const uploaded = await persistUploadedQuestionImage({
            file: image,
            userId: identity.userId,
          })

          await recordZhiqishuAudit({
            bizModule: 'zhiqishu.upload',
            actorUserId: identity.userId,
            action: 'upload_question_image',
            targetType: 'file_asset',
            targetId: uploaded.asset.fileAssetId,
            payload: {
              filename: uploaded.asset.originalFilename,
              fileSize: uploaded.asset.fileSize,
              mimeType: uploaded.asset.mimeType,
            },
          })

          return Response.json(uploaded.asset)
        } catch (error) {
          return Response.json(
            {
              message:
                error instanceof Error
                  ? error.message
                  : '图片上传失败，请稍后重试。',
            },
            { status: 400 },
          )
        }
      },
    },
  },
})
