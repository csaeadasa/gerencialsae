import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Check, ChevronsUpDown, Plus, Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { normalize } from '../../lib/format'
import { errorMessage } from '../../lib/useFetch'
import { FIELD_BASE } from './Input'
import { Spinner } from './Loading'
import { Popover } from './Popover'

export interface ComboboxOption {
  value: string | number
  label: string
  hint?: string
}

export interface ComboboxProps {
  options: ComboboxOption[]
  value: string | number | null | undefined
  onChange: (value: string | number | null, option?: ComboboxOption) => void
  placeholder?: string
  searchPlaceholder?: string
  /** Permite criar uma opção a partir do texto digitado. */
  onCreate?: (text: string) => Promise<{ value: string | number; label: string }>
  /** Rótulo da ação de criar (padrão "Criar"). */
  createLabel?: string
  /** Mostra botão para limpar (valor → null). */
  clearable?: boolean
  disabled?: boolean
  invalid?: boolean
  emptyText?: string
  id?: string
  className?: string
  'aria-invalid'?: boolean
  'aria-describedby'?: string
}

const MAX_RENDER = 200
const same = (a: unknown, b: unknown) => a !== null && a !== undefined && String(a) === String(b)

function Highlight({ text, query }: { text: string; query: string }): ReactNode {
  if (!query) return text
  const n = normalize(text)
  const i = n.indexOf(query)
  if (i < 0 || n.length !== text.trim().toLowerCase().length) return text
  const start = text.length - text.trimStart().length + i
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded-xs bg-primary/15 px-px text-inherit">{text.slice(start, start + query.length)}</mark>
      {text.slice(start + query.length)}
    </>
  )
}

/** Seleção com busca digitável (+ "Criar 'xyz'" opcional). */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Selecione…',
  searchPlaceholder = 'Buscar…',
  onCreate,
  createLabel = 'Criar',
  clearable,
  disabled,
  invalid,
  emptyText = 'Nenhuma opção encontrada',
  id,
  className,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: ComboboxProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [extra, setExtra] = useState<ComboboxOption[]>([])
  const trigger = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const all = useMemo(
    () => [...options, ...extra.filter((e) => !options.some((o) => same(o.value, e.value)))],
    [options, extra],
  )
  const selected = all.find((o) => same(o.value, value)) ?? null
  const q = normalize(query)
  const filtered = useMemo(
    () => (q ? all.filter((o) => normalize(o.label).includes(q) || normalize(o.hint).includes(q)) : all),
    [all, q],
  )
  const exact = all.some((o) => normalize(o.label) === q)
  const showCreate = !!onCreate && !!q && !exact
  const visible = filtered.slice(0, MAX_RENDER)
  const total = visible.length + (showCreate ? 1 : 0)

  const openList = (initial = '') => {
    if (disabled) return
    setQuery(initial)
    setCreateError(null)
    const idx = initial ? 0 : Math.max(0, all.findIndex((o) => same(o.value, value)))
    setActive(idx)
    setOpen(true)
  }

  const close = (focusTrigger = true) => {
    setOpen(false)
    if (focusTrigger) trigger.current?.focus()
  }

  const pick = (opt: ComboboxOption) => {
    onChange(opt.value, opt)
    close()
  }

  const create = async () => {
    if (!onCreate || creating) return
    const text = query.trim()
    if (!text) return
    setCreating(true)
    setCreateError(null)
    try {
      const created = await onCreate(text)
      setExtra((x) => [...x, created])
      onChange(created.value, created)
      close()
    } catch (e) {
      setCreateError(errorMessage(e))
    } finally {
      setCreating(false)
    }
  }

  // mantém a opção ativa visível
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (total ? (a + 1) % total : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (total ? (a - 1 + total) % total : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (active < visible.length) {
        const opt = visible[active]
        if (opt) pick(opt)
      } else if (showCreate) void create()
    } else if (e.key === 'Tab') {
      // devolve o foco ao gatilho; o Tab continua a partir dele (a lista está num portal)
      close()
    }
  }

  const invalidState = invalid || ariaInvalid

  return (
    <div className={cn('relative', className)}>
      <button
        ref={trigger}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={invalidState || undefined}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (open ? close(false) : openList())}
        onKeyDown={(e) => {
          if (open) return
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            openList()
          } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key !== ' ') {
            e.preventDefault()
            openList(e.key)
          }
        }}
        className={cn(
          FIELD_BASE,
          'flex h-10 items-center gap-2 px-3 text-left',
          clearable && selected ? 'pr-16' : 'pr-9',
          open && 'border-primary/60 ring-[3px] ring-primary/20',
        )}
      >
        <span className={cn('min-w-0 flex-1 truncate', !selected && 'text-subtle')}>
          {selected ? selected.label : placeholder}
        </span>
        {selected?.hint && <span className="hidden shrink-0 text-xs text-subtle sm:inline">{selected.hint}</span>}
      </button>
      <ChevronsUpDown
        size={15}
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle"
      />
      {clearable && selected && !disabled && (
        <button
          type="button"
          aria-label="Limpar seleção"
          onClick={() => {
            onChange(null)
            trigger.current?.focus()
          }}
          className="absolute right-8 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-md text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
        >
          <X size={13} aria-hidden />
        </button>
      )}

      <Popover open={open} onClose={() => setOpen(false)} anchorRef={trigger} matchWidth className="min-w-[240px]">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search size={15} aria-hidden className="shrink-0 text-subtle" />
          <input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
              setCreateError(null)
            }}
            onKeyDown={onSearchKey}
            placeholder={onCreate ? `${searchPlaceholder} ou digite para criar` : searchPlaceholder}
            role="searchbox"
            aria-controls={listId}
            aria-activedescendant={total ? `${listId}-${active}` : undefined}
            className="h-10 min-w-0 flex-1 bg-transparent text-sm text-fg outline-hidden placeholder:text-subtle"
          />
          {creating && <Spinner size={14} className="text-primary" />}
        </div>
        <div ref={listRef} id={listId} role="listbox" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {visible.map((o, i) => {
            const isSel = same(o.value, value)
            return (
              <div
                key={String(o.value)}
                id={`${listId}-${i}`}
                data-index={i}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors',
                  i === active ? 'bg-surface-2 text-fg' : 'text-fg/90',
                )}
              >
                <span className="min-w-0 flex-1 truncate">
                  <Highlight text={o.label} query={q} />
                </span>
                {o.hint && <span className="shrink-0 text-xs text-subtle">{o.hint}</span>}
                <Check size={15} aria-hidden className={cn('shrink-0 text-primary', isSel ? 'opacity-100' : 'opacity-0')} />
              </div>
            )
          })}
          {filtered.length > MAX_RENDER && (
            <p className="px-2.5 py-2 text-xs text-subtle">
              Mostrando {MAX_RENDER} de {filtered.length} — refine a busca
            </p>
          )}
          {showCreate && (
            <div
              id={`${listId}-${visible.length}`}
              data-index={visible.length}
              role="option"
              aria-selected={false}
              onMouseEnter={() => setActive(visible.length)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => void create()}
              className={cn(
                'mt-0.5 flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-primary-ink transition-colors',
                active === visible.length ? 'bg-primary/10' : '',
              )}
            >
              <Plus size={15} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">
                {createLabel} <strong className="font-semibold">“{query.trim()}”</strong>
              </span>
            </div>
          )}
          {!visible.length && !showCreate && <p className="px-2.5 py-6 text-center text-sm text-muted">{emptyText}</p>}
          {createError && (
            <p role="alert" className="mx-1 mt-1 rounded-lg bg-danger/10 px-2.5 py-2 text-xs font-medium text-danger-ink">
              {createError}
            </p>
          )}
        </div>
      </Popover>
    </div>
  )
}
