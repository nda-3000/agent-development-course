import { useEffect, useState } from 'react'
import {
  applyTheme,
  getSavedTheme,
  getSystemTheme,
  saveTheme,
  THEME_STORAGE_KEY,
  watchSystemTheme,
  type Theme,
} from '../theme'

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="h-5 w-5">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  )
}

export function ThemeToggle() {
  // The saved choice, or null while the theme follows the system.
  const [savedTheme, setSavedTheme] = useState<Theme | null>(getSavedTheme)
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme)
  const theme = savedTheme ?? systemTheme

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // Track the system theme. It shows while nothing is saved, and stays
  // current in case another tab clears the saved choice.
  useEffect(() => watchSystemTheme(setSystemTheme), [])

  // Keep other open tabs in step: a choice there is saved to localStorage.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) setSavedTheme(getSavedTheme())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const toggle = () => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    saveTheme(next)
    setSavedTheme(next)
  }

  const isDark = theme === 'dark'
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
      title={isDark ? 'Увімкнути світлу тему' : 'Увімкнути темну тему'}
      className="rounded-md border border-stone-300 bg-white p-2 text-stone-700 shadow-sm hover:bg-stone-100 focus:outline-none focus:ring-2 focus:ring-stone-300 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800 dark:focus:ring-stone-600"
    >
      {isDark ? <SunIcon /> : <MoonIcon />}
    </button>
  )
}
