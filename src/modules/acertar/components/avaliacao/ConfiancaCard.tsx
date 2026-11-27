import { ShieldCheck } from 'lucide-react'
import { cn } from '../../lib/cn'
import { fmtDec, fmtPct } from '../../lib/format'
import { Card, CardHeader, CountUp, ProgressBar, TONE_SOLID } from '../ui'
import { FAIXAS, type AvaliacaoStats } from './shared'

/** Faixas do percentual de confiança (barra segmentada + lista) e médias de AC/AE. */
export function ConfiancaCard({ stats, className }: { stats: AvaliacaoStats; className?: string }) {
  const { total, porFaixa } = stats
  const faixas = FAIXAS.filter((f) => f.key !== 'sem' || porFaixa.sem > 0)
  const segs = faixas.filter((f) => porFaixa[f.key] > 0)

  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader title="Faixas de confiança" subtitle="Guia, Figura 11 · percentual de controles implementados" icon={ShieldCheck} />
      <div className="flex flex-1 flex-col gap-5 px-5 pb-5 pt-2">
        <div
          role="img"
          aria-label={faixas.map((f) => `${f.label}: ${porFaixa[f.key]}`).join(', ')}
          className="flex h-2.5 origin-left animate-grow-x gap-[2px] overflow-hidden rounded-full bg-border/60"
        >
          {segs.map((f) => (
            <span
              key={f.key}
              className={cn('h-full transition-[flex-grow] duration-700 ease-out-expo', TONE_SOLID[f.tone])}
              style={{ flexGrow: porFaixa[f.key], flexBasis: 0 }}
            />
          ))}
        </div>

        <ul className="space-y-1">
          {faixas.map((f, i) => {
            const n = porFaixa[f.key]
            return (
              <li
                key={f.key}
                className="flex animate-fade-up items-center gap-3 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-2/70"
                style={{ animationDelay: `${120 + i * 60}ms` }}
              >
                <span aria-hidden className={cn('h-2.5 w-2.5 shrink-0 rounded-[3px]', TONE_SOLID[f.tone])} />
                <span className="min-w-0 flex-1 truncate text-sm text-fg">
                  {f.label} <span className="text-muted">· {f.range}</span>
                </span>
                <span className="text-sm font-semibold tabular-nums text-fg">
                  <CountUp value={n} duration={700} />
                </span>
                <span className="w-11 text-right text-xs tabular-nums text-muted">{total ? fmtPct((n / total) * 100) : '—'}</span>
              </li>
            )
          })}
        </ul>

        <div className="mt-auto grid grid-cols-2 gap-3 border-t border-border pt-4">
          <Media label="AC médio" title="Avaliação de confiança" value={stats.mediaAc} />
          <Media label="AE médio" title="Avaliação de exatidão" value={stats.mediaAe} />
        </div>
      </div>
    </Card>
  )
}

function Media({ label, title, value }: { label: string; title: string; value: number | null }) {
  return (
    <div title={title} className="min-w-0 rounded-xl bg-surface-2/70 px-3.5 py-3 ring-1 ring-inset ring-border/60">
      <p className="truncate text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 flex items-baseline gap-1">
        <span className="text-xl font-semibold tracking-tight text-fg">
          <CountUp value={value} format={(n) => fmtDec(n, 1)} />
        </span>
        <span className="text-xs text-subtle">/ 3</span>
      </p>
      <ProgressBar value={value === null ? 0 : (value / 3) * 100} size="xs" className="mt-2.5" label={title} />
    </div>
  )
}
