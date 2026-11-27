import {
  BarChart3,
  ChartLine,
  Database,
  FolderOpen,
  FileCheck2,
  FileQuestion,
  FileText,
  FolderKanban,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Radar,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  path: string
  label: string
  icon: LucideIcon
}

export interface NavGroup {
  label: string
  items: NavItem[]
}

/** Menu lateral (e títulos da topbar). */
export const NAV: NavGroup[] = [
  {
    label: 'Visão geral',
    items: [
      { path: '/home', label: 'Início', icon: LayoutDashboard },
      { path: '/dashboard', label: 'Dashboard', icon: Radar },
    ],
  },
  {
    label: 'Auditoria',
    items: [
      { path: '/painel', label: 'Auditorias', icon: FolderKanban },
      { path: '/controles', label: 'Confiança (CT)', icon: ShieldCheck },
      { path: '/avaliacao', label: 'Certificação AC + AE', icon: Gauge },
      { path: '/solicitacoes', label: 'Solicitações (CT)', icon: FileQuestion },
      { path: '/evidencias', label: 'Evidências (TS)', icon: FileCheck2 },
    ],
  },
  {
    label: 'Dados importados',
    items: [
      { path: '/documentos', label: 'Documentos', icon: FolderOpen },
      { path: '/indicadores', label: 'Indicadores', icon: ChartLine },
    ],
  },
  {
    label: 'Relatórios',
    items: [
      { path: '/relatorio', label: 'Relatório de certificação', icon: FileText },
      { path: '/dash-autodiagnostico', label: 'Autodiagnóstico', icon: BarChart3 },
      { path: '/dash-ct', label: 'CT detalhado', icon: ListChecks },
    ],
  },
  {
    label: 'Configurações',
    items: [{ path: '/cadastros', label: 'Cadastros', icon: Database }],
  },
]

export function findNav(pathname: string): { group: NavGroup; item: NavItem } | null {
  for (const group of NAV) {
    const item = group.items.find((i) => pathname === i.path || pathname.startsWith(`${i.path}/`))
    if (item) return { group, item }
  }
  return null
}
