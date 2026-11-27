import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { ContagemStatus } from '../../lib/api'
import { prefersReducedMotion } from '../../lib/cn'
import { fmtInt, fmtPct, pluralize } from '../../lib/format'
import { CountUp, useChartTheme } from '../ui'
import { MiniStack } from './MiniStack'
import { STATUS_INFO, type StatusCounts, type StatusKey } from './status'
import { TipCard } from './TipCard'

const KEYS: StatusKey[] = ['entregue', 'pendente', 'naoEntregue', 'naoSeAplica']

/** Contagem do /resumo (por status; inexistentes ficam no próprio status) → faixas do gráfico. */
function toCounts(c: ContagemStatus): StatusCounts {
  return { entregue: c.entregues, pendente: c.pendentes, naoEntregue: c.nao_entregues, naoSeAplica: c.nao_se_aplica }
}

interface Slice {
  key: StatusKey
  label: string
  value: number
  color: string
}

/** Rosca CT + TS por status, total no centro, legenda com valores e o detalhe CT × TS. */
export function StatusDonut({ sol, evi }: { sol: ContagemStatus; evi: ContagemStatus }) {
  const chart = useChartTheme()
  const [reduced] = useState(prefersReducedMotion)
  const ct = toCounts(sol)
  const ts = toCounts(evi)
  const slices: Slice[] = KEYS.map((k) => ({ key: k, label: STATUS_INFO[k].label, value: ct[k] + ts[k], color: chart.status[k] }))
  const total = slices.reduce((s, x) => s + x.value, 0)
  const pct = (v: number) => (total ? (v / total) * 100 : 0)
  // sem itens: anel neutro (sem tooltip)
  const drawn: (Omit<Slice, 'key'> & { key: string })[] = total
    ? slices.filter((s) => s.value > 0)
    : [{ key: 'vazio', label: 'Sem itens', value: 1, color: chart.grid }]

  return (
    <div>
      <div className="flex flex-col items-center gap-6 sm:flex-row lg:flex-col 2xl:flex-row">
        <div className="relative h-48 w-48 shrink-0">
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 192, height: 192 }}>
            <PieChart>
              <Pie
                data={drawn}
                dataKey="value"
                nameKey="label"
                innerRadius="74%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
                cornerRadius={4}
                stroke={chart.surface}
                strokeWidth={2}
                isAnimationActive={!reduced}
                animationDuration={900}
              >
                {drawn.map((s) => (
                  <Cell key={s.key} fill={s.color} />
                ))}
              </Pie>
              {total > 0 && (
                <Tooltip
                  content={({ active, payload }) => {
                    const s = active ? (payload?.[0]?.payload as Slice | undefined) : undefined
                    if (!s) return null
                    return (
                      <TipCard
                        title={s.label}
                        rows={[
                          { label: 'Solicitações (CT)', value: fmtInt(ct[s.key]), color: s.color },
                          { label: 'Evidências (TS)', value: fmtInt(ts[s.key]), color: s.color },
                        ]}
                        total={{ label: 'Total', value: `${fmtInt(s.value)} · ${fmtPct(pct(s.value))}` }}
                      />
                    )
                  }}
                />
              )}
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-[2rem] font-semibold leading-none tracking-tight text-fg">
                <CountUp value={total} />
              </div>
              <div className="mt-1.5 text-xs text-muted">{pluralize(total, 'item', 'itens', false)}</div>
            </div>
          </div>
        </div>

        <ul className="w-full min-w-0 flex-1 space-y-3" aria-label="Itens por status">
          {slices.map((s) => {
            const info = STATUS_INFO[s.key]
            const Icon = info.icon
            return (
              <li key={s.key} className="flex items-center gap-2.5 text-sm">
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
                <Icon size={14} strokeWidth={2.1} aria-hidden className={`shrink-0 ${info.ink}`} />
                <span className="min-w-0 flex-1 truncate text-muted">{s.label}</span>
                <span className="font-semibold tabular-nums text-fg">{fmtInt(s.value)}</span>
                <span className="w-11 text-right text-xs tabular-nums text-muted">{fmtPct(pct(s.value))}</span>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-5 space-y-3.5 border-t border-border pt-4">
        {[
          { label: 'Solicitações (CT)', c: ct, n: sol },
          { label: 'Evidências (TS)', c: ts, n: evi },
        ].map(({ label, c, n }) => (
          <div key={label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-xs">
              <span className="text-muted">{label}</span>
              <span className="tabular-nums text-muted">
                <span className="font-semibold text-fg">{fmtInt(n.entregues)}</span> de {fmtInt(n.total)} entregues
              </span>
            </div>
            <MiniStack counts={c} keys={KEYS} />
          </div>
        ))}
      </div>
    </div>
  )
}
