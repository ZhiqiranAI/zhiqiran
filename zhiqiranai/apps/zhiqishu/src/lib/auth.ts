export type AppUserRole = 'student' | 'parent' | 'teacher' | 'admin'
export type AskMode = 'text_plus' | 'animation'

export type AppPermission = 'workspace' | 'resources' | 'admin'

export interface AppAuthSession {
  sessionId?: string | null
  authenticated: boolean
  userId: string | null
  username: string | null
  email?: string | null
  role: AppUserRole | null
  displayName: string
  expiresAt: string | null
  authProvider: 'platform-adapter' | 'zhiqiran_auth' | 'dev-cookie'
  isAdmin: boolean
}

export interface AppViewerProfile {
  id: string
  displayName: string
  username: string | null
  email?: string | null
  role: AppUserRole
  permissions: AppPermission[]
}

export const roleLabels: Record<AppUserRole, string> = {
  student: '学生',
  parent: '家长',
  teacher: '教师',
  admin: '管理员',
}

export const rolePermissions: Record<AppUserRole, AppPermission[]> = {
  student: ['workspace'],
  parent: ['workspace'],
  teacher: ['workspace', 'resources'],
  admin: ['workspace', 'resources', 'admin'],
}

export function normalizeRole(value: unknown): AppUserRole {
  return value === 'parent' || value === 'teacher' || value === 'admin'
    ? value
    : 'student'
}

export function getRoleLabel(role: AppUserRole | null | undefined) {
  return role ? roleLabels[role] : '访客'
}

export function getPermissions(role: AppUserRole | null | undefined) {
  return role ? rolePermissions[role] : []
}

export function hasPermission(
  role: AppUserRole | null | undefined,
  permission: AppPermission,
) {
  return getPermissions(role).includes(permission)
}

export function getDefaultWorkspacePath() {
  return '/app/sessions'
}

export function sanitizeRedirectPath(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//')
  ) {
    return getDefaultWorkspacePath()
  }

  if (
    value === '/login' ||
    value.startsWith('/login?') ||
    value.startsWith('/login#')
  ) {
    return getDefaultWorkspacePath()
  }

  return value
}

export function buildDisplayName(
  value: string | null | undefined,
  username: string | null | undefined,
) {
  const trimmed = value?.trim()
  if (trimmed) {
    return trimmed
  }

  if (username?.trim()) {
    return username
  }

  return '知其数用户'
}
