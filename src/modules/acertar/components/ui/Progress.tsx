import type { CSSProperties, ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { fmtPct } from '../../lib/format'
import { TONE_SOLID, TONE_STROKE, progressTone, type Tone } from './tones'

const clamp = (v: number | null | undefined) => Math.min(100, Math.max(0, Number.isFinite(v as number) ? (v as number) : 0))

const BAR_H = { xs: 'h-1', sm: 'h-1.5', md: 'h-2.5' } as const

export interface ProgressBarProps {
  /** 0-100 */
  value: number | null | undefined
  tone?: Tone | 'auto'
  size?: keyof typeof BAR_H
  showLabel?: boolean
  className?: string
  /** Rótulo acessível. */
  label?: string
}

export function ProgressBar({ value, tone = 'primary', size = 'sm', showLabel, className, label }: ProgressBarProps) {
  const v = clamp(value)
  const t = tone === 'auto' ? progressTone(v) : tone
  return (
    <div className={cn('flex min-w-0 items-center gap-2.5', className)}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={Math.round(v)}
        aria-valuemin={0}
        aria-valuemax={100}
        className={cn('relative min-w-0 flex-1 overflow-hidden rounded-full bg-border/60', BAR_H[size])}
      >
        <div
          className={cn(
            'h-full origin-left animate-grow-x rounded-full transition-[width] duration-700 ease-out-expo',
            TONE_SOLID[t],
          )}
          style={{ width: `${v}%` }}
        />
      </div>
      {showLabel && (
        <span className="w-10 shrink-0 text-right text-xs font-medium tabular-nums text-muted">{fmtPct(v)}</span>
      )}
    </div>
  )
}

export interface ProgressRingProps {
  value: number | null | undefined
  /** Diâmetro em px (padrão 44). */
  size?: number
  stroke?: number
  tone?: Tone | 'auto'
  /** Conteúdo central; padrão "NN%". `null` oculta. */
  label?: ReactNode
  className?: string
}

export function ProgressRing({ value, size = 44, stroke = 4, tone = 'primary', label, className }: ProgressRingProps) {
  const v = clamp(value)
  const t = tone === 'auto' ? progressTone(v) : tone
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c * (1 - v / 100)
  return (
    <div
      role="progressbar"
      aria-valuenow={Math.round(v)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn('relative inline-grid shrink-0 place-items-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-border/70" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className={cn('ring-in transition-[stroke-dashoffset] duration-700 ease-out-expo', TONE_STROKE[t])}
          style={{ '--ring-c': c } as CSSProperties}
        />
      </svg>
      {label !== null && (
        <span
          className="absolute font-semibold tabular-nums text-fg"
          style={{ fontSize: Math.max(9, Math.round(size * 0.25)) }}
        >
          {label ?? `${Math.round(v)}%`}
        </span>
      )}
    </div>
  )
}
