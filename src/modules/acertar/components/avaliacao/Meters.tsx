import type { Avaliacao } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtPct } from '../../lib/format'
import { ProgressBar, TONE_SOLID, type Tone } from '../ui'
import { faixaTone } from './shared'

const NIVEL_NOME = { AC: 'Avaliação de confiança', AE: 'Avaliação de exatidão' } as const

const nivelTone = (v: number): Tone => (v >= 3 ? 'success' : v === 2 ? 'primary' : 'warning')

/** Nível 1–3 (AC/AE): três pontos preenchidos + número. */
export function ScoreDots({
  value,
  kind,
  compact,
  className,
}: {
  value: number | null
  kind: keyof typeof NIVEL_NOME
  compact?: boolean
  className?: string
}) {
  const has = value !== null && value !== undefined
  const text = `${NIVEL_NOME[kind]}: ${has ? `${value} de 3` : 'não avaliada'}`
  return (
    <span role="img" aria-label={text} title={text} className={cn('inline-flex items-center', compact ? 'gap-1.5' : 'gap-2', className)}>
      <span aria-hidden className={cn('flex', compact ? 'gap-[3px]' : 'gap-1')}>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              'rounded-full transition-colors duration-300',
              compact ? 'h-1.5 w-1.5' : 'h-2 w-2',
              has && i < value ? TONE_SOLID[nivelTone(value)] : 'bg-border',
            )}
          />
        ))}
      </span>
      <span
        aria-hidden
        className={cn('tabular-nums', compact ? 'text-xs font-semibold' : 'w-2.5 text-sm font-medium', has ? 'text-fg' : 'text-subtle')}
      >
        {has ? value : '—'}
      </span>
    </span>
  )
}

/** Percentual de confiança: barra (tom por faixa) + número. */
export function ConfiancaMeter({ value }: { value: number | null }) {
  if (value === null || value === undefined) return <span className="text-subtle">—</span>
  return (
    <div className="flex items-center gap-2">
      <ProgressBar value={value} tone={faixaTone(value)} size="sm" label="Percentual de confiança" className="w-20 shrink-0" />
      <span className="w-11 text-right text-sm font-medium tabular-nums text-fg">{fmtPct(value, 1)}</span>
    </div>
  )
}

/** AC/AE (e % em telas pequenas) em linha — usado quando as colunas próprias estão ocultas. */
export function InlineScores({ row, showPct, className }: { row: Avaliacao; showPct?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted', className)}>
      {showPct && (
        <span className="inline-flex items-center gap-1 sm:hidden">
          <span
            aria-hidden
            className={cn('h-1.5 w-1.5 rounded-full', row.percentual === null ? 'bg-border' : TONE_SOLID[faixaTone(row.percentual)])}
          />
          <span className="font-semibold tabular-nums text-fg">{fmtPct(row.percentual, 1)}</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden>AC</span>
        <ScoreDots value={row.ac} kind="AC" compact />
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden>AE</span>
        <ScoreDots value={row.ae} kind="AE" compact />
      </span>
    </div>
  )
}
