import type { ReactNode } from 'react'
import { ArrowRight, Check, CopyPlus, Pencil, Trash2 } from 'lucide-react'
import type { Auditoria } from '../../../lib/api'
import { cn } from '../../../lib/cn'
import { AuditoriaStatusBadge, DataTable, IconButton, ProgressBar, type Column } from '../../ui'
import { nomeSemSigla } from '../refConfig'

export interface AuditoriasTableProps {
  rows: Auditoria[]
  selectedId: number | null
  highlightId?: number | null
  deletingId?: number | null
  empty?: ReactNode
  onOpen: (a: Auditoria) => void
  onEdit: (a: Auditoria) => void
  onDuplicate: (a: Auditoria) => void
  onDelete: (a: Auditoria) => void
}

const fracao = (feitos: number, total: number) => `${feitos}/${total}`

/** Visualização em tabela das auditorias (mesmas informações dos cards + exportação CSV). */
export function AuditoriasTable({
  rows,
  selectedId,
  highlightId,
  deletingId,
  empty,
  onOpen,
  onEdit,
  onDuplicate,
  onDelete,
}: AuditoriasTableProps) {
  const columns: Column<Auditoria>[] = [
    {
      key: 'prestadora_sigla',
      header: 'Prestadora',
      render: (a) => {
        const sel = a.id === selectedId
        return (
          <div className="flex min-w-[12rem] items-center gap-3">
            <span
              className={cn(
                'grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset',
                sel ? 'bg-primary-solid text-primary-fg ring-primary-solid' : 'bg-surface-2 text-subtle ring-border',
              )}
              title={sel ? 'Auditoria selecionada' : undefined}
            >
              {sel ? <Check size={16} strokeWidth={2.6} aria-label="Selecionada" /> : <span className="text-xs font-semibold">{a.prestadora_sigla.slice(0, 2)}</span>}
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-fg">{a.prestadora_sigla}</p>
              <p className="max-w-[18rem] truncate text-xs text-muted" title={a.prestadora}>
                {nomeSemSigla(a.prestadora_sigla, a.prestadora)}
              </p>
            </div>
          </div>
        )
      },
    },
    {
      key: 'ano',
      header: 'Ano',
      align: 'center',
      width: '80px',
      render: (a) => <span className="font-semibold tabular-nums">{a.ano}</span>,
    },
    { key: 'municipio', header: 'Município', hideBelow: 'md', value: (a) => `${a.municipio}/${a.uf}` },
    {
      key: 'agencia_sigla',
      header: 'Agência',
      hideBelow: 'lg',
      render: (a) => <span title={a.agencia}>{a.agencia_sigla}</span>,
    },
    {
      key: 'iniciada_em',
      header: 'Iniciada em',
      hideBelow: 'xl',
      value: (a) => a.iniciada_em_iso,
      render: (a) => <span className="tabular-nums text-muted">{a.iniciada_em}</span>,
    },
    { key: 'status', header: 'Status', render: (a) => <AuditoriaStatusBadge status={a.status} /> },
    {
      key: 'progresso',
      header: 'Progresso',
      width: '170px',
      hideBelow: 'sm',
      render: (a) => <ProgressBar value={a.progresso} tone="auto" size="sm" showLabel label={`Progresso ${a.progresso}%`} className="min-w-[8rem]" />,
    },
    { key: 'total_avaliacoes', header: 'Avaliações', align: 'right', hideBelow: 'xl' },
    {
      key: 'cts',
      header: 'CTs',
      align: 'right',
      hideBelow: 'lg',
      value: (a) => fracao(a.solicitacoes_entregues, a.total_solicitacoes),
      render: (a) => <span className="tabular-nums">{fracao(a.solicitacoes_entregues, a.total_solicitacoes)}</span>,
    },
    {
      key: 'tss',
      header: 'TSs',
      align: 'right',
      hideBelow: 'lg',
      value: (a) => fracao(a.evidencias_entregues, a.total_evidencias),
      render: (a) => <span className="tabular-nums">{fracao(a.evidencias_entregues, a.total_evidencias)}</span>,
    },
  ]

  return (
    <DataTable<Auditoria>
      rows={rows}
      columns={columns}
      rowKey={(a) => a.id}
      search={false}
      exportName="auditorias"
      caption="Auditorias"
      highlightId={highlightId}
      empty={empty}
      rowActions={(a) => {
        const nome = `${a.prestadora_sigla} ${a.ano}`
        return (
          <>
            <IconButton icon={ArrowRight} size="sm" label={`Abrir auditoria ${nome}`} onClick={() => onOpen(a)} />
            <IconButton icon={Pencil} size="sm" label={`Editar auditoria ${nome}`} onClick={() => onEdit(a)} />
            <IconButton icon={CopyPlus} size="sm" label={`Nova auditoria a partir de ${nome}`} onClick={() => onDuplicate(a)} />
            <IconButton
              icon={Trash2}
              size="sm"
              label={`Excluir auditoria ${nome}`}
              loading={deletingId === a.id}
              onClick={() => onDelete(a)}
              className="hover:bg-danger/10 hover:text-danger-ink"
            />
          </>
        )
      }}
    />
  )
}
