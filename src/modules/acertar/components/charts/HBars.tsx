import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { cn } from '../../lib/cn'
import { fmtInt } from '../../lib/format'
import { TipCard } from './TipCard'

export interface HBarSegment {
  key: string
  label: string
  value: number
  color: string
}

export interface HBarRow {
  id: string | number
  label: string
  /** Um segmento = barra simples; vários = barra empilhada (ordem fixa). */
  segments: HBarSegment[]
}

export interface HBarsProps {
  rows: HBarRow[]
  /** Nome acessível da lista (ex.: "Solicitações por processo"). */
  ariaLabel: string
  /** Escala (padrão: maior total). */
  max?: number
  format?: (n: number) => string
  /** Complemento após o valor na ponta da barra (ex.: "21%"). */
  suffix?: (row: HBarRow, total: number) => ReactNode
  /** Conteúdo do tooltip (padrão: segmentos + total). */
  tooltip?: (row: HBarRow, total: number) => ReactNode
  /** Linha clicável (filtrar, editar…). */
  onSelect?: (row: HBarRow) => void
  /** Texto da ação para leitores de tela (ex.: "filtrar a lista"). */
  selectHint?: string
  selectedId?: string | number | null
  /** Pisca a linha (após criar/editar). Mude `highlightTick` para repetir. */
  highlightId?: string | number | null
  highlightTick?: number
  /** Largura da coluna de rótulos em telas ≥ sm (CSS; % = da largura do gráfico). */
  labelWidth?: string
  /** Espaço reservado para o valor na ponta (CSS). */
  valueWidth?: string
  className?: string
}

const sumOf = (r: HBarRow) => r.segments.reduce((s, x) => s + (x.value > 0 ? x.value : 0), 0)

/**
 * Barras horizontais (simples ou empilhadas) com rótulo, valor na ponta e tooltip no tema.
 * Barras finas (12px), ponta arredondada 4px, 2px de respiro entre segmentos; o rótulo fica acima da barra no celular.
 */
export function HBars({
  rows,
  ariaLabel,
  max,
  format = fmtInt,
  suffix,
  tooltip,
  onSelect,
  selectHint,
  selectedId,
  highlightId,
  highlightTick = 0,
  labelWidth = 'clamp(7rem, 36%, 15rem)',
  valueWidth = '3rem',
  className,
}: HBarsProps) {
  const wrap = useRef<HTMLDivElement>(null)
  const [tip, setTip] = useState<{ row: HBarRow; x: number; y: number } | null>(null)
  const scale = Math.max(1, max ?? Math.max(0, ...rows.map(sumOf)))

  const place = (row: HBarRow, el: HTMLElement, clientX?: number) => {
    const box = wrap.current?.getBoundingClientRect()
    if (!box) return
    const r = el.getBoundingClientRect()
    const raw = (clientX ?? r.left + r.width / 2) - box.left
    const half = Math.min(140, box.width / 2)
    setTip({ row, x: Math.min(Math.max(raw, half), box.width - half), y: r.top - box.top })
  }

  const renderTip = (row: HBarRow) => {
    const total = sumOf(row)
    if (tooltip) return tooltip(row, total)
    const multi = row.segments.length > 1
    return (
      <TipCard
        title={row.label}
        rows={row.segments.map((s) => ({ label: s.label, value: format(s.value), color: s.color, dim: !s.value }))}
        total={multi ? { label: 'Total', value: format(total) } : undefined}
      />
    )
  }

  return (
    <div ref={wrap} className={cn('relative', className)} onPointerLeave={() => setTip(null)}>
      <ul aria-label={ariaLabel} className="space-y-0.5">
        {rows.map((row, i) => {
          const total = sumOf(row)
          const frac = total / scale
          const visible = row.segments.filter((s) => s.value > 0)
          const selected = selectedId !== undefined && selectedId !== null && row.id === selectedId
          const flash = highlightId !== undefined && highlightId !== null && row.id === highlightId
          const summary = `${row.label}: ${row.segments.length > 1 ? row.segments.map((s) => `${s.label} ${format(s.value)}`).join(', ') + `; total ${format(total)}` : format(total)}`
          const common = {
            onPointerMove: (e: PointerEvent<HTMLElement>) => place(row, e.currentTarget, e.clientX),
            onFocus: (e: { currentTarget: HTMLElement }) => place(row, e.currentTarget),
            onBlur: () => setTip(null),
            style: { '--hb-label': labelWidth } as CSSProperties,
            className: cn(
              'grid w-full grid-cols-1 items-center gap-x-4 gap-y-1.5 rounded-lg px-2 py-1.5 text-left outline-hidden transition-colors',
              'sm:grid-cols-[minmax(0,var(--hb-label))_minmax(0,1fr)]',
              'focus-visible:ring-2 focus-visible:ring-primary/40',
              selected ? 'bg-primary/[0.07] ring-1 ring-inset ring-primary/25' : 'hover:bg-surface-2/80',
              onSelect && 'cursor-pointer',
              flash && 'animate-[row-flash_1.8s_ease-out]',
            ),
          }
          const content = (
            <>
              <span className={cn('truncate text-[13px]', selected ? 'font-medium text-fg' : 'text-fg')} title={row.label}>
                {row.label}
              </span>
              <span className="flex min-w-0 items-center gap-2">
                {total > 0 && (
                  <span
                    aria-hidden
                    className="flex h-3 shrink-0 origin-left animate-grow-x gap-[2px] transition-[width] duration-700 ease-out-expo"
                    style={{ width: `calc((100% - ${valueWidth}) * ${frac})`, animationDelay: `${Math.min(i * 40, 480)}ms` }}
                  >
                    {visible.map((s, j) => (
                      <span
                        key={s.key}
                        className={cn('h-full min-w-[3px] transition-[flex-grow] duration-700 ease-out-expo', j === visible.length - 1 && 'rounded-r-[4px]')}
                        style={{ flexGrow: s.value, flexBasis: 0, background: s.color }}
                      />
                    ))}
                  </span>
                )}
                <span className={cn('shrink-0 whitespace-nowrap text-xs tabular-nums', total > 0 ? 'font-semibold text-fg' : 'text-subtle')}>
                  {format(total)}
                  {suffix && <span className="ml-1 font-normal text-muted">{suffix(row, total)}</span>}
                </span>
              </span>
            </>
          )
          return (
            <li key={flash ? `${row.id}:${highlightTick}` : row.id}>
              {onSelect ? (
                <button
                  type="button"
                  {...common}
                  aria-pressed={selectedId !== undefined ? selected : undefined}
                  aria-label={selectHint ? `${summary} — ${selectHint}` : summary}
                  onClick={() => onSelect(row)}
                >
                  {content}
                </button>
              ) : (
                <div {...common} tabIndex={0} role="group" aria-label={summary}>
                  {content}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {tip && (
        <div
          className="pointer-events-none absolute z-20"
          style={{ left: tip.x, top: tip.y, transform: 'translate(-50%, calc(-100% - 6px))' }}
        >
          {renderTip(tip.row)}
        </div>
      )}
    </div>
  )
}
