export type ThemeMode = 'light' | 'dark' | 'auto'

import { readBrowserStorage } from '../features/shared/browser-storage'

export function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') {
    return 'auto'
  }

  const stored = readBrowserStorage('theme')
  if (stored === 'light' || stored === 'dark' || stored === 'auto') {
    return stored
  }

  return 'auto'
}

export function applyThemeMode(mode: ThemeMode) {
  if (typeof window === 'undefined') {
    return
  }

  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
  const resolved = mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode

  document.documentElement.classList.remove('light', 'dark')
  document.documentElement.classList.add(resolved)

  if (mode === 'auto') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', mode)
  }

  document.documentElement.style.colorScheme = resolved
}
