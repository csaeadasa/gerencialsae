import type { ReactNode } from 'react'
import { Ban, Check, CircleCheck, CircleDashed, Minus, type LucideIcon } from 'lucide-react'
import type { StatusAuditoria, StatusEntrega } from '../../lib/api'
import { cn } from '../../lib/cn'
import { STATUS_META, TONE_SOFT, type Tone } from './tones'

export interface BadgeProps {
  tone?: Tone
  children: ReactNode
  /** Ponto colorido à esquerda. */
  dot?: boolean
  /** Ponto pulsante (estado "ao vivo"). */
  pulse?: boolean
  icon?: LucideIcon
  size?: 'sm' | 'md'
  className?: string
  title?: string
}

export function Badge({ tone = 'neutral', children, dot, pulse, icon: Icon, size = 'sm', className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-[13px]',
        TONE_SOFT[tone],
        className,
      )}
    >
      {dot && (
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          {pulse && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-60" />}
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      {Icon && <Icon size={size === 'sm' ? 13 : 14} strokeWidth={2.2} aria-hidden className="shrink-0" />}
      <span className="truncate">{children}</span>
    </span>
  )
}

export function StatusPill({
  status,
  size = 'sm',
  className,
}: {
  status: StatusEntrega | 'Não se aplica' | (string & {})
  size?: 'sm' | 'md'
  className?: string
}) {
  const meta = STATUS_META[status] ?? { tone: 'neutral' as Tone, icon: CircleDashed }
  return (
    <Badge tone={meta.tone} icon={meta.icon} size={size} className={className}>
      {status}
    </Badge>
  )
}

const AUD_META: Record<StatusAuditoria, { tone: Tone; icon?: LucideIcon; live?: boolean }> = {
  'Em execução': { tone: 'primary', live: true },
  Concluída: { tone: 'success', icon: CircleCheck },
  Cancelada: { tone: 'neutral', icon: Ban },
}

export function AuditoriaStatusBadge({ status, size = 'sm', className }: { status: StatusAuditoria; size?: 'sm' | 'md'; className?: string }) {
  const meta = AUD_META[status] ?? { tone: 'neutral' as Tone }
  return (
    <Badge tone={meta.tone} icon={meta.icon} dot={meta.live} pulse={meta.live} size={size} className={className}>
      {status}
    </Badge>
  )
}

/** Nota de certificação (Guia, Figuras 16/17): 6–7 sucesso, 4–5 info, 1–3 atenção; sem nota = "NC" (não certificada). */
export function NotaBadge({ nota, className, title }: { nota: number | null | undefined; className?: string; title?: string }) {
  const has = nota !== null && nota !== undefined
  const tone: Tone = !has ? 'neutral' : nota >= 6 ? 'success' : nota >= 4 ? 'info' : 'warning'
  return (
    <span
      title={title ?? (has ? `Certificação ${nota}` : 'NC — não certificada')}
      className={cn(
        'inline-flex h-7 min-w-[2.5rem] items-center justify-center rounded-lg px-2 text-sm font-semibold tabular-nums ring-1 ring-inset',
        TONE_SOFT[tone],
        className,
      )}
    >
      {has ? nota : 'NC'}
    </span>
  )
}

export function BoolBadge({
  value,
  trueLabel = 'Sim',
  falseLabel = 'Não',
  trueTone = 'primary',
  className,
}: {
  value: boolean | null | undefined
  trueLabel?: string
  falseLabel?: string
  trueTone?: Tone
  className?: string
}) {
  return value ? (
    <Badge tone={trueTone} icon={Check} className={className}>
      {trueLabel}
    </Badge>
  ) : (
    <Badge tone="neutral" icon={Minus} className={className}>
      {falseLabel}
    </Badge>
  )
}
