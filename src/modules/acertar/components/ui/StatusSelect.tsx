import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, CircleDashed } from 'lucide-react'
import { STATUS_ENTREGA, type StatusEntrega } from '../../lib/api'
import { cn } from '../../lib/cn'
import { Spinner } from './Loading'
import { Popover } from './Popover'
import { STATUS_META, TONE_SOFT, type Tone } from './tones'

export interface StatusSelectProps {
  value: StatusEntrega
  /** Pode ser assíncrono: mostra carregando até resolver. */
  onChange: (status: StatusEntrega) => void | Promise<unknown>
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
}

/** Pill de status clicável que abre um menu para trocar o status. */
export function StatusSelect({ value, onChange, disabled, size = 'sm', className }: StatusSelectProps) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [active, setActive] = useState(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const uid = useId()
  const meta = STATUS_META[value] ?? { tone: 'neutral' as Tone, icon: CircleDashed }
  const Icon = meta.icon

  const show = () => {
    setActive(Math.max(0, STATUS_ENTREGA.indexOf(value)))
    setOpen(true)
    requestAnimationFrame(() => list.current?.focus())
  }

  const choose = async (s: StatusEntrega) => {
    setOpen(false)
    trigger.current?.focus()
    if (s === value) return
    const r = onChange(s)
    if (r && typeof (r as Promise<unknown>).then === 'function') {
      setPending(true)
      try {
        await r
      } catch {
        /* a página trata o erro (toast) */
      } finally {
        setPending(false)
      }
    }
  }

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const n = STATUS_ENTREGA.length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (a + 1) % n)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a - 1 + n) % n)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      void choose(STATUS_ENTREGA[active])
    } else if (e.key === 'Tab') {
      setOpen(false)
      trigger.current?.focus()
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={disabled || pending}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Status: ${value}. Alterar`}
        onClick={(e) => {
          e.stopPropagation()
          if (open) setOpen(false)
          else show()
        }}
        className={cn(
          'group inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset transition-[box-shadow,filter] duration-150',
          'hover:brightness-[0.97] hover:ring-2 focus-visible:outline-hidden focus-visible:ring-2 disabled:cursor-default disabled:opacity-70 dark:hover:brightness-110',
          size === 'sm' ? 'py-0.5 pl-2 pr-1.5 text-xs' : 'py-1 pl-2.5 pr-2 text-[13px]',
          TONE_SOFT[meta.tone],
          className,
        )}
      >
        {pending ? <Spinner size={13} /> : <Icon size={13} strokeWidth={2.2} aria-hidden />}
        <span className="truncate">{value}</span>
        {!disabled && (
          <ChevronDown
            size={13}
            aria-hidden
            className={cn('opacity-60 transition-transform duration-200 group-hover:opacity-100', open && 'rotate-180')}
          />
        )}
      </button>
      <Popover open={open} onClose={() => setOpen(false)} anchorRef={trigger} width={210}>
        <div
          ref={list}
          role="listbox"
          tabIndex={-1}
          aria-label="Alterar status"
          aria-activedescendant={`${uid}-${active}`}
          onKeyDown={onKey}
          className="p-1.5 outline-hidden"
        >
          {STATUS_ENTREGA.map((s, i) => {
            const m = STATUS_META[s]
            const SIcon = m.icon
            return (
              <div
                key={s}
                id={`${uid}-${i}`}
                role="option"
                aria-selected={s === value}
                onMouseEnter={() => setActive(i)}
                onClick={(e) => {
                  e.stopPropagation()
                  void choose(s)
                }}
                className={cn(
                  'flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-fg transition-colors',
                  i === active && 'bg-surface-2',
                )}
              >
                <span className={cn('grid h-6 w-6 place-items-center rounded-md ring-1 ring-inset', TONE_SOFT[m.tone])}>
                  <SIcon size={13} strokeWidth={2.2} aria-hidden />
                </span>
                <span className="flex-1">{s}</span>
                {s === value && <Check size={15} className="text-primary" aria-hidden />}
              </div>
            )
          })}
        </div>
      </Popover>
    </>
  )
}
