import { create } from 'zustand'

import { requestAuthSession } from '@zhiqiran/auth/client-entry'
import { isAuthenticatedSession } from '@zhiqiran/auth/session'

import type { AppAuthSession, AppUserRole } from '#/lib/auth'
import { buildDisplayName, getPermissions } from '#/lib/auth'

interface LoginInput {
  redirectTo?: string
}

interface LogoutInput {
  redirectTo?: string
}

interface ViewerProfile {
  id: string
  displayName: string
  username: string | null
  email?: string | null
  role: AppUserRole
  permissions: string[]
}

type AuthStatus = 'idle' | 'loading' | 'ready' | 'error'
type AuthChangeReason = 'login' | 'logout' | 'expired' | null

interface AuthStoreState {
  status: AuthStatus
  session: AppAuthSession | null
  profile: ViewerProfile | null
  error: string | null
  changeReason: AuthChangeReason
  initialized: boolean
  refresh: () => Promise<void>
  login: (input: LoginInput) => Promise<boolean>
  logout: (input?: LogoutInput) => Promise<void>
  clearChangeReason: () => void
}

async function fetchViewerProfile() {
  const response = await fetch('/api/users/me', {
    credentials: 'include',
    cache: 'no-store',
  })

  if (!response.ok) {
    return null
  }

  return (await response.json()) as ViewerProfile
}

function normalizeSession(
  input: Awaited<ReturnType<typeof requestAuthSession>> &
    Record<string, unknown>,
): AppAuthSession {
  const role =
    input.role === 'teacher' || input.role === 'admin'
      ? input.role
      : input.role === 'parent'
        ? input.role
        : input.authenticated
          ? 'student'
          : null
  const authProvider =
    input.authProvider === 'platform-adapter' ||
    input.authProvider === 'zhiqiran_auth' ||
    input.authProvider === 'dev-cookie'
      ? input.authProvider
      : 'zhiqiran_auth'

  return {
    sessionId: typeof input.sessionId === 'string' ? input.sessionId : null,
    authenticated: input.authenticated,
    userId: input.userId,
    username:
      typeof input.username === 'string'
        ? input.username
        : typeof input.email === 'string'
          ? input.email
          : null,
    email: input.email,
    role,
    displayName: buildDisplayName(
      typeof input.displayName === 'string' ? input.displayName : null,
      typeof input.username === 'string' ? input.username : input.email,
    ),
    expiresAt: typeof input.expiresAt === 'string' ? input.expiresAt : null,
    authProvider,
    isAdmin: Boolean(input.isAdmin || role === 'admin'),
  }
}

export const useAuthStore = create<AuthStoreState>((set, get) => ({
  status: 'idle',
  session: null,
  profile: null,
  error: null,
  changeReason: null,
  initialized: false,
  async refresh() {
    const previousSession = get().session
    set({ status: 'loading', error: null })

    try {
      const sessionResponse = (await requestAuthSession()) as Awaited<
        ReturnType<typeof requestAuthSession>
      > &
        Record<string, unknown>
      const session = normalizeSession(sessionResponse)

      if (!isAuthenticatedSession(sessionResponse)) {
        set({
          status: 'ready',
          session: null,
          profile: null,
          initialized: true,
          changeReason:
            previousSession?.authenticated && get().changeReason !== 'logout'
              ? 'expired'
              : null,
        })
        return
      }

      const profile = (await fetchViewerProfile()) ?? {
        id: session.userId!,
        displayName: session.displayName,
        username: session.username,
        email: session.email,
        role: session.role ?? 'student',
        permissions: getPermissions(session.role ?? 'student'),
      }

      set({
        status: 'ready',
        session,
        profile,
        initialized: true,
        changeReason: get().changeReason === 'login' ? 'login' : null,
      })
    } catch (error) {
      set({
        status: 'error',
        error: error instanceof Error ? error.message : '读取登录状态失败。',
        initialized: true,
      })
    }
  },
  async login(input) {
    set({ status: 'loading', error: null })

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(input),
    })

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string
      } | null
      set({
        status: 'error',
        error: payload?.error ?? '登录失败，请检查输入后重试。',
      })
      return false
    }

    const payload = (await response.json().catch(() => null)) as {
      redirectUrl?: string
    } | null
    const redirectUrl = payload?.redirectUrl
    if (!redirectUrl) {
      set({
        status: 'error',
        error: '未获取到统一认证登录跳转地址。',
      })
      return false
    }

    set({ changeReason: 'login', status: 'ready', error: null })
    if (typeof window !== 'undefined') {
      window.location.assign(redirectUrl)
    }
    return true
  },
  async logout(input) {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'content-type': 'application/json',
      },
      body: JSON.stringify(input ?? {}),
    }).catch(() => undefined)

    const payload = response
      ? ((await response.json().catch(() => null)) as {
          redirectUrl?: string
        } | null)
      : null

    set({
      status: 'ready',
      session: null,
      profile: null,
      error: null,
      initialized: true,
      changeReason: 'logout',
    })

    if (typeof window !== 'undefined' && payload?.redirectUrl) {
      window.location.assign(payload.redirectUrl)
    }
  },
  clearChangeReason() {
    set({ changeReason: null })
  },
}))
