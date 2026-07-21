import { createFileRoute } from '@tanstack/react-router'
import { repairGeoGebraScript } from '@zhiqiran/mvp-geogebra-skill'
import type { RepairGeoGebraRequest } from '@zhiqiran/mvp-protocol'

export const Route = createFileRoute('/api/shu/geogebra/repair')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as RepairGeoGebraRequest
        try {
          const repaired = await repairGeoGebraScript(payload)
          return Response.json(repaired)
        } catch (error) {
          return Response.json(
            { message: error instanceof Error ? error.message : 'repair failed' },
            { status: 500 },
          )
        }
      },
    },
  },
})
