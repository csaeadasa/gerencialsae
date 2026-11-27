// Nome do sistema "Acertar" como wordmark tipográfico (sem ícone).
import { cn } from '../../lib/cn'

const SIZES = {
  sm: 'text-base',
  md: 'text-xl',
  lg: 'text-3xl',
  xl: 'text-5xl sm:text-6xl',
} as const

interface Props {
  size?: keyof typeof SIZES
  /** Gradiente azul → verde Adasa no texto. */
  gradient?: boolean
  className?: string
}

export function AcertarWordmark({ size = 'md', gradient, className }: Props) {
  return (
    <span
      className={cn(
        'inline-block select-none font-bold leading-none tracking-tight',
        SIZES[size],
        gradient
          ? 'bg-linear-to-r from-primary via-primary to-accent bg-clip-text pb-[0.08em] text-transparent'
          : 'text-fg',
        className,
      )}
    >
      Acertar
    </span>
  )
}
