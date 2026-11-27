import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface TipRow {
  label: ReactNode
  value: ReactNode
  /** Cor da série (marcador em linha — o texto fica nas cores do tema). */
  color?: string
  /** Ícone de status ao lado do rótulo (identidade nunca só pela cor). */
  icon?: LucideIcon
  iconClass?: string
  /** Linha esmaecida (ex.: valor zero). */
  dim?: boolean
}

/** Corpo de tooltip no tema (mesmo visual do ChartTooltip do kit): valor em destaque, rótulo secundário. */
export function TipCard({
  title,
  rows,
  total,
  footer,
  className,
}: {
  title?: ReactNode
  rows: TipRow[]
  total?: { label: ReactNode; value: ReactNode }
  footer?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'pointer-events-none min-w-[176px] max-w-[280px] animate-fade-in rounded-xl border border-border bg-elevated px-3 py-2.5 text-xs shadow-ac-lg',
        className,
      )}
    >
      {title !== undefined && <div className="mb-1.5 font-medium leading-snug text-fg">{title}</div>}
      <ul className="space-y-1">
        {rows.map((r, i) => (
          <li key={i} className={cn('flex items-center gap-2', r.dim && 'opacity-55')}>
            {r.color && <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: r.color }} />}
            {r.icon && <r.icon size={12} strokeWidth={2.2} aria-hidden className={cn('shrink-0', r.iconClass)} />}
            <span className="min-w-0 flex-1 truncate text-muted">{r.label}</span>
            <span className="font-semibold tabular-nums text-fg">{r.value}</span>
          </li>
        ))}
      </ul>
      {total && (
        <div className="mt-1.5 flex items-center justify-between gap-3 border-t border-border pt-1.5">
          <span className="text-muted">{total.label}</span>
          <span className="font-semibold tabular-nums text-fg">{total.value}</span>
        </div>
      )}
      {footer && <div className="mt-1.5 text-[11px] leading-snug text-muted">{footer}</div>}
    </div>
  )
}
