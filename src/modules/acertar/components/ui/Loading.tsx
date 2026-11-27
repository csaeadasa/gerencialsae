import type { CSSProperties } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '../../lib/cn'

/** Bloco de carregamento com brilho deslizante. Defina tamanho/forma via className (ex.: "h-4 w-32"). */
export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden className={cn('skeleton animate-shimmer rounded-lg', className)} style={style} />
}

const SPIN = { sm: 14, md: 18, lg: 28 } as const

export interface SpinnerProps {
  size?: number | keyof typeof SPIN
  className?: string
  /** Texto para leitores de tela (torna o spinner um role="status"). */
  label?: string
}

export function Spinner({ size = 'md', className, label }: SpinnerProps) {
  const px = typeof size === 'number' ? size : SPIN[size]
  return (
    <LoaderCircle
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('shrink-0 animate-spin text-current', className)}
      size={px}
    />
  )
}
