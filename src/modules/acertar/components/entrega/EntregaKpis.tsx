import { useSyncExternalStore } from 'react'
import type { LucideIcon } from 'lucide-react'
import { fmtPct } from '../../lib/format'
import { KpiCard } from '../ui'
import { FILTROS, type Contagem, type FiltroStatus } from './filtros'

interface Props {
  contagem: Contagem
  loading: boolean
  filtro: FiltroStatus
  onFiltro: (f: FiltroStatus) => void
  icon: LucideIcon
  /** "CTs" / "TSs" — complemento do rótulo do total. */
  totalLabel: string
}

const pct = (n: number, total: number) => (total ? (n / total) * 100 : 0)

const SM = '(min-width: 640px)'
const assinarSm = (cb: () => void) => {
  const mq = window.matchMedia(SM)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

/** KPIs clicáveis: cada card filtra a tabela pelo status (clicar de novo limpa). */
export function EntregaKpis({ contagem, loading, filtro, onFiltro, icon, totalLabel }: Props) {
  // em celulares os cards de status ficam estreitos: sem ícone, o rótulo cabe inteiro
  const largo = useSyncExternalStore(assinarSm, () => window.matchMedia(SM).matches)
  const total = contagem.todos
  const entregue = pct(contagem.entregue, total)
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
      <KpiCard
        label={`Total de ${totalLabel}`}
        value={total}
        icon={icon}
        tone="primary"
        loading={loading}
        progress={entregue}
        hint={total ? `${fmtPct(entregue)} com dados entregues` : 'Nenhum item cadastrado'}
        onClick={() => onFiltro('todos')}
        className="col-span-2 animate-fade-up lg:col-span-1"
      />
      {FILTROS.map((f, i) => (
        <KpiCard
          key={f.key}
          label={f.label}
          value={contagem[f.key]}
          icon={largo ? f.icon : undefined}
          tone={f.tone}
          loading={loading}
          active={filtro === f.key}
          hint={f.key === 'inexistente' ? 'Não se aplicam ao prestador' : `${fmtPct(pct(contagem[f.key], total))} do total`}
          onClick={() => onFiltro(filtro === f.key ? 'todos' : f.key)}
          className="animate-fade-up"
          style={{ animationDelay: `${(i + 1) * 60}ms` }}
        />
      ))}
    </div>
  )
}
