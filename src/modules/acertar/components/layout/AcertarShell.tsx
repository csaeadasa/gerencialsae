import { Suspense, useEffect, useLayoutEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { AuditoriaProvider } from '../../lib/auditoria'
import { cn } from '../../lib/cn'
import { getStickyTop, refreshLayoutMetrics } from '../../lib/layout'
import { useTheme } from '../../lib/theme'
import { AcertarWordmark } from '../brand/AcertarWordmark'
import { AdasaMark } from '../brand/AdasaLogo'
import { AuditoriaSwitcher } from './AuditoriaSwitcher'
import { NAV } from './nav'
import { PageSkeleton } from './PageSkeleton'
import { RouteErrorBoundary } from './RouteErrorBoundary'

function ThemeToggle() {
  const { theme, toggle } = useTheme()
  const dark = theme === 'dark'
  const label = dark ? 'Usar tema claro no Acertar' : 'Usar tema escuro no Acertar'
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        const kb = e.clientX === 0 && e.clientY === 0
        toggle({ x: kb ? r.left + r.width / 2 : e.clientX, y: kb ? r.top + r.height / 2 : e.clientY })
      }}
      className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-xl text-muted outline-hidden transition-colors hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/45"
    >
      <Sun
        size={18}
        aria-hidden
        className={cn('absolute transition-all duration-500 ease-spring', dark ? 'rotate-90 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100')}
      />
      <Moon
        size={18}
        aria-hidden
        className={cn('absolute transition-all duration-500 ease-spring', dark ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-0 opacity-0')}
      />
    </button>
  )
}

/** Navegação do módulo: os grupos do menu original, em abas horizontais (rolam no celular). */
function ModuleNav() {
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)

  // mantém a aba ativa visível quando a lista rola na horizontal
  useEffect(() => {
    const nav = navRef.current
    const ativo = nav?.querySelector<HTMLElement>('a[aria-current="page"]')
    if (!nav || !ativo) return
    const a = ativo.getBoundingClientRect()
    const n = nav.getBoundingClientRect()
    if (a.left < n.left || a.right > n.right) {
      nav.scrollTo({ left: nav.scrollLeft + a.left - n.left - 24, behavior: 'smooth' })
    }
  }, [pathname])

  return (
    <nav
      ref={navRef}
      aria-label="Navegação do Acertar"
      className="flex items-center gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
    >
      {NAV.map((g) => (
        <div
          key={g.label}
          role="group"
          aria-label={g.label}
          className="flex shrink-0 items-center gap-0.5 rounded-xl bg-surface-2/70 p-1 ring-1 ring-inset ring-border/60"
        >
          {g.items.map((it) => {
            const Icon = it.icon
            return (
              <NavLink
                key={it.path}
                to={it.path}
                title={`${g.label} · ${it.label}`}
                className={({ isActive }) =>
                  cn(
                    'group flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] font-medium outline-hidden transition-colors duration-150',
                    'focus-visible:ring-2 focus-visible:ring-primary/45',
                    isActive
                      ? 'bg-surface text-primary-ink shadow-ac-xs ring-1 ring-inset ring-primary/25'
                      : 'text-muted hover:bg-surface/80 hover:text-fg',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={16}
                      strokeWidth={isActive ? 2.2 : 1.9}
                      aria-hidden
                      className="shrink-0 transition-transform duration-200 group-hover:scale-110"
                    />
                    <span className="whitespace-nowrap">{it.label}</span>
                  </>
                )}
              </NavLink>
            )
          })}
        </div>
      ))}
    </nav>
  )
}

/**
 * Moldura do módulo dentro do Gerencial SAE: barra (marca, auditoria selecionada, tema), abas de
 * navegação e conteúdo. Substitui a sidebar/topbar do Acertar original — o menu lateral e o usuário
 * são os do próprio sistema. Um único AuditoriaProvider para todas as páginas.
 */
export default function AcertarShell() {
  const { pathname } = useLocation()
  const { theme } = useTheme()
  const rootRef = useRef<HTMLDivElement>(null)
  const primeira = useRef(true)

  // medidas da moldura do sistema (barra fixa do celular, posição da área do módulo)
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const medir = () => refreshLayoutMetrics(root)
    medir()
    const ro = new ResizeObserver(medir)
    ro.observe(root)
    window.addEventListener('resize', medir)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', medir)
    }
  }, [])

  // ao trocar de página dentro do módulo, volta ao topo dele (sem rolar o sistema inteiro)
  useEffect(() => {
    if (primeira.current) {
      primeira.current = false
      return
    }
    const root = rootRef.current
    if (!root) return
    const topo = root.getBoundingClientRect().top - getStickyTop() - 12
    if (topo < 0) window.scrollTo({ top: window.scrollY + topo })
  }, [pathname])

  return (
    <AuditoriaProvider>
      <div ref={rootRef} className={cn('acertar-scope acertar-root', theme === 'dark' && 'dark')}>
        <header className="rounded-2xl border border-border/70 bg-surface/90 shadow-ac-xs backdrop-blur-xl">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 pb-3 pt-3.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <AdasaMark size={34} className="transition-transform duration-300 hover:rotate-[-8deg] hover:scale-105" />
              <div className="min-w-0 leading-none">
                <AcertarWordmark size="md" />
                <p className="mt-1 truncate text-2xs font-medium text-subtle">Plataforma de dados</p>
              </div>
            </div>
            <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
              <AuditoriaSwitcher />
              <ThemeToggle />
            </div>
          </div>
          <div className="border-t border-border/60 px-3 py-2 sm:px-4">
            <ModuleNav />
          </div>
        </header>

        <main id="acertar-conteudo" className="mx-auto w-full min-w-0 max-w-[1600px] pb-6 pt-6 lg:pt-8">
          <RouteErrorBoundary key={pathname}>
            <Suspense fallback={<PageSkeleton />}>
              <div className="animate-fade-up">
                <Outlet />
              </div>
            </Suspense>
          </RouteErrorBoundary>
        </main>
      </div>
    </AuditoriaProvider>
  )
}
