import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface SegmentedOption<V extends string | number = string> {
  value: V
  label: ReactNode
  icon?: LucideIcon
  /** Contador ao lado do rótulo. */
  count?: number
  disabled?: boolean
}

export interface SegmentedControlProps<V extends string | number = string> {
  options: SegmentedOption<V>[]
  value: V
  onChange: (value: V) => void
  size?: 'sm' | 'md'
  /** Ocupa toda a largura (opções divididas igualmente). */
  fullWidth?: boolean
  className?: string
  id?: string
  'aria-label'?: string
}

/** Grupo de opções exclusivas com indicador deslizante. */
export function SegmentedControl<V extends string | number = string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth,
  className,
  id,
  'aria-label': ariaLabel,
}: SegmentedControlProps<V>) {
  const wrap = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const activeIndex = options.findIndex((o) => o.value === value)

  useLayoutEffect(() => {
    const root = wrap.current
    const ind = pill.current
    if (!root || !ind) return
    const place = () => {
      const btn = root.querySelectorAll<HTMLElement>('[role="radio"]')[activeIndex]
      if (!btn) {
        ind.style.opacity = '0'
        return
      }
      if (first.current) ind.style.transition = 'none'
      ind.style.opacity = '1'
      ind.style.width = `${btn.offsetWidth}px`
      ind.style.transform = `translateX(${btn.offsetLeft}px)`
      if (first.current) {
        void ind.offsetWidth
        ind.style.transition = ''
        first.current = false
      }
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(root)
    return () => ro.disconnect()
  }, [activeIndex, options.length])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault()
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
    const enabled = options.map((o, i) => (o.disabled ? -1 : i)).filter((i) => i >= 0)
    if (!enabled.length) return
    const pos = enabled.indexOf(activeIndex)
    const next = enabled[(pos + dir + enabled.length) % enabled.length]
    onChange(options[next].value)
    wrap.current?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus()
  }

  const sm = size === 'sm'
  return (
    <div
      ref={wrap}
      id={id}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKey}
      className={cn(
        'relative isolate max-w-full items-center overflow-x-auto rounded-xl border border-border bg-surface-2 p-1 [scrollbar-width:none]',
        fullWidth ? 'flex w-full' : 'inline-flex',
        className,
      )}
    >
      <span
        ref={pill}
        aria-hidden
        className="absolute bottom-1 left-0 top-1 -z-10 rounded-lg bg-surface opacity-0 shadow-ac-sm ring-1 ring-border/70 transition-[transform,translate,scale,rotate,width] duration-300 ease-out-expo dark:bg-elevated"
      />
      {options.map((o, i) => {
        const active = i === activeIndex
        const Icon = o.icon
        return (
          <button
            key={String(o.value)}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active || (activeIndex < 0 && i === 0) ? 0 : -1}
            disabled={o.disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-medium outline-hidden transition-colors duration-200',
              'focus-visible:ring-2 focus-visible:ring-primary/40 disabled:pointer-events-none disabled:opacity-45',
              sm ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]',
              fullWidth && 'flex-1',
              active ? 'text-fg' : 'text-muted hover:text-fg',
            )}
          >
            {Icon && <Icon size={sm ? 13 : 15} strokeWidth={2} aria-hidden />}
            {o.label}
            {o.count !== undefined && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-[11px] font-semibold tabular-nums leading-[18px] transition-colors',
                  active ? 'bg-primary/10 text-primary-ink' : 'bg-border/70 text-muted',
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
