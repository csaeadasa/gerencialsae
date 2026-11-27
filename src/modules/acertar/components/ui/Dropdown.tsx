import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { focusTarget } from '../../lib/overlay'
import { Popover } from './Popover'

export interface DropdownItem {
  label: ReactNode
  icon?: LucideIcon
  onClick: () => void
  danger?: boolean
  disabled?: boolean
  /** Texto à direita (atalho, contagem). */
  hint?: ReactNode
  /** Linha separadora antes do item. */
  separator?: boolean
}

export interface DropdownProps {
  /** Gatilho (normalmente um Button/IconButton). */
  trigger: ReactNode
  /** Itens de menu, ou conteúdo livre. */
  items: DropdownItem[] | ReactNode
  align?: 'start' | 'end'
  /** Cabeçalho acima dos itens (ex.: dados do usuário). */
  header?: ReactNode
  width?: number
  className?: string
  label?: string
}

const ITEM_SEL = '[role="menuitem"]:not([disabled])'

export function Dropdown({ trigger, items, align = 'end', header, width = 232, className, label }: DropdownProps) {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLSpanElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const isMenu = Array.isArray(items)

  useEffect(() => {
    if (!open || !isMenu) return
    const raf = requestAnimationFrame(() => menu.current?.querySelector<HTMLElement>(ITEM_SEL)?.focus())
    return () => cancelAnimationFrame(raf)
  }, [open, isMenu])

  const focusTrigger = () => focusTarget(anchor.current)

  const onMenuKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = Array.from(menu.current?.querySelectorAll<HTMLElement>(ITEM_SEL) ?? [])
    if (!list.length) return
    const i = list.indexOf(document.activeElement as HTMLElement)
    let next = -1
    if (e.key === 'ArrowDown') next = (i + 1) % list.length
    else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = list.length - 1
    else if (e.key === 'Tab') {
      // fecha e devolve o foco ao gatilho; o Tab segue dali (o menu fica num portal no fim do <body>)
      setOpen(false)
      focusTrigger()
      return
    }
    if (next >= 0) {
      e.preventDefault()
      list[next].focus()
    }
  }

  const triggerEl = isValidElement(trigger)
    ? cloneElement(trigger as ReactElement<Record<string, unknown>>, {
        'aria-haspopup': isMenu ? 'menu' : 'dialog',
        'aria-expanded': open,
        'aria-controls': open ? menuId : undefined,
      })
    : trigger

  return (
    <>
      <span
        ref={anchor}
        className={cn('inline-flex', className)}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
          }
        }}
      >
        {triggerEl}
      </span>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={anchor}
        align={align}
        width={width}
        panelRef={menu}
        id={menuId}
        role={isMenu ? 'menu' : undefined}
        aria-label={label}
      >
        {header && <div className="border-b border-border px-3.5 py-3">{header}</div>}
        {isMenu ? (
          <div className="overflow-y-auto p-1.5" onKeyDown={onMenuKey}>
            {(items as DropdownItem[]).map((it, i) => {
              const Icon = it.icon
              return (
                <div key={i}>
                  {it.separator && i > 0 && <div role="separator" className="-mx-1.5 my-1.5 h-px bg-border" />}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={it.disabled}
                    onClick={() => {
                      setOpen(false)
                      focusTrigger()
                      it.onClick()
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm outline-hidden transition-colors',
                      'disabled:pointer-events-none disabled:opacity-45',
                      it.danger
                        ? 'text-danger-ink hover:bg-danger/10 focus-visible:bg-danger/10'
                        : 'text-fg hover:bg-surface-2 focus-visible:bg-surface-2',
                    )}
                  >
                    {Icon && <Icon size={16} strokeWidth={1.9} aria-hidden className={it.danger ? '' : 'text-muted'} />}
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    {it.hint && <span className="shrink-0 text-xs text-subtle">{it.hint}</span>}
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          items
        )}
      </Popover>
    </>
  )
}
