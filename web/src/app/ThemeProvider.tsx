import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react"
import { Toaster } from "sonner"

export type ThemePreference = "light" | "dark" | "system"
type ResolvedTheme = "light" | "dark"

const THEME_STORAGE_KEY = "helpdesk-theme"

interface ThemeContextValue {
  preference: ThemePreference
  resolvedTheme: ResolvedTheme
  setPreference: (preference: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] =
    useState<ThemePreference>(readStoredPreference)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(readSystemTheme)

  const resolvedTheme: ResolvedTheme =
    preference === "system" ? systemTheme : preference

  useEffect(() => {
    applyThemeToDocument(resolvedTheme)
  }, [resolvedTheme])

  useEffect(() => {
    if (!canReadSystemTheme()) {
      return
    }

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light")
    }

    mediaQuery.addEventListener("change", handleChange)

    return () => {
      mediaQuery.removeEventListener("change", handleChange)
    }
  }, [])

  function setPreference(next: ThemePreference) {
    setPreferenceState(next)

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch {
      // Ignore storage failures in restricted browsing modes.
    }
  }

  return (
    <ThemeContext value={{ preference, resolvedTheme, setPreference }}>
      {children}
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        toastOptions={{
          classNames: {
            toast:
              "rounded-none border border-border bg-card text-card-foreground shadow-md font-sans",
          },
        }}
      />
    </ThemeContext>
  )
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext)

  if (value === null) {
    throw new Error("useTheme must be used inside AppProviders")
  }

  return value
}

function readStoredPreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)

    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored
    }
  } catch {
    return "system"
  }

  return "system"
}

function readSystemTheme(): ResolvedTheme {
  if (!canReadSystemTheme()) {
    return "light"
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light"
}

function applyThemeToDocument(theme: ResolvedTheme) {
  const root = document.documentElement

  root.classList.toggle("dark", theme === "dark")
  root.style.colorScheme = theme
}

function canReadSystemTheme(): boolean {
  return typeof window.matchMedia === "function"
}
