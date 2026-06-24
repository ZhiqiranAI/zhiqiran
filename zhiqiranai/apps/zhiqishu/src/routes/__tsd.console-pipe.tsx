import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/__tsd/console-pipe')({
  server: {
    handlers: {
      GET: async () => new Response(null, { status: 204 }),
      POST: async () => new Response(null, { status: 204 }),
    },
  },
})
