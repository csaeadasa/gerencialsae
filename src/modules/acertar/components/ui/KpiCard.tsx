import type { CSSProperties, ReactNode } from 'react'
import { Check, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { CountUp } from './CountUp'
import { Skeleton } from './Loading'
import { ProgressBar } from './Progress'
import { TONE_GLOW, TONE_SOFT, type Tone } from './tones'

export interface KpiCardProps {
  label: ReactNode
  value: number | null
  format?: (n: number) => string
  icon?: LucideIcon
  tone?: Tone
  hint?: ReactNode
  /** 0-100: mostra barra de progresso. */
  progress?: number
  loading?: boolean
  /** Torna o card clicável (ex.: filtrar a tabela). */
  onClick?: () => void
  /** Destaca o card (filtro ativo). */
  active?: boolean
  className?: string
  style?: CSSProperties
}

export function KpiCard({
  label,
  value,
  format,
  icon: Icon,
  tone = 'primary',
  hint,
  progress,
  loading,
  onClick,
  active,
  className,
  style,
}: KpiCardProps) {
  const clickable = !!onClick
  const content = (
    <>
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full blur-2xl transition-transform duration-500 ease-out group-hover:scale-125',
          TONE_GLOW[tone],
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-muted">{label}</p>
          <div className="mt-2 text-[1.75rem] font-semibold leading-none tracking-tight text-fg">
            {loading ? <Skeleton className="h-7 w-20" /> : <CountUp value={value} format={format} />}
          </div>
        </div>
        {Icon && (
          <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset', TONE_SOFT[tone])}>
            <Icon size={19} strokeWidth={1.9} aria-hidden />
          </span>
        )}
      </div>
      {progress !== undefined && (
        <ProgressBar value={loading ? 0 : progress} tone={tone === 'neutral' ? 'primary' : tone} size="xs" className="relative mt-4" />
      )}
      {hint && <div className="relative mt-3 text-xs leading-snug text-muted">{loading ? <Skeleton className="h-3 w-28" /> : hint}</div>}
      {active && (
        <span className="absolute right-3 top-3 grid h-5 w-5 animate-pop place-items-center rounded-full bg-primary text-primary-fg shadow-ac-sm">
          <Check size={12} strokeWidth={3} aria-hidden />
        </span>
      )}
    </>
  )

  const classes = cn(
    'group relative block w-full overflow-hidden rounded-2xl border bg-surface p-5 text-left shadow-ac-sm',
    'transition-[transform,translate,scale,rotate,box-shadow,border-color] duration-200 ease-out',
    active ? 'border-primary/50 ring-2 ring-primary/25' : 'border-border',
    clickable &&
      'cursor-pointer hover:-translate-y-0.5 hover:shadow-ac-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/45',
    clickable && !active && 'hover:border-primary/30',
    className,
  )

  return clickable ? (
    <button type="button" onClick={onClick} aria-pressed={active} className={classes} style={style}>
      {content}
    </button>
  ) : (
    <div className={classes} style={style}>
      {content}
    </div>
  )
}
