import { useEffect, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { FIELD_BASE } from './Input'

export interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  /** Atalho "/" foca o campo (padrão true). */
  shortcut?: boolean
  autoFocus?: boolean
  size?: 'sm' | 'md'
  className?: string
  'aria-label'?: string
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && !!t.closest('input, textarea, select, [contenteditable="true"]')

export function SearchInput({
  value,
  onChange,
  placeholder = 'Buscar…',
  shortcut = true,
  autoFocus,
  size = 'md',
  className,
  'aria-label': ariaLabel,
}: SearchInputProps) {
  const ref = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)

  useEffect(() => {
    if (!shortcut) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      const el = ref.current
      if (!el || !el.getClientRects().length) return
      // com um diálogo aberto, só vale para campos dentro dele
      const dialogs = document.querySelectorAll('[aria-modal="true"]')
      if (dialogs.length && !dialogs[dialogs.length - 1].contains(el)) return
      e.preventDefault()
      el.focus()
      el.select()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shortcut])

  const sm = size === 'sm'
  return (
    <div className={cn('relative min-w-0', className)}>
      <Search
        size={sm ? 14 : 16}
        aria-hidden
        className={cn(
          'pointer-events-none absolute top-1/2 -translate-y-1/2 transition-colors',
          sm ? 'left-2.5' : 'left-3',
          focused ? 'text-primary' : 'text-subtle',
        )}
      />
      <input
        ref={ref}
        type="text"
        role="searchbox"
        value={value}
        autoFocus={autoFocus}
        aria-label={ariaLabel ?? placeholder}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          if (value) {
            e.preventDefault()
            onChange('')
          } else {
            ref.current?.blur()
          }
        }}
        className={cn(FIELD_BASE, sm ? 'h-8 pl-8 pr-8 text-[13px]' : 'h-10 pl-9 pr-10')}
      />
      {value ? (
        <button
          type="button"
          aria-label="Limpar busca"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
          className="absolute right-1.5 top-1/2 grid h-7 w-7 -translate-y-1/2 animate-fade-in place-items-center rounded-lg text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X size={14} aria-hidden />
        </button>
      ) : (
        shortcut &&
        !focused && (
          <kbd aria-hidden className="kbd pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 sm:inline-flex">
            /
          </kbd>
        )
      )}
    </div>
  )
}
