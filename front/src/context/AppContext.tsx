import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type { ReactNode } from 'react'
import { getSolde } from '../services/comptes'

type Theme = 'light' | 'dark'

interface ToastState {
  text: string
  ok: boolean
}

interface AppContextValue {
  theme: Theme
  toggleTheme: () => void
  solde: number | null
  refreshSolde: () => Promise<void>
  toast: (text: string, ok?: boolean) => void
}

const AppContext = createContext<AppContextValue | null>(null)

function themeInitial(): Theme {
  try {
    const saved = localStorage.getItem('theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // stockage indisponible : thème clair par défaut (comme la maquette)
  }
  return 'light'
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(themeInitial)
  const [solde, setSolde] = useState<number | null>(null)
  const [toastState, setToastState] = useState<ToastState | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem('theme', theme)
    } catch {
      // ignoré
    }
  }, [theme])

  const refreshSolde = useCallback(async () => {
    try {
      const data = await getSolde()
      setSolde(data.soldeBronze)
    } catch {
      // le solde reste affiché tel quel si le serveur ne répond pas
    }
  }, [])

  useEffect(() => {
    void refreshSolde()
  }, [refreshSolde])

  const toast = useCallback((text: string, ok = true) => {
    setToastState({ text, ok })
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToastState(null), 3400)
  }, [])

  const value = useMemo<AppContextValue>(
    () => ({
      theme,
      toggleTheme: () => setTheme(t => (t === 'dark' ? 'light' : 'dark')),
      solde,
      refreshSolde,
      toast
    }),
    [theme, solde, refreshSolde, toast]
  )

  return (
    <AppContext.Provider value={value}>
      {children}
      {toastState && (
        <div
          className={`toast ${toastState.ok ? 'toast-ok' : 'toast-ko'}`}
          role="status"
        >
          {toastState.text}
        </div>
      )}
    </AppContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>')
  return ctx
}
