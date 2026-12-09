export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'theme'

// The same logic runs in an inline script in index.html before React loads,
// so the page does not flash in the wrong theme. Keep them in step:
// src/theme.test.tsx runs that script and compares the results.

const DARK_QUERY = '(prefers-color-scheme: dark)'

function parseTheme(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null
}

export function getSavedTheme(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return null
  }
}

function getSystemQuery(): MediaQueryList | null {
  return typeof window.matchMedia === 'function' ? window.matchMedia(DARK_QUERY) : null
}

export function getSystemTheme(): Theme {
  return getSystemQuery()?.matches ? 'dark' : 'light'
}

// Calls `onChange` when the system theme changes. Returns a function that
// stops listening.
export function watchSystemTheme(onChange: (theme: Theme) => void): () => void {
  const query = getSystemQuery()
  if (!query) return () => {}
  const listener = (event: MediaQueryListEvent) => onChange(event.matches ? 'dark' : 'light')
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}

// The saved choice wins. Without one, the theme follows the system.
export function getInitialTheme(): Theme {
  return getSavedTheme() ?? getSystemTheme()
}

export function applyTheme(theme: Theme): void {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
}

export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage can be unavailable (private mode, blocked cookies). The theme
    // still applies for this visit.
  }
}
