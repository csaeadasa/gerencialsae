import { useEffect, useRef, useState } from 'react'
import { cn, prefersReducedMotion } from '../../lib/cn'
import { fmtInt } from '../../lib/format'

export interface CountUpProps {
  value: number | null | undefined
  format?: (n: number) => string
  /** Duração em ms (padrão 900). */
  duration?: number
  className?: string
}

/** Número que "conta" até o valor (anima também a partir do valor anterior). */
export function CountUp({ value, format = fmtInt, duration = 900, className }: CountUpProps) {
  const [reduced] = useState(prefersReducedMotion)
  const [display, setDisplay] = useState(0)
  const current = useRef(0)

  useEffect(() => {
    if (reduced || value === null || value === undefined || !Number.isFinite(value)) return
    const from = current.current
    const to = value
    if (from === to) return
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const v = t >= 1 ? to : from + (to - from) * eased
      current.current = v
      setDisplay(v)
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration, reduced])

  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={cn('tabular-nums', className)}>—</span>
  }
  const shown = reduced ? value : Number.isInteger(value) ? Math.round(display) : display
  return (
    <span className={cn('tabular-nums', className)}>
      <span aria-hidden>{format(shown)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  )
}
