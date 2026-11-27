import { useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowDownAZ, ArrowDownWideNarrow, BarChart3, Hash, Layers, Pencil, Plus, Trash2, Trophy, Upload } from 'lucide-react'
import { AdasaLogo } from '../components/brand/AdasaLogo'
import { HBars, type HBarRow } from '../components/charts/HBars'
import { TipCard } from '../components/charts/TipCard'
import {
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  FIELD_BASE,
  FormModal,
  IconButton,
  ImportModal,
  KpiCard,
  PageHeader,
  RequireAuditoria,
  SegmentedControl,
  Skeleton,
  Spinner,
  useChartTheme,
  useConfirm,
  useToast,
  type Column,
  type FormField,
  type ImportColumn,
} from '../components/ui'
import { api, type Auditoria, type Autodiagnostico, type AutodiagnosticoImportRow } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtDec, fmtInt, fmtPct, parseNumberBR, pluralize } from '../lib/format'
import { errorMessage, useFetch } from '../lib/useFetch'
import { useLocalStorage } from '../lib/useLocalStorage'
import { useQueryFlag } from '../lib/useQueryFlag'

type Ordem = 'qtd' | 'nome'

const IMPORT_COLUMNS: ImportColumn[] = [
  {
    key: 'processo',
    label: 'Processo',
    required: true,
    aliases: ['nome do processo', 'nome'],
    example: 'Operacional',
    help: 'Processos ainda não cadastrados são criados automaticamente.',
  },
  {
    key: 'quantidade',
    label: 'Quantidade',
    required: true,
    parse: 'int',
    min: 0,
    aliases: ['qtd', 'qtde', 'total', 'apontamentos'],
    example: '12',
  },
]

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true })
const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })
const share = (q: number, total: number) => (total > 0 ? (q / total) * 100 : 0)

export default function DashAutodiagnostico() {
  const toast = useToast()
  const confirm = useConfirm()
  const chart = useChartTheme()
  const { selected, selectedId } = useAuditoria()

  const { data, loading, refreshing, error, reload, setData } = useFetch<Autodiagnostico[] | null>(
    () => (selectedId ? api.autodiagnostico(selectedId) : Promise.resolve(null)),
    [selectedId],
  )
  const procs = useFetch(() => api.ref.listar('processos'), [])

  const [ordem, setOrdem] = useLocalStorage<Ordem>('acertar_autodiag_ordem', 'qtd')
  const [formState, setForm] = useState<{ row: Autodiagnostico | null } | null>(null)
  const [importState, setImportOpen] = useState(false)
  const [hl, setHl] = useState<{ id: number; tick: number } | null>(null)
  const flash = (id: number) => setHl((h) => ({ id, tick: (h?.tick ?? 0) + 1 }))

  // atalhos ?novo=1 / ?importar=1 abrem o formulário/importação (a flag sai da URL ao fechar)
  const { active: novoAtivo, clear: limparNovo } = useQueryFlag('novo')
  const { active: importarAtivo, clear: limparImportar } = useQueryFlag('importar')
  const form = formState ?? (novoAtivo && selectedId ? { row: null } : null)
  const importOpen = importState || (importarAtivo && !!selectedId)
  const closeForm = () => {
    setForm(null)
    if (novoAtivo) limparNovo()
  }
  const closeImport = () => {
    setImportOpen(false)
    if (importarAtivo) limparImportar()
  }

  const rows = useMemo(() => data ?? [], [data])
  const total = rows.reduce((s, r) => s + r.quantidade, 0)
  const max = rows.reduce((m, r) => Math.max(m, r.quantidade), 0)
  const comApont = rows.filter((r) => r.quantidade > 0).length
  const maior = rows.reduce<Autodiagnostico | null>((m, r) => (!m || r.quantidade > m.quantidade ? r : m), null)
  const cadastrados = procs.data?.length ?? null

  const chartRows: HBarRow[] = useMemo(
    () =>
      [...rows]
        .sort((a, b) =>
          ordem === 'nome' ? collator.compare(a.processo, b.processo) : b.quantidade - a.quantidade || collator.compare(a.processo, b.processo),
        )
        .map((r) => ({ id: r.id, label: r.processo, segments: [{ key: 'q', label: 'Apontamentos', value: r.quantidade, color: chart.primary }] })),
    [rows, ordem, chart.primary],
  )

  // ------------------------------------------------------------------ mutações
  const afterChange = async (id?: number) => {
    await reload()
    if (id) flash(id)
  }

  const saveQty = async (row: Autodiagnostico, quantidade: number) => {
    setData((d) => d?.map((r) => (r.id === row.id ? { ...r, quantidade } : r)) ?? d)
    try {
      await api.atualizarAutodiagnostico(row.id, { quantidade })
      toast.success(`${row.processo}: ${pluralize(quantidade, 'apontamento')}`)
      await afterChange(row.id)
    } catch (e) {
      setData((d) => d?.map((r) => (r.id === row.id ? { ...r, quantidade: row.quantidade } : r)) ?? d)
      toast.error('Não foi possível salvar a quantidade', { description: errorMessage(e) })
      throw e
    }
  }

  const remove = async (row: Autodiagnostico) => {
    const ok = await confirm({
      title: `Excluir “${row.processo}”?`,
      description: `O processo sai do autodiagnóstico desta auditoria (${pluralize(row.quantidade, 'apontamento')}). O cadastro do processo continua existindo.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await api.excluirAutodiagnostico(row.id)
      toast.success(`“${row.processo}” removido do autodiagnóstico`)
      await reload()
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  const removeMany = async (sel: Autodiagnostico[], clear: () => void) => {
    const ok = await confirm({
      title: `Excluir ${pluralize(sel.length, 'processo')} do autodiagnóstico?`,
      description: 'As quantidades selecionadas serão removidas desta auditoria. Os processos continuam cadastrados.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const r = await api.excluirLote('autodiagnostico', sel.map((x) => x.id))
      toast.success(`${pluralize(r.excluidos, 'processo excluído', 'processos excluídos')} do autodiagnóstico`)
      clear()
      await reload()
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  // ------------------------------------------------------------------ formulário
  const editing = form?.row ?? null
  const usedBy = useMemo(() => new Map(rows.map((r) => [r.processo_id, r])), [rows])
  const fields: FormField[] = [
    {
      name: 'processo_id',
      label: 'Processo',
      type: 'combobox',
      required: true,
      colSpan: 2,
      placeholder: 'Selecione ou digite para criar…',
      options: (procs.data ?? []).map((p) => {
        const used = usedBy.get(p.id)
        return {
          value: p.id,
          label: p.nome,
          hint: used && used.id !== editing?.id ? `já tem ${pluralize(used.quantidade, 'apontamento')}` : undefined,
        }
      }),
      onCreateOption: async (nome) => {
        const p = await api.ref.criar('processos', { nome })
        void procs.reload()
        return { value: p.id, label: p.nome }
      },
      createLabel: 'Criar processo',
      help: editing ? undefined : 'Se o processo já estiver no autodiagnóstico, a quantidade dele é substituída.',
      validate: (v) => {
        const used = usedBy.get(Number(v))
        return editing && used && used.id !== editing.id ? 'Este processo já está no autodiagnóstico — edite a linha dele.' : null
      },
    },
    { name: 'quantidade', label: 'Quantidade de apontamentos', type: 'int', required: true, min: 0, placeholder: '0' },
  ]

  const submit = async (v: Record<string, any>) => {
    const body = { processo_id: Number(v.processo_id), quantidade: Number(v.quantidade) }
    const saved = editing
      ? await api.atualizarAutodiagnostico(editing.id, body)
      : await api.salvarAutodiagnostico(selectedId as number, body)
    void afterChange(saved.id)
  }

  // ------------------------------------------------------------------ tabela
  const columns: Column<Autodiagnostico>[] = [
    {
      key: 'processo',
      header: 'Processo',
      render: (r) => <span className="font-medium text-fg">{r.processo}</span>,
    },
    {
      key: 'quantidade',
      header: 'Quantidade',
      width: '240px',
      searchable: false,
      value: (r) => r.quantidade,
      render: (r) => <QtyCell row={r} max={max} onSave={saveQty} />,
    },
    {
      key: 'pct',
      header: '% do total',
      align: 'right',
      width: '120px',
      searchable: false,
      value: (r) => Math.round(share(r.quantidade, total) * 10) / 10,
      render: (r) => <span className="tabular-nums text-muted">{fmtPct(share(r.quantidade, total), 1)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        title="Autodiagnóstico"
        icon={BarChart3}
        description="Quantidade de apontamentos do autodiagnóstico por processo"
        actions={
          selected && (
            <>
              <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>
                Importar
              </Button>
              <Button icon={Plus} onClick={() => setForm({ row: null })}>
                Adicionar processo
              </Button>
            </>
          )
        }
      />
      <RequireAuditoria>
        {error && !data ? (
          <Card>
            <ErrorState message={error} onRetry={() => void reload()} />
          </Card>
        ) : (
          <div className="space-y-6">
            <section aria-label="Resumo" className="grid gap-4 sm:grid-cols-3">
              <KpiCard
                className="animate-fade-up"
                style={stagger(0)}
                label="Total de apontamentos"
                icon={Hash}
                tone="primary"
                loading={loading}
                value={loading ? null : total}
                hint={rows.length ? `Média de ${fmtDec(total / rows.length, 1)} por processo` : 'Nenhum processo lançado'}
              />
              <KpiCard
                className="animate-fade-up"
                style={stagger(1)}
                label="Processos com apontamentos"
                icon={Layers}
                tone="accent"
                loading={loading}
                value={loading ? null : comApont}
                progress={cadastrados ? share(comApont, cadastrados) : undefined}
                hint={cadastrados !== null ? `de ${pluralize(cadastrados, 'processo cadastrado', 'processos cadastrados')}` : undefined}
              />
              <KpiCard
                className="animate-fade-up"
                style={stagger(2)}
                label="Maior processo"
                icon={Trophy}
                tone="warning"
                loading={loading}
                value={loading ? null : (maior?.quantidade ?? null)}
                hint={
                  maior ? (
                    <span className="flex min-w-0 items-center gap-1">
                      <span className="truncate font-medium text-fg" title={maior.processo}>
                        {maior.processo}
                      </span>
                      <span className="shrink-0">· {fmtPct(share(maior.quantidade, total))} do total</span>
                    </span>
                  ) : (
                    'Sem apontamentos'
                  )
                }
              />
            </section>

            {!loading && !rows.length ? (
              <Card className="animate-fade-up">
                <EmptyState
                  icon={BarChart3}
                  title="Nenhum apontamento de autodiagnóstico"
                  description="Lance a quantidade de apontamentos de cada processo ou importe uma planilha (CSV/XLSX) com as colunas Processo e Quantidade."
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>
                        Importar planilha
                      </Button>
                      <Button icon={Plus} onClick={() => setForm({ row: null })}>
                        Adicionar processo
                      </Button>
                    </div>
                  }
                />
              </Card>
            ) : (
              <>
                <Card className={cn('animate-fade-up transition-opacity duration-300', refreshing && 'opacity-80')} style={stagger(3)}>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 pb-3 pt-5">
                    <AdasaLogo size={26} className="shrink-0" />
                    <span aria-hidden className="hidden h-8 w-px bg-border sm:block" />
                    <div className="min-w-0 flex-1 basis-56">
                      <h3 className="text-[15px] font-semibold leading-snug text-fg">Quantidade por processo</h3>
                      <p className="mt-0.5 text-[13px] leading-snug text-muted">
                        Autodiagnóstico{selected ? <AudSuffix a={selected} /> : null} · clique numa barra para editar
                      </p>
                    </div>
                    <SegmentedControl<Ordem>
                      size="sm"
                      aria-label="Ordenar gráfico por"
                      value={ordem}
                      onChange={setOrdem}
                      options={[
                        { value: 'qtd', label: 'Quantidade', icon: ArrowDownWideNarrow },
                        { value: 'nome', label: 'Nome', icon: ArrowDownAZ },
                      ]}
                    />
                  </div>
                  <div className="px-3 pb-5 pt-1 sm:px-4">
                    {loading ? (
                      <div className="space-y-3 px-2 pt-1">
                        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                          <Skeleton key={i} className="h-5" style={{ width: `${94 - i * 10}%` }} />
                        ))}
                      </div>
                    ) : (
                      <HBars
                        rows={chartRows}
                        ariaLabel="Apontamentos por processo"
                        labelWidth="clamp(7rem, 34%, 17rem)"
                        valueWidth="5rem"
                        onSelect={(r) => setForm({ row: rows.find((x) => x.id === r.id) ?? null })}
                        selectHint="editar"
                        highlightId={hl?.id}
                        highlightTick={hl?.tick}
                        suffix={(_, q) => `· ${fmtPct(share(q, total))}`}
                        tooltip={(r, q) => (
                          <TipCard
                            title={r.label}
                            rows={[{ label: 'Apontamentos', value: fmtInt(q), color: chart.primary }]}
                            total={{ label: 'Participação', value: fmtPct(share(q, total), 1) }}
                            footer="Clique para editar"
                          />
                        )}
                      />
                    )}
                  </div>
                </Card>

                <DataTable
                  className="animate-fade-up"
                  rows={data}
                  columns={columns}
                  rowKey={(r) => r.id}
                  loading={loading}
                  searchPlaceholder="Buscar processo…"
                  initialSort={{ key: 'quantidade', dir: 'desc' }}
                  highlightId={hl?.id}
                  exportName="autodiagnostico"
                  caption="Apontamentos do autodiagnóstico por processo"
                  pageSize={50}
                  selectable
                  bulkActions={(sel, clear) => (
                    <Button size="sm" variant="danger" icon={Trash2} onClick={() => void removeMany(sel, clear)}>
                      Excluir
                    </Button>
                  )}
                  rowActions={(r) => (
                    <>
                      <IconButton icon={Pencil} size="sm" label={`Editar ${r.processo}`} onClick={() => setForm({ row: r })} />
                      <IconButton
                        icon={Trash2}
                        size="sm"
                        label={`Excluir ${r.processo}`}
                        className="hover:bg-danger/10 hover:text-danger-ink"
                        onClick={() => void remove(r)}
                      />
                    </>
                  )}
                />
              </>
            )}
          </div>
        )}
      </RequireAuditoria>

      <FormModal
        open={!!form}
        onClose={closeForm}
        title={editing ? 'Editar autodiagnóstico' : 'Adicionar processo'}
        description={editing ? editing.processo : 'Informe o processo e a quantidade de apontamentos do autodiagnóstico.'}
        icon={editing ? Pencil : Plus}
        size="md"
        fields={fields}
        initial={editing ? { processo_id: editing.processo_id, quantidade: editing.quantidade } : { quantidade: '' }}
        submitLabel={editing ? 'Salvar alterações' : 'Adicionar'}
        successMessage={editing ? 'Autodiagnóstico atualizado' : 'Processo adicionado ao autodiagnóstico'}
        onSubmit={submit}
      />

      <ImportModal
        open={importOpen}
        onClose={closeImport}
        title="Importar autodiagnóstico"
        entityLabel="processos"
        columns={IMPORT_COLUMNS}
        keyColumns={['processo']}
        templateName="modelo-autodiagnostico"
        description="Uma linha por processo com a quantidade de apontamentos. Processos novos são cadastrados automaticamente."
        onImport={(r, modo) => api.importarAutodiagnostico(selectedId as number, r as unknown as AutodiagnosticoImportRow[], modo)}
        onDone={() => {
          void reload()
          void procs.reload()
        }}
      />
    </>
  )
}

function AudSuffix({ a }: { a: Auditoria }) {
  return (
    <>
      {' · '}
      {a.prestadora_sigla} · {a.ano}
    </>
  )
}

/** Quantidade editável na própria linha: salva ao sair do campo ou com Enter; Esc desfaz. */
function QtyCell({
  row,
  max,
  onSave,
}: {
  row: Autodiagnostico
  max: number
  onSave: (row: Autodiagnostico, q: number) => Promise<void>
}) {
  const toast = useToast()
  const [text, setText] = useState(String(row.quantidade))
  const [saving, setSaving] = useState(false)
  const [shake, setShake] = useState(0)
  const skip = useRef(false)

  // acompanha o valor do servidor (recarga/edição pelo formulário)
  const [synced, setSynced] = useState(row.quantidade)
  if (synced !== row.quantidade) {
    setSynced(row.quantidade)
    setText(String(row.quantidade))
  }

  const commit = async () => {
    if (skip.current) {
      skip.current = false
      return
    }
    const n = parseNumberBR(text)
    if (n === null || Number.isNaN(n) || !Number.isInteger(n) || n < 0) {
      setShake((s) => s + 1)
      setText(String(row.quantidade))
      toast.error('Quantidade inválida', { description: 'Use um número inteiro maior ou igual a zero.' })
      return
    }
    setText(String(n))
    if (n === row.quantidade) return
    setSaving(true)
    try {
      await onSave(row, n)
    } catch {
      setText(String(row.quantidade))
    } finally {
      setSaving(false)
    }
  }

  const pct = max > 0 ? (row.quantidade / max) * 100 : 0
  return (
    <div className="flex items-center gap-3">
      <div key={shake} className={cn('relative shrink-0', shake > 0 && 'animate-shake')}>
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          aria-label={`Quantidade de ${row.processo}`}
          title="Edite e pressione Enter para salvar"
          value={text}
          disabled={saving}
          onChange={(e) => setText(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => void commit()}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.stopPropagation()
              skip.current = true
              setText(String(row.quantidade))
              e.currentTarget.blur()
            }
          }}
          className={cn(FIELD_BASE, 'h-8 w-[4.5rem] px-2.5 text-right text-[13px] font-medium tabular-nums')}
        />
        {saving && <Spinner size="sm" className="absolute left-2 top-1/2 -translate-y-1/2 text-primary-ink" />}
      </div>
      <span aria-hidden className="hidden h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-border/60 sm:block">
        <span
          className="block h-full origin-left animate-grow-x rounded-full bg-primary transition-[width] duration-700 ease-out-expo"
          style={{ width: `${pct}%` }}
        />
      </span>
    </div>
  )
}
