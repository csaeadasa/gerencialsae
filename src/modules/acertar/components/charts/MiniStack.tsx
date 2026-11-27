import { cn } from '../../lib/cn'
import { useChartTheme } from '../ui'
import { STATUS_INFO, STATUS_KEYS, type StatusCounts, type StatusKey } from './status'

/** Barra empilhada compacta (proporções por status) — para cabeçalhos de grupo e resumos. */
export function MiniStack({
  counts,
  keys = STATUS_KEYS,
  className,
}: {
  counts: StatusCounts
  keys?: StatusKey[]
  className?: string
}) {
  const chart = useChartTheme()
  const total = keys.reduce((s, k) => s + counts[k], 0)
  const visible = keys.filter((k) => counts[k] > 0)
  const label = total
    ? keys.map((k) => `${STATUS_INFO[k].label}: ${counts[k]}`).join(', ')
    : 'Sem itens'
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={cn('flex h-1.5 min-w-0 gap-[2px] overflow-hidden rounded-full', !total && 'bg-border/60', className)}
    >
      {visible.map((k) => (
        <span
          key={k}
          className="h-full min-w-[3px] transition-[flex-grow] duration-700 ease-out-expo"
          style={{ flexGrow: counts[k], flexBasis: 0, background: chart.status[k] }}
        />
      ))}
    </span>
  )
}
