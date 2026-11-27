import { useLayoutEffect, useRef, useState } from 'react'

/** Largura atual de um elemento (ResizeObserver) — para adaptar rótulos de gráficos ao espaço. */
export function useWidth<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

/** Escala inteira "redonda" (passos 1, 2, 5 × 10ⁿ) com até ~`ticks` divisões: { max, ticks }. */
export function niceScale(value: number, ticks = 4): { max: number; ticks: number[] } {
  const v = Number.isFinite(value) && value > 0 ? value : 1
  const raw = v / ticks
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag)
  const max = Math.ceil(v / step) * step
  return { max, ticks: Array.from({ length: max / step + 1 }, (_, i) => i * step) }
}
