import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, Check, CopyPlus, Landmark, MapPin, Pencil, Trash2, type LucideIcon } from 'lucide-react'
import type { Auditoria } from '../../../lib/api'
import { cn, prefersReducedMotion } from '../../../lib/cn'
import { fmtInt } from '../../../lib/format'
import { AuditoriaStatusBadge, Badge, Button, IconButton, ProgressBar } from '../../ui'
import { nomeSemSigla } from '../refConfig'

export interface AuditoriaCardProps {
  a: Auditoria
  selected: boolean
  /** Recém-criada/editada: realça e rola até o card. */
  highlighted?: boolean
  deleting?: boolean
  onOpen: () => void
  onEdit: () => void
  onDuplicate: () => void
  onDelete: () => void
  className?: string
  style?: CSSProperties
}

function Meta({ icon: Icon, label, children, title }: { icon: LucideIcon; label: string; children: ReactNode; title?: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5" title={title}>
      <dt className="sr-only">{label}</dt>
      <Icon size={14} aria-hidden className="shrink-0 text-subtle" />
      <dd className="truncate text-fg/90">{children}</dd>
    </div>
  )
}

function Counter({ label, value, total }: { label: string; value: number; total?: number }) {
  const done = total !== undefined && total > 0 && value === total
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/70 px-2.5 py-2 ring-1 ring-inset ring-border/60">
      <p className="text-[15px] font-semibold leading-tight tabular-nums text-fg">
        {fmtInt(value)}
        {total !== undefined && <span className="font-medium text-subtle">/{fmtInt(total)}</span>}
        {done && <Check size={13} strokeWidth={3} aria-hidden className="ml-1 inline align-[-1px] text-success-ink" />}
      </p>
      <p className="mt-0.5 text-2xs font-medium leading-tight text-muted">{label}</p>
    </div>
  )
}

/** Card de uma auditoria no Painel (prestadora, local, progresso, contadores e ações). */
export function AuditoriaCard({
  a,
  selected,
  highlighted,
  deleting,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
  className,
  style,
}: AuditoriaCardProps) {
  const ref = useRef<HTMLElement>(null)
  const nome = `${a.prestadora_sigla} ${a.ano}`

  useEffect(() => {
    if (!highlighted) return
    ref.current?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }, [highlighted])

  return (
    <article
      ref={ref}
      aria-label={`Auditoria ${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano}`}
      aria-busy={deleting || undefined}
      className={cn(
        'group relative flex min-w-0 animate-fade-up flex-col overflow-hidden rounded-2xl border bg-surface shadow-ac-sm',
        'transition-[transform,translate,scale,rotate,box-shadow,border-color,opacity] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-ac-md',
        selected ? 'border-primary/50 ring-2 ring-primary/15' : 'border-border hover:border-primary/30',
        highlighted && 'ring-[3px] ring-accent/40',
        deleting && 'pointer-events-none opacity-50',
        className,
      )}
      style={style}
    >
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 h-28 bg-linear-to-b to-transparent transition-opacity duration-300',
          selected ? 'from-primary/[0.09]' : 'from-primary/[0.04] opacity-0 group-hover:opacity-100',
        )}
      />

      <header className="relative flex items-start gap-3.5 px-5 pt-5">
        <div
          className={cn(
            'grid h-12 w-14 shrink-0 place-items-center rounded-xl text-[17px] font-semibold tabular-nums ring-1 ring-inset transition-colors',
            selected ? 'bg-primary-solid text-primary-fg ring-primary-solid shadow-ac-glow' : 'bg-primary/10 text-primary-ink ring-primary/20',
          )}
        >
          {a.ano}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="truncate text-lg font-semibold leading-tight tracking-tight text-fg">{a.prestadora_sigla}</h3>
            {selected && (
              <Badge tone="primary" icon={Check}>
                Selecionada
              </Badge>
            )}
          </div>
          <p className="mt-1 line-clamp-1 text-[13px] text-muted" title={a.prestadora}>
            {nomeSemSigla(a.prestadora_sigla, a.prestadora)}
          </p>
        </div>
      </header>

      <dl className="relative mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-5 text-[13px]">
        <Meta icon={MapPin} label="Município">
          {a.municipio}/{a.uf}
        </Meta>
        <Meta icon={Landmark} label="Agência" title={a.agencia}>
          {a.agencia_sigla}
        </Meta>
        <Meta icon={CalendarDays} label="Iniciada em" title="Iniciada em">
          {a.iniciada_em}
        </Meta>
      </dl>

      <div className="relative mt-4 px-5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <AuditoriaStatusBadge status={a.status} />
          <span className="text-xs text-muted">
            <span className="text-sm font-semibold tabular-nums text-fg">{a.progresso}%</span> entregue
          </span>
        </div>
        <ProgressBar value={a.progresso} tone="auto" size="sm" label={`Progresso de entrega de ${nome}`} />
      </div>

      <div className="relative mb-5 mt-4 grid grid-cols-3 gap-2 px-5">
        <Counter label="Avaliações" value={a.total_avaliacoes} />
        <Counter label="CTs entregues" value={a.solicitacoes_entregues} total={a.total_solicitacoes} />
        <Counter label="TSs entregues" value={a.evidencias_entregues} total={a.total_evidencias} />
      </div>

      <footer className="relative mt-auto flex items-center gap-1 border-t border-border/70 px-3 py-2.5">
        <Button size="sm" variant={selected ? 'primary' : 'outline'} iconRight={ArrowRight} onClick={onOpen} aria-label={`Abrir auditoria ${nome}`}>
          Abrir
        </Button>
        <div className="ml-auto flex items-center gap-0.5">
          <IconButton icon={Pencil} size="sm" label={`Editar auditoria ${nome}`} onClick={onEdit} />
          <IconButton icon={CopyPlus} size="sm" label={`Nova auditoria a partir de ${nome}`} onClick={onDuplicate} />
          <IconButton
            icon={Trash2}
            size="sm"
            label={`Excluir auditoria ${nome}`}
            loading={deleting}
            onClick={onDelete}
            className="hover:bg-danger/10 hover:text-danger-ink"
          />
        </div>
      </footer>
    </article>
  )
}
