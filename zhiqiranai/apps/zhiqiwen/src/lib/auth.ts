export interface AppAuthSession {
  sessionId?: string | null
  authenticated: boolean
  userId: string | null
  username: string | null
  email?: string | null
  role?: 'student' | 'parent' | 'teacher' | 'admin' | null
  displayName?: string | null
  expiresAt?: string | null
  authProvider?: string | null
  isAdmin?: boolean
}

export function sanitizeRedirectPath(value: unknown) {
  if (
    typeof value !== 'string' ||
    !value.startsWith('/') ||
    value.startsWith('//')
  ) {
    return '/app'
  }

  if (value === '/login' || value.startsWith('/login?') || value.startsWith('/login#')) {
    return '/app'
  }

  return value
}
