import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Check, ChevronsUpDown, FolderKanban, RefreshCw, Search } from 'lucide-react'
import type { Auditoria } from '../../lib/api'
import { useAuditoria } from '../../lib/auditoria'
import { cn } from '../../lib/cn'
import { normalize } from '../../lib/format'
import { AuditoriaStatusBadge } from '../ui/Badge'
import { Button } from '../ui/Button'
import { Skeleton } from '../ui/Loading'
import { Popover } from '../ui/Popover'
import { ProgressBar, ProgressRing } from '../ui/Progress'

const titulo = (a: Auditoria) => `${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano}`

/** Seletor global da auditoria (topbar). */
export function AuditoriaSwitcher() {
  const { auditorias, selected, setSelectedId, loading, error, reload, refreshing } = useAuditoria()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const trigger = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const listId = useId()

  const filtered = useMemo(() => {
    const tokens = normalize(q).split(/\s+/).filter(Boolean)
    if (!tokens.length) return auditorias
    return auditorias.filter((a) => {
      const h = normalize(`${titulo(a)} ${a.prestadora} ${a.agencia_sigla} ${a.agencia} ${a.status}`)
      return tokens.every((t) => h.includes(t))
    })
  }, [auditorias, q])

  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const show = () => {
    setQ('')
    setActive(Math.max(0, auditorias.findIndex((a) => a.id === selected?.id)))
    setOpen(true)
  }

  const choose = (a: Auditoria) => {
    setSelectedId(a.id)
    setOpen(false)
    trigger.current?.focus()
  }

  const manage = () => {
    setOpen(false)
    navigate('/painel')
  }

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return
    const n = filtered.length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (n ? (a + 1) % n : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (n ? (a - 1 + n) % n : 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const a = filtered[active]
      if (a) choose(a)
    } else if (e.key === 'Tab' && e.shiftKey) {
      // Shift+Tab sai do painel de volta ao gatilho (Tab simples segue para "Gerenciar auditorias")
      e.preventDefault()
      setOpen(false)
      trigger.current?.focus()
    }
  }

  // Tab no último item do painel: fecha e continua a navegação a partir do gatilho
  const onLastKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Tab' && !e.shiftKey) {
      setOpen(false)
      trigger.current?.focus()
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={selected ? `Auditoria: ${titulo(selected)}. Trocar` : 'Selecionar auditoria'}
        onClick={() => (open ? setOpen(false) : show())}
        className={cn(
          'group flex h-10 min-w-0 items-center gap-2.5 rounded-xl border border-border bg-surface/80 py-1 pl-1.5 pr-2 text-left shadow-ac-xs outline-hidden',
          'transition-[border-color,background-color,box-shadow] duration-150 hover:border-primary/40 hover:bg-surface focus-visible:ring-2 focus-visible:ring-primary/45',
          open && 'border-primary/50 ring-[3px] ring-primary/15',
        )}
      >
        {loading ? (
          <Skeleton className="h-[30px] w-[30px] rounded-full" />
        ) : (
          <ProgressRing value={selected?.progresso ?? 0} size={30} stroke={3} tone="auto" label={null} />
        )}
        <span className="text-[13px] font-semibold tabular-nums text-fg sm:hidden">{selected?.ano ?? '—'}</span>
        <span className="hidden min-w-0 leading-tight sm:block">
          <span className="block max-w-[15rem] truncate text-[13px] font-semibold text-fg xl:max-w-[18rem]">
            {selected ? `${selected.prestadora_sigla} · ${selected.municipio}/${selected.uf}` : loading ? 'Carregando…' : 'Selecionar auditoria'}
          </span>
          <span className="block truncate text-2xs text-muted">
            {selected ? `Auditoria ${selected.ano} · ${selected.progresso}% entregue` : error ? 'Erro ao carregar' : 'Nenhuma selecionada'}
          </span>
        </span>
        <ChevronsUpDown size={15} aria-hidden className="shrink-0 text-subtle transition-colors group-hover:text-muted" />
      </button>

      <Popover open={open} onClose={() => setOpen(false)} anchorRef={trigger} align="end" width={400} className="max-w-[calc(100vw-16px)]">
        <div className="flex items-center gap-2 border-b border-border px-3">
          <Search size={15} aria-hidden className="shrink-0 text-subtle" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKey}
            role="searchbox"
            aria-controls={listId}
            aria-activedescendant={filtered.length ? `${listId}-${active}` : undefined}
            placeholder="Buscar prestadora, município, ano…"
            className="h-11 min-w-0 flex-1 bg-transparent text-sm text-fg outline-hidden placeholder:text-subtle"
          />
          {refreshing && <RefreshCw size={14} aria-hidden className="animate-spin text-subtle" />}
        </div>

        <div ref={listRef} id={listId} role="listbox" aria-label="Auditorias" className="min-h-0 flex-1 overflow-y-auto p-1.5">
          {loading ? (
            <div className="space-y-1 p-1">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 rounded-lg" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-3 px-4 py-6 text-center">
              <p className="text-sm text-danger-ink">{error}</p>
              <Button size="sm" variant="outline" icon={RefreshCw} onClick={() => void reload()}>
                Tentar novamente
              </Button>
            </div>
          ) : !filtered.length ? (
            <p className="px-3 py-8 text-center text-sm text-muted">
              {auditorias.length ? 'Nenhuma auditoria encontrada.' : 'Nenhuma auditoria cadastrada ainda.'}
            </p>
          ) : (
            filtered.map((a, i) => {
              const isSel = a.id === selected?.id
              return (
                <div
                  key={a.id}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={isSel}
                  title={`${a.prestadora} — ${a.agencia}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(a)}
                  className={cn(
                    'flex cursor-pointer items-start gap-3 rounded-lg px-2.5 py-2.5 transition-colors',
                    i === active && 'bg-surface-2',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 grid h-9 w-12 shrink-0 place-items-center rounded-lg text-xs font-semibold tabular-nums ring-1 ring-inset transition-colors',
                      isSel ? 'bg-primary text-primary-fg ring-primary' : 'bg-surface-2 text-muted ring-border',
                    )}
                  >
                    {a.ano}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-fg">{titulo(a)}</span>
                      {isSel && <Check size={15} aria-hidden className="ml-auto shrink-0 text-primary" />}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <AuditoriaStatusBadge status={a.status} />
                      <ProgressBar value={a.progresso} size="xs" tone="auto" className="flex-1" label={`Progresso ${a.progresso}%`} />
                      <span className="w-9 text-right text-2xs font-medium tabular-nums text-muted">{a.progresso}%</span>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="border-t border-border p-1.5">
          <button
            type="button"
            onClick={manage}
            onKeyDown={onLastKey}
            className="group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-fg outline-hidden transition-colors hover:bg-surface-2 focus-visible:bg-surface-2"
          >
            <FolderKanban size={16} aria-hidden className="text-muted" />
            Gerenciar auditorias
            <ArrowRight size={15} aria-hidden className="ml-auto text-subtle transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>
      </Popover>
    </>
  )
}
