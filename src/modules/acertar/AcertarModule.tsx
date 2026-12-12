// Módulo Acertar (Fiscalização) — Metodologia Acertar: auditoria e certificação das informações do SNIS.
//
// Portado do projeto Acertar para dentro do Gerencial SAE:
//  - autenticação e permissões são as do sistema (sessão por cookie; permissão `fisc_acertar`);
//  - a API fica em /api/acertar (server/acertar) e as tabelas no schema "acertar" do banco;
//  - a navegação interna usa um roteador em memória: as rotas do módulo não mexem na URL do sistema
//    (que navega por abas) e a última página visitada é lembrada durante a sessão do navegador.
import { lazy, useEffect, type ComponentType } from 'react'
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AcertarShell from './components/layout/AcertarShell'
import { ConfirmProvider } from './components/ui/Confirm'
import { ToastProvider } from './components/ui/Toast'
import { setUnauthorizedHandler } from './lib/api'
import { disposePortalRoot } from './lib/portal'
import { ThemeProvider } from './lib/theme'

const RELOAD_GUARD_KEY = 'acertar_chunk_reload'

function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    let lastError: unknown
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const mod = await factory()
        try {
          sessionStorage.removeItem(RELOAD_GUARD_KEY)
        } catch {
          /* ignore */
        }
        return mod
      } catch (err) {
        lastError = err
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 400))
        }
      }
    }
    const msg = lastError instanceof Error ? lastError.message : String(lastError || '')
    const isChunkFetchError =
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('Importing a module script failed') ||
      msg.includes('error loading dynamically imported module')
    if (isChunkFetchError && typeof window !== 'undefined') {
      try {
        const alreadyReloaded = sessionStorage.getItem(RELOAD_GUARD_KEY)
        if (!alreadyReloaded) {
          sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()))
          window.location.reload()
          return new Promise<{ default: T }>(() => {})
        }
      } catch {
        /* ignore */
      }
    }
    throw lastError
  })
}

const Home = lazyWithRetry(() => import('./pages/Home'))
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'))
const Painel = lazyWithRetry(() => import('./pages/Painel'))
const Avaliacao = lazyWithRetry(() => import('./pages/Avaliacao'))
const Controles = lazyWithRetry(() => import('./pages/Controles'))
const Relatorio = lazyWithRetry(() => import('./pages/Relatorio'))
const Solicitacoes = lazyWithRetry(() => import('./pages/Solicitacoes'))
const Evidencias = lazyWithRetry(() => import('./pages/Evidencias'))
const DashAutodiagnostico = lazyWithRetry(() => import('./pages/DashAutodiagnostico'))
const DashCTDetalhado = lazyWithRetry(() => import('./pages/DashCTDetalhado'))
const Cadastros = lazyWithRetry(() => import('./pages/Cadastros'))
const Documentos = lazyWithRetry(() => import('./pages/Documentos'))
const Indicadores = lazyWithRetry(() => import('./pages/Indicadores'))

const ROTA_KEY = 'acertar_rota'
const ROTAS = [
  '/home', '/dashboard', '/painel', '/avaliacao', '/controles', '/relatorio', '/solicitacoes', '/evidencias',
  '/dash-autodiagnostico', '/dash-ct', '/cadastros', '/documentos', '/indicadores',
]

function rotaInicial(): string {
  try {
    const salva = sessionStorage.getItem(ROTA_KEY)
    if (salva && ROTAS.some((r) => salva === r || salva.startsWith(`${r}?`))) return salva
  } catch {
    /* armazenamento indisponível */
  }
  return '/home'
}

/** Lembra a página atual do módulo (caminho + filtros da URL interna). */
function LembrarRota() {
  const { pathname, search } = useLocation()
  useEffect(() => {
    try {
      sessionStorage.setItem(ROTA_KEY, pathname + search)
    } catch {
      /* armazenamento indisponível */
    }
  }, [pathname, search])
  return null
}

export interface AcertarModuleProps {
  /**
   * Chamado quando a API do módulo responde que a sessão do sistema expirou.
   * O Gerencial SAE passa aqui o seu `logout` (volta para a tela de login).
   */
  onSessionExpired?: () => void
}

export function AcertarModule({ onSessionExpired }: AcertarModuleProps) {
  useEffect(() => {
    setUnauthorizedHandler(onSessionExpired ? () => onSessionExpired() : null)
    return () => setUnauthorizedHandler(null)
  }, [onSessionExpired])

  // ao sair do módulo, remove o contêiner dos portais (modais, toasts) se estiver vazio
  useEffect(() => () => disposePortalRoot(), [])

  return (
    <MemoryRouter initialEntries={[rotaInicial()]}>
      <ThemeProvider>
        <ToastProvider>
          <ConfirmProvider>
            <LembrarRota />
            <Routes>
              <Route element={<AcertarShell />}>
                <Route path="/home" element={<Home />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/painel" element={<Painel />} />
                <Route path="/avaliacao" element={<Avaliacao />} />
                <Route path="/controles" element={<Controles />} />
                <Route path="/relatorio" element={<Relatorio />} />
                <Route path="/solicitacoes" element={<Solicitacoes />} />
                <Route path="/evidencias" element={<Evidencias />} />
                <Route path="/dash-autodiagnostico" element={<DashAutodiagnostico />} />
                <Route path="/dash-ct" element={<DashCTDetalhado />} />
                <Route path="/cadastros" element={<Cadastros />} />
                <Route path="/documentos" element={<Documentos />} />
                <Route path="/indicadores" element={<Indicadores />} />
              </Route>
              <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
          </ConfirmProvider>
        </ToastProvider>
      </ThemeProvider>
    </MemoryRouter>
  )
}

export default AcertarModule
