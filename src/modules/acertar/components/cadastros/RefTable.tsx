import { useMemo, useState } from 'react'
import { FilterX, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { api, type RefMap, type RefTipo } from '../../lib/api'
import { pluralize } from '../../lib/format'
import { errorMessage } from '../../lib/useFetch'
import { Button, DataTable, EmptyState, IconButton, SegmentedControl, Select, useConfirm, useToast } from '../ui'
import { REF_CONFIG, novoLabel, type RefConfig } from './refConfig'

type Uso = 'todos' | 'em_uso' | 'livres'

export interface RefTableProps<K extends RefTipo> {
  tipo: K
  rows: RefMap[K][] | null | undefined
  loading?: boolean
  error?: string | null
  onRetry?: () => void
  onNew: () => void
  onImport: () => void
  onEdit: (row: RefMap[K]) => void
  /** Recarrega as listas após exclusões. */
  onChanged: () => Promise<void>
  highlightId?: number | null
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Tabela genérica de um cadastro de referência: filtros, edição, exclusão (individual e em lote) e exportação. */
export function RefTable<K extends RefTipo>({
  tipo,
  rows,
  loading,
  error,
  onRetry,
  onNew,
  onImport,
  onEdit,
  onChanged,
  highlightId,
}: RefTableProps<K>) {
  const cfg: RefConfig<K> = REF_CONFIG[tipo]
  const toast = useToast()
  const confirm = useConfirm()
  const [uso, setUso] = useState<Uso>('todos')
  const [facet, setFacet] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [bulkBusy, setBulkBusy] = useState(false)

  const plural = cfg.label.toLowerCase()
  const fim = cfg.feminino ? 'a' : 'o'
  const all = useMemo(() => rows ?? [], [rows])
  const emUso = all.filter((r) => r.em_uso > 0).length

  const facetValues = useMemo(() => {
    if (!cfg.facet) return []
    const get = cfg.facet.get
    return [...new Set(all.map((r) => get(r)).filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  }, [all, cfg])

  const filtered = useMemo(
    () =>
      all.filter(
        (r) =>
          (uso === 'todos' || (uso === 'em_uso' ? r.em_uso > 0 : r.em_uso === 0)) &&
          (!facet || !cfg.facet || cfg.facet.get(r) === facet),
      ),
    [all, uso, facet, cfg],
  )

  const remove = async (row: RefMap[K]) => {
    const nome = cfg.nomeDe(row)
    const ok = await confirm({
      title: `Excluir ${cfg.singular} ${nome}?`,
      description: 'O cadastro será removido definitivamente. Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    setBusyId(row.id)
    try {
      await api.ref.excluir(tipo, row.id)
      toast.success(`${cap(cfg.singular)} ${nome} excluíd${fim}`)
      await onChanged()
    } catch (e) {
      toast.error(`Não foi possível excluir ${nome}`, { description: errorMessage(e) })
    } finally {
      setBusyId(null)
    }
  }

  const removeMany = async (selected: RefMap[K][], clear: () => void) => {
    const livres = selected.filter((r) => r.em_uso === 0)
    const pulados = selected.length - livres.length
    if (!livres.length) {
      toast.info(`Nenhum dos selecionados pode ser excluído`, { description: `Todos estão em uso em ${cfg.usoEm}.` })
      return
    }
    const ok = await confirm({
      title: `Excluir ${pluralize(livres.length, cfg.singular, plural)}?`,
      description: pulados
        ? `${pluralize(pulados, 'registro')} em uso ${pulados === 1 ? 'será mantido' : 'serão mantidos'}. Esta ação não pode ser desfeita.`
        : 'Esta ação não pode ser desfeita.',
      confirmLabel: 'Excluir',
    })
    if (!ok) return
    setBulkBusy(true)
    const results = await Promise.allSettled(livres.map((r) => api.ref.excluir(tipo, r.id)))
    const falhas = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected')
    const excluidos = results.length - falhas.length
    setBulkBusy(false)
    clear()
    if (excluidos) {
      toast.success(`${pluralize(excluidos, cfg.singular, plural)} excluíd${fim}${excluidos === 1 ? '' : 's'}`, {
        description: pulados ? `${pluralize(pulados, 'registro')} em uso ${pulados === 1 ? 'foi mantido' : 'foram mantidos'}.` : undefined,
      })
    }
    if (falhas.length) {
      toast.error(`Falha ao excluir ${pluralize(falhas.length, 'registro')}`, { description: errorMessage(falhas[0].reason) })
    }
    await onChanged()
  }

  const empty = all.length ? (
    <EmptyState
      compact
      icon={FilterX}
      title="Nenhum registro com esses filtros"
      description="Ajuste ou limpe os filtros para ver os demais cadastros."
      action={
        <Button
          size="sm"
          variant="outline"
          icon={FilterX}
          onClick={() => {
            setUso('todos')
            setFacet('')
          }}
        >
          Limpar filtros
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={cfg.icon}
      title={`Nenhum${cfg.feminino ? 'a' : ''} ${cfg.singular} cadastrad${fim}`}
      description={cfg.description}
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" icon={Upload} onClick={onImport}>
            Importar planilha
          </Button>
          <Button icon={Plus} onClick={onNew}>
            {novoLabel(cfg)}
          </Button>
        </div>
      }
    />
  )

  return (
    <DataTable<RefMap[K]>
      rows={filtered}
      columns={cfg.columns}
      rowKey={(r) => r.id}
      loading={loading}
      error={error}
      onRetry={onRetry}
      searchPlaceholder={`Buscar ${plural}…`}
      caption={cfg.label}
      exportName={tipo}
      highlightId={highlightId}
      selectable
      onRowClick={onEdit}
      empty={empty}
      filters={
        <>
          <SegmentedControl<Uso>
            size="sm"
            aria-label="Filtrar por uso"
            value={uso}
            onChange={setUso}
            options={[
              { value: 'todos', label: 'Todos', count: all.length },
              { value: 'em_uso', label: 'Em uso', count: emUso },
              { value: 'livres', label: 'Livres', count: all.length - emUso },
            ]}
          />
          {cfg.facet && facetValues.length > 1 && (
            <Select
              size="sm"
              aria-label={`Filtrar por ${cfg.facet.label}`}
              value={facet}
              onChange={(e) => setFacet(e.target.value)}
              placeholder={cfg.facet.all}
              options={facetValues.map((v) => ({ value: v, label: v }))}
              className="w-full sm:w-44"
            />
          )}
        </>
      }
      rowActions={(r) => {
        const nome = cfg.nomeDe(r)
        const bloqueado = r.em_uso > 0
        return (
          <>
            <IconButton icon={Pencil} size="sm" label={`Editar ${nome}`} onClick={() => onEdit(r)} />
            <span title={bloqueado ? `Em uso em ${pluralize(r.em_uso, 'registro')} (${cfg.usoEm}) — não pode ser excluíd${fim}` : undefined}>
              <IconButton
                icon={Trash2}
                size="sm"
                label={`Excluir ${nome}`}
                title={bloqueado ? `Em uso — não pode ser excluíd${fim}` : undefined}
                disabled={bloqueado}
                loading={busyId === r.id}
                onClick={() => void remove(r)}
                className="hover:bg-danger/10 hover:text-danger-ink"
              />
            </span>
          </>
        )
      }}
      bulkActions={(selected, clear) => {
        const livres = selected.filter((r) => r.em_uso === 0).length
        return (
          <Button
            size="sm"
            variant="danger"
            icon={Trash2}
            loading={bulkBusy}
            disabled={!livres}
            title={livres < selected.length ? `${pluralize(selected.length - livres, 'registro')} em uso não ${selected.length - livres === 1 ? 'será excluído' : 'serão excluídos'}` : undefined}
            onClick={() => void removeMany(selected, clear)}
          >
            {livres === selected.length ? 'Excluir' : livres ? `Excluir ${livres} livre${livres === 1 ? '' : 's'}` : 'Todos em uso'}
          </Button>
        )
      }}
    />
  )
}
