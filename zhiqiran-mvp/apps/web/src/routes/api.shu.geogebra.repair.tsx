import { createFileRoute } from '@tanstack/react-router'
import { repairGeoGebraScript } from '@zhiqiran/mvp-geogebra-skill'
import type { RepairGeoGebraRequest } from '@zhiqiran/mvp-protocol'

const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const DEBUG_SESSION_ID = 'geogebra-stuck-validating'

async function reportDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  await fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: 'post-fix',
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {})
}

export const Route = createFileRoute('/api/shu/geogebra/repair')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as RepairGeoGebraRequest
        // #region debug-point H2:route-enter
        await reportDebugEvent({
          hypothesisId: 'H2',
          location: 'api.shu.geogebra.repair.tsx:30',
          msg: '[DEBUG] geogebra repair route entered',
          data: {
            title: payload.title,
            failedCommand: payload.failure.failedCommand,
            attempt: payload.failure.attempt,
            runtimeErrorCount: payload.runtimeErrors?.length ?? 0,
          },
        })
        // #endregion
        try {
          const repaired = await repairGeoGebraScript(payload)
          // #region debug-point H2:route-success
          await reportDebugEvent({
            hypothesisId: 'H2',
            location: 'api.shu.geogebra.repair.tsx:42',
            msg: '[DEBUG] geogebra repair route resolved',
            data: {
              scriptPreview: repaired.script.slice(0, 320),
              hasCaption: Boolean(repaired.caption),
              commandCount: repaired.script.split(/\r?\n/).filter(Boolean).length,
            },
          })
          // #endregion
          return Response.json(repaired)
        } catch (error) {
          // #region debug-point H2:route-error
          await reportDebugEvent({
            hypothesisId: 'H2',
            location: 'api.shu.geogebra.repair.tsx:55',
            msg: '[DEBUG] geogebra repair route threw error',
            data: {
              message: error instanceof Error ? error.message : 'unknown',
            },
          })
          // #endregion
          return Response.json(
            { message: error instanceof Error ? error.message : 'repair failed' },
            { status: 500 },
          )
        }
      },
    },
  },
})
