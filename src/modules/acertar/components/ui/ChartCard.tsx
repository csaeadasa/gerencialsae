import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { fmtInt } from '../../lib/format'
import { Card, CardHeader } from './Card'

export interface ChartCardProps {
  title: ReactNode
  subtitle?: ReactNode
  icon?: LucideIcon
  actions?: ReactNode
  /** Legenda (use <ChartLegend/>), exibida abaixo do título. */
  legend?: ReactNode
  /** Altura da área do gráfico (para <ResponsiveContainer/>). */
  height?: number | string
  className?: string
  bodyClassName?: string
  children: ReactNode
}

export function ChartCard({ title, subtitle, icon, actions, legend, height, className, bodyClassName, children }: ChartCardProps) {
  return (
    <Card className={cn('flex min-w-0 flex-col', className)}>
      <CardHeader title={title} subtitle={subtitle} icon={icon} actions={actions} />
      {legend && <div className="px-5 pb-1">{legend}</div>}
      <div className={cn('min-w-0 flex-1 px-3 pb-4 pt-2 sm:px-4', bodyClassName)}>
        {height !== undefined ? <div style={{ height }}>{children}</div> : children}
      </div>
    </Card>
  )
}

export interface LegendItem {
  label: ReactNode
  color: string
  /** Formato do marcador: barra/área = 'square', linha = 'line'. */
  shape?: 'square' | 'line' | 'dot'
  value?: ReactNode
}

/** Legenda com marcadores na cor da série; texto sempre nas cores de texto do tema. */
export function ChartLegend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted', className)}>
      {items.map((it, i) => (
        <li key={i} className="inline-flex items-center gap-1.5">
          <span
            aria-hidden
            className={cn(
              'shrink-0',
              it.shape === 'line' ? 'h-0.5 w-3.5 rounded-full' : it.shape === 'dot' ? 'h-2 w-2 rounded-full' : 'h-2.5 w-2.5 rounded-[3px]',
            )}
            style={{ background: it.color }}
          />
          <span>{it.label}</span>
          {it.value !== undefined && <span className="font-semibold tabular-nums text-fg">{it.value}</span>}
        </li>
      ))}
    </ul>
  )
}

interface TooltipEntry {
  name?: unknown
  value?: unknown
  color?: string
  fill?: string
  stroke?: string
  dataKey?: unknown
  payload?: Record<string, unknown>
}

export interface ChartTooltipProps {
  active?: boolean
  payload?: readonly TooltipEntry[]
  label?: unknown
  /** Formata cada valor (padrão: inteiro pt-BR). */
  valueFormatter?: (value: number, name: string) => string
  labelFormatter?: (label: unknown) => ReactNode
  /** Esconde o título (rótulo do eixo X). */
  hideLabel?: boolean
  /** Mostra linha de total. */
  showTotal?: boolean
}

/**
 * Tooltip do Recharts no tema. Uso:
 * `<Tooltip content={<ChartTooltip valueFormatter={fmtPct} />} cursor={chart.cursor} />`
 */
export function ChartTooltip({ active, payload, label, valueFormatter, labelFormatter, hideLabel, showTotal }: ChartTooltipProps) {
  if (!active || !payload?.length) return null
  const fmt = valueFormatter ?? ((v: number) => fmtInt(v))
  const rows = payload.filter((p) => p.value !== undefined && p.value !== null)
  const total = rows.reduce((s, p) => s + (Number(p.value) || 0), 0)
  return (
    <div className="pointer-events-none min-w-[160px] max-w-[280px] animate-fade-in rounded-xl border border-border bg-elevated px-3 py-2.5 text-xs shadow-ac-lg">
      {!hideLabel && label !== undefined && label !== '' && (
        <div className="mb-1.5 font-medium leading-snug text-muted">{labelFormatter ? labelFormatter(label) : String(label)}</div>
      )}
      <ul className="space-y-1">
        {rows.map((p, i) => {
          const color = p.color ?? (p.payload?.fill as string | undefined) ?? p.fill ?? p.stroke
          const name = String(p.name ?? p.dataKey ?? '')
          return (
            <li key={i} className="flex items-center gap-2">
              <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: color }} />
              <span className="min-w-0 flex-1 truncate text-muted">{name}</span>
              <span className="font-semibold tabular-nums text-fg">{fmt(Number(p.value), name)}</span>
            </li>
          )
        })}
      </ul>
      {showTotal && rows.length > 1 && (
        <div className="mt-1.5 flex items-center justify-between border-t border-border pt-1.5">
          <span className="text-muted">Total</span>
          <span className="font-semibold tabular-nums text-fg">{fmt(total, 'Total')}</span>
        </div>
      )}
    </div>
  )
}
