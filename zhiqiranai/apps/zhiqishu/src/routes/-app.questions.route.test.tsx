import { render, screen } from '@testing-library/react'
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppShell } from '#/components/app-shell'
import { AuthGuard } from '#/components/auth-guard'
import { QuestionInteroperabilityPanel } from '#/components/question-interoperability-panel'

vi.mock('#/lib/auth-queries', () => ({
  fetchRouteAuthSession: vi.fn(async () => ({
    authenticated: true,
    userId: 'teacher-1',
    username: 'teacher-demo',
    email: 'teacher@example.com',
    role: 'teacher',
    displayName: '测试教师',
    expiresAt: null,
    authProvider: 'platform-adapter',
    isAdmin: false,
  })),
}))

vi.mock('#/stores/auth-store', () => ({
  useAuthStore: vi.fn(() => ({
    status: 'ready',
    initialized: true,
    refresh: vi.fn(async () => undefined),
    session: {
      authenticated: true,
      userId: 'teacher-1',
      username: 'teacher-demo',
      email: 'teacher@example.com',
      role: 'teacher',
      displayName: '测试教师',
      expiresAt: null,
      authProvider: 'platform-adapter',
      isAdmin: false,
    },
    profile: {
      id: 'teacher-1',
      displayName: '测试教师',
      username: 'teacher-demo',
      email: 'teacher@example.com',
      role: 'teacher',
      permissions: ['workspace', 'resources'],
    },
    logout: vi.fn(async () => undefined),
  })),
}))

vi.mock('#/stores/session-store', () => ({
  useSessionStore: vi.fn(() => ({
    sessions: [],
    createSession: vi.fn(() => ({ id: 'session-1' })),
    deleteSession: vi.fn(),
  })),
}))

vi.mock('@zhiqiran/platform/runtime-config', () => ({
  getPlatformAuthPublicConfig: vi.fn(() => null),
}))

describe('/app/questions route', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn())
    window.history.replaceState({}, '', '/app/questions')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    window.history.replaceState({}, '', '/')
  })

  it('renders the questions integration page when entering /app/questions directly', async () => {
    const rootRoute = createRootRoute({
      component: () => <Outlet />,
    })

    const appRoute = createRoute({
      getParentRoute: () => rootRoute,
      path: '/app',
      component: () => (
        <AuthGuard>
          <AppShell>
            <Outlet />
          </AppShell>
        </AuthGuard>
      ),
    })

    const questionsRoute = createRoute({
      getParentRoute: () => appRoute,
      path: 'questions',
      component: QuestionInteroperabilityPanel,
    })

    const routeTree = rootRoute.addChildren([
      appRoute.addChildren([questionsRoute]),
    ])
    const router = createRouter({
      routeTree,
      history: createMemoryHistory({
        initialEntries: ['/app/questions'],
      }),
    })

    render(<RouterProvider router={router} />)

    expect(await screen.findByText('Question Playground 联调页')).toBeTruthy()
    expect(await screen.findByText('Zhiqishu Question Playground')).toBeTruthy()
    expect(
      await screen.findByText(/formula_input_question 联调链路/),
    ).toBeTruthy()
    expect(await screen.findByText('题型联调')).toBeTruthy()
  })
})
