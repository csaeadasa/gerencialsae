import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface TabItem<K extends string = string> {
  key: K
  label: ReactNode
  icon?: LucideIcon
  count?: number | null
  disabled?: boolean
}

export interface TabsProps<K extends string = string> {
  tabs: TabItem<K>[]
  value: K
  onChange: (key: K) => void
  className?: string
  'aria-label'?: string
}

/** Abas com indicador sublinhado deslizante. */
export function Tabs<K extends string = string>({ tabs, value, onChange, className, 'aria-label': ariaLabel }: TabsProps<K>) {
  const list = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const first = useRef(true)
  const activeIndex = tabs.findIndex((t) => t.key === value)

  useLayoutEffect(() => {
    const root = list.current
    const ind = bar.current
    if (!root || !ind) return
    const place = () => {
      const btn = root.querySelectorAll<HTMLElement>('[role="tab"]')[activeIndex]
      if (!btn) {
        ind.style.opacity = '0'
        return
      }
      if (first.current) ind.style.transition = 'none'
      ind.style.opacity = '1'
      ind.style.width = `${btn.offsetWidth - 16}px`
      ind.style.transform = `translateX(${btn.offsetLeft + 8}px)`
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
  }, [activeIndex, tabs.length])

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return
    e.preventDefault()
    const enabled = tabs.map((t, i) => (t.disabled ? -1 : i)).filter((i) => i >= 0)
    if (!enabled.length) return
    const pos = enabled.indexOf(activeIndex)
    let next = enabled[0]
    if (e.key === 'End') next = enabled[enabled.length - 1]
    else if (e.key === 'ArrowRight') next = enabled[(pos + 1) % enabled.length]
    else if (e.key === 'ArrowLeft') next = enabled[(pos - 1 + enabled.length) % enabled.length]
    onChange(tabs[next].key)
    const btn = list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]
    btn?.focus()
    btn?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  return (
    <div className={cn('relative border-b border-border', className)}>
      <div
        ref={list}
        role="tablist"
        aria-label={ariaLabel}
        onKeyDown={onKey}
        className="relative -mb-px flex overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {tabs.map((t, i) => {
          const active = i === activeIndex
          const Icon = t.icon
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              tabIndex={active || (activeIndex < 0 && i === 0) ? 0 : -1}
              disabled={t.disabled}
              onClick={() => onChange(t.key)}
              className={cn(
                'group relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap px-3 pb-3 pt-2 text-sm font-medium outline-hidden transition-colors',
                'focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40 disabled:opacity-45',
                active ? 'text-fg' : 'text-muted hover:text-fg',
              )}
            >
              {Icon && (
                <Icon
                  size={16}
                  strokeWidth={1.9}
                  aria-hidden
                  className={cn('transition-colors', active ? 'text-primary' : 'text-subtle group-hover:text-muted')}
                />
              )}
              {t.label}
              {t.count !== undefined && t.count !== null && (
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[11px] font-semibold tabular-nums leading-[18px] transition-colors',
                    active ? 'bg-primary/10 text-primary-ink' : 'bg-surface-2 text-muted ring-1 ring-inset ring-border',
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          )
        })}
        <span
          ref={bar}
          aria-hidden
          className="absolute bottom-0 left-0 h-0.5 rounded-full bg-primary opacity-0 transition-[transform,translate,scale,rotate,width] duration-300 ease-out-expo"
        />
      </div>
    </div>
  )
}
