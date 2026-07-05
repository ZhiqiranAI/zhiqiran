import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'

import { readAppSession } from '#/server/auth'

export const fetchRouteAuthSession = createServerFn({ method: 'GET' }).handler(
  async () => {
    const request = getRequest()
    return readAppSession(request)
  },
)
