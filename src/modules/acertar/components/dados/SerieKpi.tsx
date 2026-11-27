import type { CSSProperties } from 'react'
import { TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react'
import { fmtDec, pluralize } from '../../lib/format'
import { fmtSerie, variacao, type SeriesIndex } from '../../lib/series'
import { KpiCard, type Tone } from '../ui'

const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })

/** Linha de apoio do KPI: código, variação sobre o ano anterior e aviso de soma parcial. */
export function VariacaoHint({ codigo, valor, anterior, ano, meses }: { codigo?: string; valor: number | null; anterior: number | null; ano: number; meses?: number }) {
  const v = variacao(valor, anterior)
  const Seta = v !== null && v < 0 ? TrendingDown : TrendingUp
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5">
      {codigo && <span className="font-medium text-subtle">{codigo}</span>}
      {v !== null ? (
        <span className="inline-flex items-center gap-0.5">
          <Seta size={13} aria-hidden />
          {`${v > 0 ? '+' : ''}${fmtDec(v, 1)}% vs ${ano - 1}`}
        </span>
      ) : (
        valor !== null && <span>sem {ano - 1} para comparar</span>
      )}
      {meses !== undefined && meses > 0 && meses < 12 && <span>· {pluralize(meses, 'mês', 'meses')}</span>}
      {valor === null && <span>sem dado em {ano}</span>}
    </span>
  )
}

/** Card de KPI de uma série: valor do ano + variação sobre o ano anterior. */
export function SerieKpi({
  idx,
  codigo,
  ano,
  tone = 'primary',
  icon,
  i = 0,
  onClick,
  label,
}: {
  idx: SeriesIndex
  codigo: string
  ano: number
  tone?: Tone
  icon?: LucideIcon
  i?: number
  onClick?: () => void
  label?: string
}) {
  const s = idx.serie(codigo)
  const valor = idx.anual(codigo, ano)
  return (
    <KpiCard
      className="animate-fade-up"
      style={stagger(i)}
      label={label ?? s?.nome ?? codigo}
      icon={icon}
      tone={tone}
      value={valor}
      format={(n) => fmtSerie(n, s?.unidade ?? '', true)}
      onClick={onClick}
      hint={
        <VariacaoHint
          codigo={codigo}
          valor={valor}
          anterior={idx.anual(codigo, ano - 1)}
          ano={ano}
          meses={s?.agregacao === 'soma' ? idx.meses(codigo, ano) : undefined}
        />
      }
    />
  )
}
