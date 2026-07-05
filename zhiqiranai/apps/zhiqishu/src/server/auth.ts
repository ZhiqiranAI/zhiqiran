import {
  assertResourceOwner,
  requireAuthenticatedUser,
} from '@zhiqiran/auth/guards'
import type { AuthSessionResponse } from '@zhiqiran/types/auth'

import type { AppAuthSession, AppPermission, AppUserRole } from '#/lib/auth'
import {
  buildDisplayName,
  getPermissions,
  hasPermission,
  normalizeRole,
  sanitizeRedirectPath,
} from '#/lib/auth'

const LEGACY_SESSION_COOKIE = 'zhiqishu_session'

interface UpstreamAuthSessionPayload {
  sessionId?: string | null
  authenticated: boolean
  userId: string | null
  email: string | null
  expiresAt?: string | null
  role?: string | null
  displayName?: string | null
  authProvider?: string | null
  isAdmin?: boolean
  app_metadata?: Record<string, unknown> | null
  user_metadata?: Record<string, unknown> | null
}

interface PlatformAuthRuntimeConfig {
  sessionEndpoint: string | null
  loginUrl: string | null
  logoutUrl: string | null
}

interface UpstreamSessionFetchResult {
  payload: UpstreamAuthSessionPayload | null
  source: string | null
  warning: string | null
}

const reportedAuthWarnings = new Set<string>()

export interface AppRequestIdentity {
  userId: string | null
  email: string | null
  role: AppUserRole | null
  isAuthenticated: boolean
  isAdmin: boolean
}

function trimEnvValue(value: string | undefined) {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function getPlatformAuthRuntimeConfig(): PlatformAuthRuntimeConfig {
  const authBaseUrl = trimEnvValue(process.env.AUTH_BASE_URL)
  const authApiBaseUrl =
    trimEnvValue(process.env.AUTH_API_BASE_URL) ?? authBaseUrl

  return {
    sessionEndpoint: authApiBaseUrl
      ? `${authApiBaseUrl.replace(/\/+$/, '')}/api/auth/session`
      : null,
    loginUrl: authBaseUrl ? `${authBaseUrl.replace(/\/+$/, '')}/login` : null,
    logoutUrl: authBaseUrl ? `${authBaseUrl.replace(/\/+$/, '')}/logout` : null,
  }
}

function resolveRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url)
  const forwardedHost =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    request.headers.get('x-real-host')
  const forwardedProto = request.headers.get('x-forwarded-proto')

  if (forwardedHost) {
    return `${forwardedProto ?? requestUrl.protocol.replace(':', '')}://${forwardedHost}`
  }

  return requestUrl.origin
}

function resolveRequestUrl(input: string, request: Request) {
  return /^https?:\/\//.test(input)
    ? new URL(input)
    : new URL(input, resolveRequestOrigin(request))
}

function normalizeMetadata(value: unknown) {
  if (!isObjectRecord(value)) {
    return null
  }

  return value
}

function normalizeOptionalString(value: unknown) {
  return typeof value === 'string' ? value : null
}

function normalizeOptionalBoolean(value: unknown) {
  return typeof value === 'boolean' ? value : null
}

function normalizeAuthProvider(value: unknown): AppAuthSession['authProvider'] {
  if (value === 'dev-cookie' || value === 'platform-adapter') {
    return value
  }

  return 'zhiqiran_auth'
}

function parseUpstreamAuthSessionPayload(input: unknown) {
  const source =
    isObjectRecord(input) && isObjectRecord(input.data) ? input.data : input

  if (!isObjectRecord(source) || typeof source.authenticated !== 'boolean') {
    return {
      payload: null,
      warning: '上游 /api/auth/session 返回结构缺少 authenticated 字段。',
    }
  }

  const authenticated = source.authenticated
  const userId = normalizeOptionalString(source.userId)
  if (authenticated && !userId) {
    return {
      payload: null,
      warning: '上游 /api/auth/session 在 authenticated=true 时缺少 userId。',
    }
  }

  return {
    payload: {
      sessionId: normalizeOptionalString(source.sessionId),
      authenticated,
      userId,
      email: normalizeOptionalString(source.email),
      expiresAt: normalizeOptionalString(source.expiresAt),
      role: normalizeOptionalString(source.role),
      displayName: normalizeOptionalString(source.displayName),
      authProvider: normalizeOptionalString(source.authProvider),
      isAdmin: normalizeOptionalBoolean(source.isAdmin) ?? undefined,
      app_metadata: normalizeMetadata(source.app_metadata),
      user_metadata: normalizeMetadata(source.user_metadata),
    } satisfies UpstreamAuthSessionPayload,
    warning: null,
  }
}

function logAuthWarning(message: string) {
  if (
    process.env.NODE_ENV !== 'production' &&
    !reportedAuthWarnings.has(message)
  ) {
    reportedAuthWarnings.add(message)
    console.warn(`[zhiqishu-auth] ${message}`)
  }
}

function resolveSessionRole(
  payload: UpstreamAuthSessionPayload,
): AppUserRole | null {
  const appMetadata = normalizeMetadata(payload.app_metadata)
  const userMetadata = normalizeMetadata(payload.user_metadata)
  const roleCandidates = [
    payload.role,
    typeof appMetadata?.role === 'string' ? appMetadata.role : null,
    typeof userMetadata?.role === 'string' ? userMetadata.role : null,
  ]

  for (const candidate of roleCandidates) {
    if (typeof candidate === 'string' && candidate.length > 0) {
      return normalizeRole(candidate)
    }
  }

  return payload.authenticated ? 'student' : null
}

function resolveSessionDisplayName(payload: UpstreamAuthSessionPayload) {
  const userMetadata = normalizeMetadata(payload.user_metadata)
  const displayNameCandidates = [
    payload.displayName,
    typeof userMetadata?.displayName === 'string'
      ? userMetadata.displayName
      : null,
    typeof userMetadata?.name === 'string' ? userMetadata.name : null,
  ]

  for (const candidate of displayNameCandidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return buildDisplayName(candidate, payload.email)
    }
  }

  return buildDisplayName(null, payload.email)
}

function hasDatabaseConfig() {
  return Boolean(process.env.DATABASE_URL)
}

async function loadUserProfileRepository() {
  return import('@zhiqiran/db/repositories/user-profiles-repository')
}

function buildFallbackSession(): AppAuthSession {
  return {
    sessionId: null,
    authenticated: false,
    userId: null,
    email: null,
    role: null,
    displayName: '访客',
    expiresAt: null,
    authProvider: 'zhiqiran_auth',
    isAdmin: false,
  }
}

async function fetchUpstreamAuthSession(request: Request) {
  const { sessionEndpoint } = getPlatformAuthRuntimeConfig()
  if (!sessionEndpoint) {
    return {
      payload: null,
      source: null,
      warning: '未配置统一认证上游会话接口。',
    } satisfies UpstreamSessionFetchResult
  }

  try {
    const upstreamUrl = resolveRequestUrl(sessionEndpoint, request)
    const currentUrl = new URL(request.url)
    if (upstreamUrl.toString() === currentUrl.toString()) {
      return {
        payload: null,
        source: upstreamUrl.toString(),
        warning:
          '统一认证上游会话接口指向了当前应用自身的 /api/auth/session，请改为统一认证中心的上游会话接口。',
      } satisfies UpstreamSessionFetchResult
    }

    const headers = new Headers()
    const forwardedCookie = request.headers.get('cookie')
    if (forwardedCookie) {
      headers.set('cookie', forwardedCookie)
    }

    const authorization = request.headers.get('authorization')
    if (authorization) {
      headers.set('authorization', authorization)
    }

    const response = await fetch(upstreamUrl, {
      cache: 'no-store',
      headers,
    })
    if (!response.ok) {
      return {
        payload: null,
        source: upstreamUrl.toString(),
        warning: `上游 /api/auth/session 请求失败，状态码 ${response.status}。`,
      } satisfies UpstreamSessionFetchResult
    }

    const parsed = parseUpstreamAuthSessionPayload(await response.json())
    return {
      payload: parsed.payload,
      source: upstreamUrl.toString(),
      warning: parsed.warning,
    } satisfies UpstreamSessionFetchResult
  } catch {
    return {
      payload: null,
      source: null,
      warning:
        '读取统一认证上游 /api/auth/session 失败，请检查统一认证平台连通性。',
    } satisfies UpstreamSessionFetchResult
  }
}

export async function readAppSession(
  request: Request,
): Promise<AppAuthSession> {
  const result = await fetchUpstreamAuthSession(request)
  if (result.warning) {
    logAuthWarning(result.warning)
  }

  const payload = result.payload
  if (!payload?.authenticated || !payload.userId) {
    return buildFallbackSession()
  }

  const role = resolveSessionRole(payload)
  return {
    sessionId: payload.sessionId ?? null,
    authenticated: true,
    userId: payload.userId,
    email: payload.email,
    role,
    displayName: resolveSessionDisplayName(payload),
    expiresAt: typeof payload.expiresAt === 'string' ? payload.expiresAt : null,
    authProvider: normalizeAuthProvider(payload.authProvider),
    isAdmin: Boolean(payload.isAdmin || role === 'admin'),
  }
}

export function buildSessionResponse(session: AppAuthSession) {
  return {
    sessionId: session.sessionId ?? null,
    authenticated: session.authenticated,
    userId: session.userId,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  }
}

export function buildSharedSessionResponse(
  session: AppAuthSession,
): AuthSessionResponse {
  return {
    sessionId: session.sessionId ?? null,
    authenticated: session.authenticated,
    userId: session.userId,
    email: session.email,
    role: session.role,
    displayName: session.displayName,
    expiresAt: session.expiresAt,
    authProvider: session.authProvider,
    isAdmin: session.isAdmin,
  }
}

function buildAuthRedirectUrl(
  baseUrl: string,
  request: Request,
  redirectPath: string | null | undefined,
  reason: 'login' | 'logout',
) {
  const resolvedUrl = resolveRequestUrl(baseUrl, request)
  const redirectTarget = sanitizeRedirectPath(redirectPath)
  const origin = resolveRequestOrigin(request)
  const returnToUrl = new URL(redirectTarget, origin)
  const callbackUrl = new URL('/login', origin)
  callbackUrl.searchParams.set(
    'reason',
    reason === 'login' ? 'callback' : 'logout',
  )
  callbackUrl.searchParams.set('redirect', redirectTarget)

  resolvedUrl.searchParams.set('redirect', callbackUrl.toString())
  resolvedUrl.searchParams.set('redirect_uri', callbackUrl.toString())
  resolvedUrl.searchParams.set('callbackUrl', callbackUrl.toString())
  resolvedUrl.searchParams.set('returnTo', returnToUrl.toString())
  resolvedUrl.searchParams.set('app', 'zhiqishu')
  resolvedUrl.searchParams.set('source', 'zhiqishu-web')
  return resolvedUrl.toString()
}

export function buildLoginRedirectUrl(
  request: Request,
  redirectPath: string | null | undefined,
) {
  const { loginUrl } = getPlatformAuthRuntimeConfig()
  if (!loginUrl) {
    throw new Error('尚未配置统一认证登录入口，当前无法跳转到认证中心。')
  }

  return buildAuthRedirectUrl(loginUrl, request, redirectPath, 'login')
}

export function buildLogoutRedirectUrl(
  request: Request,
  redirectPath?: string | null,
) {
  const { logoutUrl } = getPlatformAuthRuntimeConfig()
  const fallbackPath =
    redirectPath ?? '/login?redirect=/app/sessions&reason=logout'

  if (!logoutUrl) {
    const safeFallbackPath =
      typeof fallbackPath === 'string' &&
      fallbackPath.startsWith('/') &&
      !fallbackPath.startsWith('//')
        ? fallbackPath
        : '/login?redirect=/app/sessions&reason=logout'
    return new URL(safeFallbackPath, resolveRequestOrigin(request)).toString()
  }

  return buildAuthRedirectUrl(logoutUrl, request, fallbackPath, 'logout')
}

export function createClearSessionCookieHeader() {
  return `${LEGACY_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT`
}

export async function getRequestIdentity(
  request: Request,
): Promise<AppRequestIdentity> {
  const session = await readAppSession(request)
  return {
    userId: session.userId,
    email: session.email,
    role: session.role,
    isAuthenticated: session.authenticated,
    isAdmin: session.isAdmin,
  }
}

export async function requireRequestIdentity(request: Request) {
  const identity = await getRequestIdentity(request)
  requireAuthenticatedUser(identity)
  return identity
}

export async function requireRequestPermission(
  request: Request,
  permission: AppPermission,
) {
  const identity = await requireRequestIdentity(request)
  if (!hasPermission(identity.role, permission)) {
    throw new Error(`当前账号缺少 ${permission} 权限。`)
  }

  return identity
}

export async function assertRequestOwner(
  request: Request,
  ownerUserId: string | null | undefined,
) {
  const identity = await getRequestIdentity(request)
  assertResourceOwner(identity, ownerUserId)
  return identity
}

export async function ensureUserProfile(session: AppAuthSession) {
  if (!session.authenticated || !session.userId || !hasDatabaseConfig()) {
    return null
  }

  try {
    const { upsertUserProfile } = await loadUserProfileRepository()
    return await upsertUserProfile({
      userId: session.userId,
      email: session.email,
      displayName: session.displayName,
    })
  } catch {
    return null
  }
}

export async function getViewerProfile(request: Request) {
  const identity = await requireRequestIdentity(request)

  let displayName = buildDisplayName(null, identity.email)
  if (hasDatabaseConfig()) {
    try {
      const { getUserProfileById } = await loadUserProfileRepository()
      const profile = await getUserProfileById(identity.userId)
      if (profile?.displayName) {
        displayName = profile.displayName
      }
    } catch {
      // 数据库尚未接入时使用会话回退值
    }
  }

  return {
    id: identity.userId,
    displayName,
    email: identity.email,
    role: identity.role ?? 'student',
    permissions: getPermissions(identity.role ?? 'student'),
  }
}
