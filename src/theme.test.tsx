import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeToggle } from './components/ThemeToggle'
import indexHtml from '../index.html?raw'
import { applyTheme, getInitialTheme, THEME_STORAGE_KEY } from './theme'

// A fake `matchMedia` for the dark-scheme query. `setDark` changes the system
// theme and notifies listeners, as a browser does.
function stubSystemTheme(prefersDark: boolean) {
  let dark = prefersDark
  const listeners = new Set<(event: { matches: boolean }) => void>()
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => {
      const isDarkQuery = query === '(prefers-color-scheme: dark)'
      return {
        get matches() {
          return isDarkQuery && dark
        },
        media: query,
        addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
          if (isDarkQuery) listeners.add(listener)
        },
        removeEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
          listeners.delete(listener)
        },
      }
    }),
  )
  return {
    setDark(value: boolean) {
      dark = value
      act(() => listeners.forEach((listener) => listener({ matches: value })))
    },
  }
}

// A change of localStorage in another tab.
function storageFromOtherTab(value: string | null) {
  if (value === null) window.localStorage.removeItem(THEME_STORAGE_KEY)
  else window.localStorage.setItem(THEME_STORAGE_KEY, value)
  act(() => {
    window.dispatchEvent(
      new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: value }),
    )
  })
}

const isDark = () => document.documentElement.classList.contains('dark')

describe('ThemeToggle', () => {
  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
  })

  it('starts light when nothing is saved and matchMedia is missing', () => {
    expect(window.matchMedia).toBeUndefined()
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
    expect(screen.getByRole('button', { name: 'Увімкнути темну тему' })).toBeInTheDocument()
  })

  it('follows a dark system preference when nothing is saved', () => {
    stubSystemTheme(true)
    render(<ThemeToggle />)
    expect(isDark()).toBe(true)
    expect(screen.getByRole('button', { name: 'Увімкнути світлу тему' })).toBeInTheDocument()
  })

  it('switches the theme on click and saves it', async () => {
    const user = userEvent.setup()
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    expect(isDark()).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')

    await user.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }))
    expect(isDark()).toBe(false)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')
  })

  it('keeps the saved theme after a reload, over the system preference', () => {
    stubSystemTheme(false)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    render(<ThemeToggle />)
    expect(isDark()).toBe(true)
  })

  it('keeps a saved light theme over a dark system preference', () => {
    stubSystemTheme(true)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light')
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)
  })

  it('ignores an invalid saved value', () => {
    stubSystemTheme(true)
    window.localStorage.setItem(THEME_STORAGE_KEY, 'purple')
    render(<ThemeToggle />)
    expect(isDark()).toBe(true)
  })

  it('follows system theme changes while nothing is saved', () => {
    const system = stubSystemTheme(false)
    render(<ThemeToggle />)
    expect(isDark()).toBe(false)

    system.setDark(true)
    expect(isDark()).toBe(true)
    expect(screen.getByRole('button', { name: 'Увімкнути світлу тему' })).toBeInTheDocument()

    system.setDark(false)
    expect(isDark()).toBe(false)
  })

  it('stops following the system after the user chooses a theme', async () => {
    const user = userEvent.setup()
    const system = stubSystemTheme(false)
    render(<ThemeToggle />)

    await user.click(screen.getByRole('button', { name: 'Увімкнути темну тему' }))
    system.setDark(false)
    system.setDark(true)
    system.setDark(false)
    expect(isDark()).toBe(true)
  })

  it('takes a theme chosen in another tab', async () => {
    const user = userEvent.setup()
    stubSystemTheme(false)
    render(<ThemeToggle />)

    storageFromOtherTab('dark')
    expect(isDark()).toBe(true)

    // The next click here switches from what the page shows: dark to light.
    await user.click(screen.getByRole('button', { name: 'Увімкнути світлу тему' }))
    expect(isDark()).toBe(false)
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    // Another tab cleared the choice: follow the system again.
    storageFromOtherTab(null)
    expect(isDark()).toBe(false)
  })
})

// The inline script in index.html applies the theme before React loads. It
// must pick the same theme as getInitialTheme, or the page flashes on load.
describe('index.html theme script', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)?.[1]

  afterEach(() => {
    window.localStorage.clear()
    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
  })

  const cases: { name: string; saved: string | null; systemDark: boolean | null }[] = [
    { name: 'nothing saved, no matchMedia', saved: null, systemDark: null },
    { name: 'nothing saved, system light', saved: null, systemDark: false },
    { name: 'nothing saved, system dark', saved: null, systemDark: true },
    { name: 'saved dark, system light', saved: 'dark', systemDark: false },
    { name: 'saved light, system dark', saved: 'light', systemDark: true },
    { name: 'invalid saved value, system dark', saved: 'purple', systemDark: true },
  ]

  it.each(cases)('agrees with src/theme.ts: $name', ({ saved, systemDark }) => {
    expect(script).toBeDefined()
    if (systemDark !== null) stubSystemTheme(systemDark)
    if (saved !== null) window.localStorage.setItem(THEME_STORAGE_KEY, saved)

    new Function(script!)()
    const fromScript = {
      dark: isDark(),
      colorScheme: document.documentElement.style.colorScheme,
    }

    document.documentElement.classList.remove('dark')
    document.documentElement.style.colorScheme = ''
    applyTheme(getInitialTheme())
    expect(fromScript).toEqual({
      dark: isDark(),
      colorScheme: document.documentElement.style.colorScheme,
    })
  })
})
