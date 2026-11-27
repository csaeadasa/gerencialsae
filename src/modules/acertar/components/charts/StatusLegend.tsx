import { fmtInt } from '../../lib/format'
import { ChartLegend, useChartTheme } from '../ui'
import { STATUS_INFO, STATUS_KEYS, type StatusCounts, type StatusKey } from './status'

/** Legenda de status: marcador na cor + ícone + rótulo (+ contagem). Identidade nunca só pela cor. */
export function StatusLegend({
  counts,
  keys = STATUS_KEYS,
  className,
}: {
  counts?: StatusCounts
  keys?: StatusKey[]
  className?: string
}) {
  const chart = useChartTheme()
  return (
    <ChartLegend
      className={className}
      items={keys.map((k) => {
        const info = STATUS_INFO[k]
        const Icon = info.icon
        return {
          color: chart.status[k],
          label: (
            <span className="inline-flex items-center gap-1">
              <Icon size={12} strokeWidth={2.2} aria-hidden className={info.ink} />
              {info.label}
            </span>
          ),
          value: counts ? fmtInt(counts[k]) : undefined,
        }
      })}
    />
  )
}
