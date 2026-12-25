import { createContext, useContext, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

export type Theme = 'dark' | 'light' | 'system'

export type ColorTheme =
  | 'amethyst'
  | 'teal'
  | 'indigo'
  | 'terracotta'
  | 'pine'
  | 'obsidian'

export const COLOR_THEME_STORAGE_KEY = 'color-theme'
export const DEFAULT_COLOR_THEME: ColorTheme = 'amethyst'

export const VALID_COLOR_THEMES: readonly ColorTheme[] = [
  'amethyst',
  'teal',
  'indigo',
  'terracotta',
  'pine',
  'obsidian',
] as const

export interface ColorThemeOption {
  id: ColorTheme
  swatchLight: string
  swatchDark: string
  softLight: string
  softDark: string
  sidebarLight: string
  sidebarDark: string
  folderLight: string
}

export const COLOR_THEME_OPTIONS: readonly ColorThemeOption[] = [
  {
    id: 'amethyst',
    swatchLight: '#6A57F5',
    swatchDark: '#9488FF',
    softLight: '#F3F1FF',
    softDark: '#201E38',
    sidebarLight: '#FAFAFD',
    sidebarDark: '#0E0F14',
    folderLight: '#7D6EF8',
  },
  {
    id: 'teal',
    swatchLight: '#0F766E',
    swatchDark: '#2DD4BF',
    softLight: '#E6F4F2',
    softDark: '#102B29',
    sidebarLight: '#F4F7F7',
    sidebarDark: '#070C0D',
    folderLight: '#2FA69B',
  },
  {
    id: 'indigo',
    swatchLight: '#24478F',
    swatchDark: '#6E96E8',
    softLight: '#EBF0FA',
    softDark: '#16223A',
    sidebarLight: '#F4F6F9',
    sidebarDark: '#080B12',
    folderLight: '#5680D4',
  },
  {
    id: 'terracotta',
    swatchLight: '#C2410C',
    swatchDark: '#EA7C44',
    softLight: '#FBEDE6',
    softDark: '#2E1B11',
    sidebarLight: '#F4F1EC',
    sidebarDark: '#0D0C0B',
    folderLight: '#E08250',
  },
  {
    id: 'pine',
    swatchLight: '#166534',
    swatchDark: '#4ADE80',
    softLight: '#E8F5EC',
    softDark: '#122A1B',
    sidebarLight: '#F4F6F5',
    sidebarDark: '#070B08',
    folderLight: '#429B65',
  },
  {
    id: 'obsidian',
    swatchLight: '#18181B',
    swatchDark: '#FAFAFA',
    softLight: '#EDEDF0',
    softDark: '#202024',
    sidebarLight: '#F7F7F8',
    sidebarDark: '#050506',
    folderLight: '#6B7280',
  },
] as const

function parseColorTheme(raw: string | null): ColorTheme {
  if (raw && (VALID_COLOR_THEMES as readonly string[]).includes(raw)) {
    return raw as ColorTheme
  }
  return DEFAULT_COLOR_THEME
}

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  defaultColorTheme?: ColorTheme
  storageKey?: string
  colorStorageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme, animated?: boolean) => void
  colorTheme: ColorTheme
  setColorTheme: (colorTheme: ColorTheme) => void
}

const initialState: ThemeProviderState = {
  theme: 'system',
  setTheme: () => null,
  colorTheme: DEFAULT_COLOR_THEME,
  setColorTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  defaultColorTheme = DEFAULT_COLOR_THEME,
  storageKey = 'theme',
  colorStorageKey = COLOR_THEME_STORAGE_KEY,
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme
  )

  const [colorTheme, setColorThemeState] = useState<ColorTheme>(() =>
    parseColorTheme(localStorage.getItem(colorStorageKey) || defaultColorTheme)
  )

  useEffect(() => {
    const root = window.document.documentElement
    root.classList.remove('light', 'dark')

    if (theme === 'system') {
      const systemTheme = window.matchMedia('(prefers-color-scheme: dark)')
        .matches
        ? 'dark'
        : 'light'
      root.classList.add(systemTheme)
      return
    }

    root.classList.add(theme)
  }, [theme])

  useEffect(() => {
    window.document.documentElement.dataset.colorTheme = colorTheme
  }, [colorTheme])

  // 跨标签页同步配色与明暗主题
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === colorStorageKey && e.newValue) {
        setColorThemeState(parseColorTheme(e.newValue))
      } else if (e.key === storageKey && e.newValue) {
        setTheme(e.newValue as Theme)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [colorStorageKey, storageKey])

  const value: ThemeProviderState = {
    theme,
    setTheme: async (newTheme: Theme, animated: boolean = true) => {
      if (!animated || !document.startViewTransition) {
        localStorage.setItem(storageKey, newTheme)
        setTheme(newTheme)
        return
      }

      const transition = document.startViewTransition(() => {
        flushSync(() => {
          localStorage.setItem(storageKey, newTheme)
          setTheme(newTheme)
        })
      })

      await transition.ready

      const x = window.innerWidth / 2
      const y = window.innerHeight / 2
      const maxRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      )

      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${maxRadius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 400,
          easing: 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        }
      )
    },
    colorTheme,
    setColorTheme: (nextColorTheme: ColorTheme) => {
      localStorage.setItem(colorStorageKey, nextColorTheme)
      setColorThemeState(nextColorTheme)
    },
  }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error('useTheme must be used within a ThemeProvider')

  return context
}
