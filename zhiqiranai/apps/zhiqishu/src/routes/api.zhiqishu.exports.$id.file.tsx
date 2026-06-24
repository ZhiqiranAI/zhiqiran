import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { getExportArtifact } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/exports/$id/file')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const artifact = await getExportArtifact({
          exportId: params.id,
          identity,
        })

        if (!artifact) {
          return new Response('Not Found', { status: 404 })
        }

        const contentType =
          artifact.format === 'markdown'
            ? 'text/markdown; charset=utf-8'
            : 'application/json; charset=utf-8'

        return new Response(artifact.content, {
          headers: {
            'content-type': contentType,
            'content-disposition': `inline; filename="${artifact.downloadFileName}"`,
          },
        })
      },
    },
  },
})
