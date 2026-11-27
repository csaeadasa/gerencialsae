import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { prefersReducedMotion } from './cn'
import { applyScopeTheme } from './portal'

export type Theme = 'light' | 'dark'

const KEY = 'acertar_theme'

interface ThemeCtx {
  theme: Theme
  /** Alterna claro/escuro. `origin` (coordenadas do clique) anima a troca em círculo a partir dali. */
  toggle: (origin?: { x: number; y: number }) => void
  setTheme: (t: Theme, origin?: { x: number; y: number }) => void
}

const Ctx = createContext<ThemeCtx | null>(null)

function readSaved(): Theme | null {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'dark' || v === 'light' ? v : null
  } catch {
    return null
  }
}

type ViewTransitionDoc = Document & {
  startViewTransition?: (cb: () => void) => { ready: Promise<void> }
}

/**
 * Tema do módulo Acertar. Dentro do Gerencial SAE o tema vale só para a área do módulo (classe `dark`
 * nos contêineres `.acertar-scope`), sem alterar o restante do sistema. O padrão é o tema claro — o
 * mesmo do Gerencial SAE — até o usuário escolher o escuro.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => readSaved() ?? 'light')

  // mantém raiz e portais do módulo com a classe do tema (inclusive os criados depois)
  useEffect(() => {
    applyScopeTheme(theme === 'dark')
  }, [theme])

  // ao sair do módulo nada fica "escuro" para trás
  useEffect(() => () => applyScopeTheme(false), [])

  const setTheme = useCallback((t: Theme, origin?: { x: number; y: number }) => {
    try {
      localStorage.setItem(KEY, t)
    } catch {
      /* armazenamento indisponível */
    }
    const doc = document as ViewTransitionDoc
    const commit = () => {
      applyScopeTheme(t === 'dark')
      setThemeState(t)
    }
    if (!origin || !doc.startViewTransition || prefersReducedMotion()) {
      commit()
      return
    }
    const { x, y } = origin
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    const vt = doc.startViewTransition(commit)
    vt.ready
      .then(() => {
        document.documentElement.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 480, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' },
        )
      })
      .catch(() => {})
  }, [])

  const toggle = useCallback(
    (origin?: { x: number; y: number }) => setTheme(theme === 'dark' ? 'light' : 'dark', origin),
    [theme, setTheme],
  )

  const value = useMemo(() => ({ theme, toggle, setTheme }), [theme, toggle, setTheme])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTheme deve ser usado dentro de <ThemeProvider>')
  return ctx
}
