import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { portalRoot } from '../../lib/portal'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown, Download, SearchX, X } from 'lucide-react'
import { cn, prefersReducedMotion } from '../../lib/cn'
import { fmtInt, normalize, pluralize } from '../../lib/format'
import { exportCsv } from '../../lib/importer'
import { getStickyTop } from '../../lib/layout'
import { useDebounced } from '../../lib/useDebounced'
import { Button, IconButton } from './Button'
import { EmptyState, ErrorState } from './Feedback'
import { Checkbox } from './Input'
import { Skeleton } from './Loading'
import { SearchInput } from './SearchInput'

type CellValue = string | number | boolean | null | undefined

export interface Column<T> {
  key: string
  header: string
  render?: (row: T) => ReactNode
  /** Valor para ordenar/buscar/exportar (padrão: row[key]). */
  value?: (row: T) => CellValue
  sortable?: boolean
  searchable?: boolean
  align?: 'left' | 'center' | 'right'
  /** Largura CSS (ex.: "120px"). */
  width?: string
  className?: string
  hideBelow?: 'sm' | 'md' | 'lg' | 'xl'
  /** false exclui a coluna do CSV exportado. */
  exportable?: boolean
}

export interface DataTableProps<T> {
  rows: T[] | null | undefined
  columns: Column<T>[]
  rowKey: (row: T) => string | number
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  search?: boolean
  searchPlaceholder?: string
  /** Filtros extras na barra (SegmentedControl, Select…). */
  filters?: ReactNode
  /** Botões extras à direita da barra. */
  toolbarActions?: ReactNode
  selectable?: boolean
  bulkActions?: (selected: T[], clear: () => void) => ReactNode
  rowActions?: (row: T) => ReactNode
  onRowClick?: (row: T) => void
  /** Conteúdo quando não há linhas (padrão: EmptyState genérico). */
  empty?: ReactNode
  /** Padrão 25; 0 = sem paginação. */
  pageSize?: number
  initialSort?: { key: string; dir: 'asc' | 'desc' }
  dense?: boolean
  /** Linha a destacar (pisca e fica visível) — use após criar/editar. */
  highlightId?: string | number | null
  /** Mostra "Exportar" (CSV das linhas filtradas, na ordem atual). */
  exportName?: string
  caption?: string
  /** Cabeçalho fixo ao rolar a página (padrão true). */
  stickyHeader?: boolean
  className?: string
}

const HIDE: Record<NonNullable<Column<unknown>['hideBelow']>, string> = {
  sm: 'hidden sm:table-cell',
  md: 'hidden md:table-cell',
  lg: 'hidden lg:table-cell',
  xl: 'hidden xl:table-cell',
}
const ALIGN = { left: 'text-left', center: 'text-center', right: 'text-right' } as const

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })

function compareValues(a: CellValue, b: CellValue): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  if (typeof a === 'boolean' && typeof b === 'boolean') return Number(a) - Number(b)
  return collator.compare(String(a), String(b))
}

const isEmpty = (v: CellValue) => v === null || v === undefined || v === ''

function searchText(v: CellValue): string {
  if (typeof v === 'boolean') return v ? 'sim' : 'nao'
  // números: acha tanto "83.5" quanto "83,5" / "1.234"
  if (typeof v === 'number') return `${v} ${v.toLocaleString('pt-BR')}`
  return normalize(v)
}

/** Assinatura do conteúdo de uma linha (detecta que a linha destacada mudou após recarregar). */
function rowSignature(row: unknown): string | null {
  try {
    return row === undefined ? null : JSON.stringify(row)
  } catch {
    return null
  }
}

/** Páginas com reticências: [0, '…', 4, 5, 6, '…', 19]. */
function pageList(cur: number, count: number): (number | '…')[] {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i)
  const out: (number | '…')[] = [0]
  const start = Math.max(1, cur - 1)
  const end = Math.min(count - 2, cur + 1)
  if (start > 1) out.push('…')
  for (let i = start; i <= end; i++) out.push(i)
  if (end < count - 2) out.push('…')
  out.push(count - 1)
  return out
}

const INTERACTIVE = 'button, a, input, select, textarea, label, [role="menuitem"], [role="option"], [data-no-row-click]'

export function DataTable<T>({
  rows,
  columns,
  rowKey,
  loading,
  error,
  onRetry,
  search = true,
  searchPlaceholder = 'Buscar…',
  filters,
  toolbarActions,
  selectable,
  bulkActions,
  rowActions,
  onRowClick,
  empty,
  pageSize = 25,
  initialSort,
  dense,
  highlightId,
  exportName,
  caption,
  stickyHeader = true,
  className,
}: DataTableProps<T>) {
  const [query, setQuery] = useState('')
  const dq = useDebounced(query, 120)
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(initialSort ?? null)
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState<Set<string | number>>(() => new Set())
  const wrapRef = useRef<HTMLDivElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const headRef = useRef<HTMLTableSectionElement>(null)
  const bodyRef = useRef<HTMLTableSectionElement>(null)

  const data = useMemo(() => rows ?? [], [rows])
  const getVal = (row: T, col: Column<T>): CellValue =>
    col.value ? col.value(row) : ((row as Record<string, unknown>)[col.key] as CellValue)

  // índice de busca (sem acento/caixa) por linha
  const haystack = useMemo(() => {
    const cols = columns.filter((c) => c.searchable !== false)
    const map = new Map<T, string>()
    for (const row of data) {
      map.set(
        row,
        cols
          .map((c) => searchText(c.value ? c.value(row) : ((row as Record<string, unknown>)[c.key] as CellValue)))
          .join(' \u0001 '),
      )
    }
    return map
  }, [data, columns])

  const filtered = useMemo(() => {
    const tokens = normalize(dq).split(/\s+/).filter(Boolean)
    if (!tokens.length) return data
    return data.filter((row) => {
      const h = haystack.get(row) ?? ''
      return tokens.every((t) => h.includes(t))
    })
  }, [data, dq, haystack])

  const sorted = useMemo(() => {
    if (!sort) return filtered
    const col = columns.find((c) => c.key === sort.key)
    if (!col) return filtered
    const mul = sort.dir === 'asc' ? 1 : -1
    const val = (r: T) => (col.value ? col.value(r) : ((r as Record<string, unknown>)[col.key] as CellValue))
    return [...filtered].sort((a, b) => {
      const va = val(a)
      const vb = val(b)
      if (isEmpty(va) && isEmpty(vb)) return 0
      if (isEmpty(va)) return 1
      if (isEmpty(vb)) return -1
      return compareValues(va, vb) * mul
    })
  }, [filtered, sort, columns])

  const paged = pageSize > 0
  const pageCount = paged ? Math.max(1, Math.ceil(sorted.length / pageSize)) : 1
  const safePage = Math.min(page, pageCount - 1)

  // destaque: vai para a página da linha (ajuste de estado durante a renderização).
  // "armed" = destaque recente (desarma após alguns segundos, para recargas futuras não pularem de página).
  // Rearma se, após recarregar, o CONTEÚDO da linha destacada mudou (ex.: editar a mesma linha de novo).
  const [hl, setHl] = useState<{ id: typeof highlightId; rows: typeof rows; armed: boolean; sig: string | null }>({
    id: highlightId,
    rows,
    armed: false,
    sig: null,
  })
  if (hl.id !== highlightId || hl.rows !== rows) {
    const hasId = highlightId !== null && highlightId !== undefined
    const sig = hasId ? rowSignature(data.find((r) => rowKey(r) === highlightId)) : null
    const armed =
      hl.id !== highlightId ? hasId : hl.armed || (sig !== null && hl.sig !== null && sig !== hl.sig)
    setHl({ id: highlightId, rows, armed, sig })
    if (armed && paged) {
      const idx = sorted.findIndex((r) => rowKey(r) === highlightId)
      if (idx >= 0) setPage(Math.floor(idx / pageSize))
    }
  }
  useEffect(() => {
    if (!hl.armed) return
    const t = setTimeout(() => setHl((h) => ({ ...h, armed: false })), 5000)
    return () => clearTimeout(t)
  }, [hl.armed, hl.id])

  const pageRows = paged ? sorted.slice(safePage * pageSize, safePage * pageSize + pageSize) : sorted

  // pisca a linha destacada e garante que esteja visível
  useEffect(() => {
    if (highlightId === null || highlightId === undefined || !hl.armed) return
    const el = bodyRef.current?.querySelector<HTMLElement>(`tr[data-key="${CSS.escape(String(highlightId))}"]`)
    if (!el) return
    el.classList.remove('row-flash')
    void el.offsetWidth
    el.classList.add('row-flash')
    // só o fim do "row-flash" (o fade-in de entrada da própria linha também dispara animationend)
    const done = (e: AnimationEvent) => {
      if (e.animationName !== 'row-flash') return
      el.classList.remove('row-flash')
      el.removeEventListener('animationend', done)
    }
    el.addEventListener('animationend', done)
    const r = el.getBoundingClientRect()
    if (r.top < getStickyTop() + 16 || r.bottom > window.innerHeight - 16) {
      el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
    return () => el.removeEventListener('animationend', done)
  }, [highlightId, rows, safePage, hl.armed])

  // cabeçalho "grudado" no topo da janela (abaixo de barras fixas do sistema) mesmo com rolagem horizontal no card
  useEffect(() => {
    const wrap = wrapRef.current
    const head = headRef.current
    if (!stickyHeader || !wrap || !head || wrap.closest('[role="dialog"]')) return
    let raf = 0
    const update = () => {
      raf = 0
      const top = getStickyTop()
      const r = wrap.getBoundingClientRect()
      const max = Math.max(0, r.height - head.offsetHeight - 48)
      const y = Math.min(Math.max(top - r.top, 0), max)
      head.style.transform = y > 0 ? `translate3d(0, ${y}px, 0)` : ''
      head.dataset.stuck = y > 0 ? 'true' : 'false'
    }
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [stickyHeader])

  // seleção
  const selectedRows = useMemo(() => data.filter((r) => selected.has(rowKey(r))), [data, selected, rowKey])
  const pageKeys = pageRows.map(rowKey)
  const pageAll = pageKeys.length > 0 && pageKeys.every((k) => selected.has(k))
  const pageSome = !pageAll && pageKeys.some((k) => selected.has(k))
  const allFilteredSelected = filtered.length > 0 && filtered.every((r) => selected.has(rowKey(r)))
  const clear = () => setSelected(new Set())
  const toggleRow = (k: string | number) =>
    setSelected((s) => {
      const n = new Set(s)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })
  const togglePage = () =>
    setSelected((s) => {
      const n = new Set(s)
      if (pageAll) pageKeys.forEach((k) => n.delete(k))
      else pageKeys.forEach((k) => n.add(k))
      return n
    })

  const onSort = (key: string) => {
    setPage(0)
    setSort((s) => (!s || s.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null))
  }

  const goPage = (p: number) => {
    setPage(p)
    const card = cardRef.current
    if (card && card.getBoundingClientRect().top < getStickyTop()) {
      card.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    }
  }

  const doExport = () => {
    const cols = columns.filter((c) => c.exportable !== false && c.header)
    exportCsv(
      exportName ?? 'dados',
      cols.map((c) => ({ header: c.header, value: (r: T) => getVal(r, c) })),
      sorted,
    )
  }

  const onRowClickEvt = (row: T) => (e: MouseEvent<HTMLTableRowElement>) => {
    const t = e.target as HTMLElement
    if (!e.currentTarget.contains(t) || t.closest(INTERACTIVE)) return
    if (window.getSelection()?.toString()) return
    onRowClick?.(row)
  }
  const onRowKey = (row: T) => (e: KeyboardEvent<HTMLTableRowElement>) => {
    if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      onRowClick?.(row)
    }
  }

  const colCount = columns.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0)
  const showToolbar = search || filters || toolbarActions || exportName
  const cellPad = dense ? 'px-3 py-2' : 'px-4 py-3'
  const filteredActive = filtered.length !== data.length

  let bodyContent: ReactNode
  if (loading) {
    bodyContent = Array.from({ length: 6 }, (_, i) => (
      <tr key={`sk-${i}`}>
        {selectable && (
          <td className={cn(cellPad, 'border-b border-border/60')}>
            <Skeleton className="h-4 w-4 rounded" />
          </td>
        )}
        {columns.map((c, j) => (
          <td key={c.key} className={cn(cellPad, 'border-b border-border/60', c.hideBelow && HIDE[c.hideBelow])}>
            <Skeleton className="h-4" style={{ width: `${45 + ((i * 7 + j * 13) % 45)}%`, animationDelay: `${i * 80}ms` }} />
          </td>
        ))}
        {rowActions && (
          <td className={cn(cellPad, 'border-b border-border/60')}>
            <Skeleton className="ml-auto h-7 w-16" />
          </td>
        )}
      </tr>
    ))
  } else if (error) {
    bodyContent = (
      <tr>
        <td colSpan={colCount}>
          <ErrorState message={error} onRetry={onRetry} compact />
        </td>
      </tr>
    )
  } else if (!data.length) {
    bodyContent = (
      <tr>
        <td colSpan={colCount}>{empty ?? <EmptyState title="Nenhum registro" description="Ainda não há dados aqui." compact />}</td>
      </tr>
    )
  } else if (!sorted.length) {
    bodyContent = (
      <tr>
        <td colSpan={colCount}>
          <EmptyState
            icon={SearchX}
            compact
            title="Nenhum resultado"
            description={dq ? `Nada encontrado para “${dq}”.` : 'Nenhuma linha corresponde aos filtros.'}
            action={
              dq ? (
                <Button variant="outline" size="sm" icon={X} onClick={() => setQuery('')}>
                  Limpar busca
                </Button>
              ) : undefined
            }
          />
        </td>
      </tr>
    )
  } else {
    bodyContent = pageRows.map((row, i) => {
      const k = rowKey(row)
      const isSel = selected.has(k)
      return (
        <tr
          key={k}
          data-key={String(k)}
          tabIndex={onRowClick ? 0 : undefined}
          onClick={onRowClick ? onRowClickEvt(row) : undefined}
          onKeyDown={onRowClick ? onRowKey(row) : undefined}
          className={cn(
            'group/row animate-fade-in transition-colors [&:last-child>td]:border-b-0',
            onRowClick && 'cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40',
            isSel ? 'bg-primary/[0.06]' : 'hover:bg-surface-2/70',
          )}
          style={{ animationDelay: `${Math.min(i * 18, 280)}ms` }}
        >
          {selectable && (
            <td className={cn(cellPad, 'w-10 border-b border-border/60 pr-0')}>
              <Checkbox checked={isSel} onChange={() => toggleRow(k)} aria-label="Selecionar linha" />
            </td>
          )}
          {columns.map((c) => (
            <td
              key={c.key}
              className={cn(
                cellPad,
                'border-b border-border/60 align-middle text-fg',
                ALIGN[c.align ?? 'left'],
                c.hideBelow && HIDE[c.hideBelow],
                c.className,
              )}
            >
              {c.render ? c.render(row) : formatCell(getVal(row, c))}
            </td>
          ))}
          {rowActions && (
            <td className={cn(dense ? 'px-2 py-1.5' : 'px-2 py-2', 'w-px whitespace-nowrap border-b border-border/60 text-right')}>
              <div className="flex items-center justify-end gap-0.5 opacity-80 transition-opacity group-hover/row:opacity-100 group-focus-within/row:opacity-100">
                {rowActions(row)}
              </div>
            </td>
          )}
        </tr>
      )
    })
  }

  const from = sorted.length ? safePage * (paged ? pageSize : 0) + 1 : 0
  const to = paged ? Math.min(sorted.length, (safePage + 1) * pageSize) : sorted.length

  return (
    <div ref={cardRef} className={cn('min-w-0 rounded-2xl border border-border bg-surface shadow-ac-sm', className)}>
      {showToolbar && (
        <div className="flex flex-col gap-3 border-b border-border p-3 sm:px-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {search && (
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v)
                  setPage(0)
                }}
                placeholder={searchPlaceholder}
                className="w-full sm:w-72"
              />
            )}
            {filters}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {!loading && !error && (
              <span className="mr-1 text-xs tabular-nums text-muted" aria-live="polite">
                {filteredActive ? `${fmtInt(filtered.length)} de ${fmtInt(data.length)}` : pluralize(data.length, 'registro')}
              </span>
            )}
            {toolbarActions}
            {exportName && (
              <Button variant="outline" size="sm" icon={Download} onClick={doExport} disabled={loading || !sorted.length}>
                Exportar
              </Button>
            )}
          </div>
        </div>
      )}

      <div ref={wrapRef} className="relative overflow-x-auto overscroll-x-contain">
        <table className="w-full border-separate border-spacing-0 text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead ref={headRef} className="group/head relative z-10">
            <tr>
              {selectable && (
                <th scope="col" className={cn('w-10 border-b border-border bg-surface-2 pr-0', dense ? 'px-3 py-2' : 'px-4 py-2.5')}>
                  <Checkbox
                    checked={pageAll}
                    indeterminate={pageSome}
                    onChange={togglePage}
                    disabled={!pageRows.length || !!loading}
                    aria-label="Selecionar linhas da página"
                  />
                </th>
              )}
              {columns.map((c) => {
                const canSort = c.sortable !== false
                const dir = sort?.key === c.key ? sort.dir : null
                const SortIcon = dir === 'asc' ? ArrowUp : dir === 'desc' ? ArrowDown : ChevronsUpDown
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                    style={c.width ? { width: c.width } : undefined}
                    className={cn(
                      'whitespace-nowrap border-b border-border bg-surface-2 text-[12.5px] font-medium text-muted',
                      'transition-shadow group-data-[stuck=true]/head:shadow-[0_6px_12px_-8px_rgb(var(--shadow)/0.25)]',
                      dense ? 'px-3 py-2' : 'px-4 py-2.5',
                      ALIGN[c.align ?? 'left'],
                      c.hideBelow && HIDE[c.hideBelow],
                    )}
                  >
                    {canSort ? (
                      <button
                        type="button"
                        onClick={() => onSort(c.key)}
                        className={cn(
                          'group/sort -mx-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 outline-hidden transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/40',
                          dir && 'text-fg',
                          c.align === 'right' && 'flex-row-reverse',
                        )}
                      >
                        {c.header}
                        <SortIcon
                          size={13}
                          aria-hidden
                          className={cn(
                            'shrink-0 transition-opacity',
                            dir ? 'text-primary' : 'opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60',
                          )}
                        />
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                )
              })}
              {rowActions && (
                <th scope="col" className="w-px border-b border-border bg-surface-2 px-2 py-2.5">
                  <span className="sr-only">Ações</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody ref={bodyRef}>{bodyContent}</tbody>
        </table>
      </div>

      {paged && !loading && !error && sorted.length > pageSize && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-border px-4 py-3 sm:flex-row">
          <span className="text-xs tabular-nums text-muted">
            Mostrando <span className="font-medium text-fg">{fmtInt(from)}–{fmtInt(to)}</span> de{' '}
            <span className="font-medium text-fg">{fmtInt(sorted.length)}</span>
          </span>
          <nav aria-label="Paginação" className="flex items-center gap-1">
            <IconButton icon={ChevronLeft} label="Página anterior" size="sm" disabled={safePage === 0} onClick={() => goPage(safePage - 1)} />
            {pageList(safePage, pageCount).map((p, i) =>
              p === '…' ? (
                <span key={`e${i}`} className="w-6 text-center text-xs text-subtle">
                  …
                </span>
              ) : (
                <button
                  key={p}
                  type="button"
                  aria-current={p === safePage ? 'page' : undefined}
                  onClick={() => goPage(p)}
                  className={cn(
                    'h-8 min-w-8 rounded-lg px-2 text-xs font-medium tabular-nums outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-primary/40',
                    p === safePage ? 'bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/20' : 'text-muted hover:bg-surface-2 hover:text-fg',
                  )}
                >
                  {p + 1}
                </button>
              ),
            )}
            <IconButton
              icon={ChevronRight}
              label="Próxima página"
              size="sm"
              disabled={safePage >= pageCount - 1}
              onClick={() => goPage(safePage + 1)}
            />
          </nav>
        </div>
      )}

      {selectable &&
        selectedRows.length > 0 &&
        createPortal(
          <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 pl-[calc(var(--sidebar-w,0px)+0.75rem)]">
            <div
              role="region"
              aria-label="Ações em lote"
              className="pointer-events-auto flex max-w-full animate-fade-up flex-wrap items-center gap-2 rounded-2xl border border-border bg-elevated/95 py-2 pl-3 pr-2 shadow-ac-xl backdrop-blur-xl"
            >
              <span className="flex items-center gap-2 pr-1 text-sm font-medium text-fg">
                <span key={selectedRows.length} className="grid h-6 min-w-6 animate-pop place-items-center rounded-full bg-primary px-1.5 text-xs font-semibold tabular-nums text-primary-fg">
                  {selectedRows.length}
                </span>
                {pluralize(selectedRows.length, 'selecionado', 'selecionados', false)}
              </span>
              {!allFilteredSelected && filtered.length > selectedRows.length && (
                <button
                  type="button"
                  onClick={() => setSelected(new Set(filtered.map(rowKey)))}
                  className="rounded-md px-1 text-[13px] font-medium text-primary-ink hover:underline"
                >
                  Selecionar todos ({fmtInt(filtered.length)})
                </button>
              )}
              {bulkActions && <span aria-hidden className="mx-1 hidden h-5 w-px bg-border sm:block" />}
              {bulkActions?.(selectedRows, clear)}
              <IconButton icon={X} label="Limpar seleção" size="sm" onClick={clear} />
            </div>
          </div>,
          portalRoot(),
        )}
    </div>
  )
}

function formatCell(v: CellValue): ReactNode {
  if (v === null || v === undefined || v === '') return <span className="text-subtle">—</span>
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (typeof v === 'number') return <span className="tabular-nums">{v.toLocaleString('pt-BR')}</span>
  return v
}
