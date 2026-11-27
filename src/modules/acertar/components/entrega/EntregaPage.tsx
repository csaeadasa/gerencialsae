import { useCallback, useMemo, useState } from 'react'
import { CircleDashed, Download, FilterX, ListChecks, Paperclip, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { api, STATUS_ENTREGA, type StatusEntrega } from '../../lib/api'
import { useAuditoria } from '../../lib/auditoria'
import { cn } from '../../lib/cn'
import { normalize, pluralize } from '../../lib/format'
import { exportCsv } from '../../lib/importer'
import { errorMessage, useFetch } from '../../lib/useFetch'
import { useDebounced } from '../../lib/useDebounced'
import { useQueryFlag } from '../../lib/useQueryFlag'
import AnexosModal from '../AnexosModal'
import {
  Badge,
  Button,
  DataTable,
  Dropdown,
  EmptyState,
  FormModal,
  IconButton,
  ImportModal,
  PageHeader,
  RequireAuditoria,
  SearchInput,
  SegmentedControl,
  Select,
  Spinner,
  STATUS_META,
  StatusPill,
  StatusSelect,
  Switch,
  useConfirm,
  useToast,
  type Column,
  type FormField,
} from '../ui'
import { EntregaDrawer } from './EntregaDrawer'
import { EntregaKpis } from './EntregaKpis'
import { casaStatus, contar, FILTROS, proximoCodigo, type FiltroStatus } from './filtros'
import type { EntregaConfig, EntregaRow, EntregaValues } from './types'
import { useGrupos } from './useGrupos'

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })
const SEM_GRUPO = 'nenhum'
const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

interface FormState<R> {
  open: boolean
  row: R | null
  initial: Partial<EntregaValues>
}

/** Página completa de Solicitações (CT) ou Evidências (TS), dirigida por `config`. */
export function EntregaPage<R extends EntregaRow>({ config }: { config: EntregaConfig<R> }) {
  const { selected, selectedId, reload: reloadAuditorias } = useAuditoria()
  const toast = useToast()
  const confirm = useConfirm()
  const { data, loading, refreshing, error, reload, setData } = useFetch<R[]>(
    () => (selectedId ? config.listar(selectedId) : Promise.resolve([])),
    [selectedId, config],
  )
  const grupos = useGrupos(config.grupo.tipo)
  const Singular = capitalize(config.singular)
  const rows = useMemo(() => data ?? [], [data])

  // ---------------------------------------------------------------- filtros
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('todos')
  const [filtroGrupo, setFiltroGrupo] = useState('')
  const [soAnexos, setSoAnexos] = useState(false)
  const [busca, setBusca] = useState('')
  const termos = useDebounced(busca, 150)

  const contagem = useMemo(() => contar(rows), [rows])

  const grupoChave = useCallback(
    (r: R) => {
      const id = config.grupoId(r)
      return id === null ? SEM_GRUPO : String(id)
    },
    [config],
  )

  const grupoFiltroOptions = useMemo(() => {
    const m = new Map<string, { label: string; n: number }>()
    for (const r of rows) {
      const k = grupoChave(r)
      const cur = m.get(k)
      if (cur) cur.n++
      else m.set(k, { label: k === SEM_GRUPO ? config.grupo.nenhum : (config.grupoNome(r) ?? '—'), n: 1 })
    }
    const opts = [...m.entries()]
      .sort(([ka, a], [kb, b]) => (ka === SEM_GRUPO ? 1 : kb === SEM_GRUPO ? -1 : collator.compare(a.label, b.label)))
      .map(([value, { label, n }]) => ({ value, label: `${label} (${n})` }))
    return [{ value: '', label: config.grupo.todos }, ...opts]
  }, [rows, grupoChave, config])

  // filtro de grupo que não existe mais (outra auditoria, item excluído) é ignorado
  const grupoAtivo = grupoFiltroOptions.some((o) => o.value === filtroGrupo) ? filtroGrupo : ''
  const filtrosAtivos = filtroStatus !== 'todos' || grupoAtivo !== '' || soAnexos

  // busca sem acento/caixa em todos os campos (inclusive os que não aparecem na tabela)
  const textoBusca = useCallback(
    (r: R) =>
      normalize(
        [config.codigo(r), config.grupoNome(r), config.grupoDescricao?.(r), config.texto(r), r.observacao, r.status]
          .concat(r.inexistente ? ['inexistente'] : [])
          .filter(Boolean)
          .join(' · '),
      ),
    [config],
  )
  const indiceBusca = useMemo(() => new Map(rows.map((r) => [r, textoBusca(r)])), [rows, textoBusca])
  const tokens = useMemo(() => normalize(termos).split(/\s+/).filter(Boolean), [termos])

  const casa = useCallback(
    (r: R) => {
      if (!casaStatus(r, filtroStatus) || (grupoAtivo && grupoChave(r) !== grupoAtivo) || (soAnexos && !r.anexos)) return false
      if (!tokens.length) return true
      const h = indiceBusca.get(r) ?? textoBusca(r)
      return tokens.every((t) => h.includes(t))
    },
    [filtroStatus, grupoAtivo, soAnexos, grupoChave, tokens, indiceBusca, textoBusca],
  )
  const filtradas = useMemo(() => rows.filter(casa), [rows, casa])

  const limparFiltros = () => {
    setFiltroStatus('todos')
    setFiltroGrupo('')
    setSoAnexos(false)
    setBusca('')
  }

  // CSV com os mesmos cabeçalhos do modelo de importação (exportar → editar no Excel → importar)
  const exportar = () =>
    exportCsv(
      [config.exportName, selected?.prestadora_sigla, selected?.ano].filter(Boolean).join('-'),
      [
        { header: config.codigoLabel, value: config.codigo },
        { header: config.grupo.label, value: config.grupoNome },
        { header: config.textoLabel, value: config.texto },
        { header: 'Observação', value: (r: R) => r.observacao },
        { header: 'Inexistente?', value: (r: R) => r.inexistente },
        { header: 'Status', value: (r: R) => r.status },
        { header: 'Anexos', value: (r: R) => r.anexos },
        { header: 'Atualizado em', value: (r: R) => r.atualizado_em },
      ],
      filtradas,
    )

  // ---------------------------------------------------------------- estado de modais
  const [form, setForm] = useState<FormState<R>>({ open: false, row: null, initial: {} })
  const [importOpen, setImportOpen] = useState(false)
  const [anexosRow, setAnexosRow] = useState<R | null>(null)
  const [anexosVersion, setAnexosVersion] = useState(0)
  const [detail, setDetail] = useState<{ open: boolean; row: R } | null>(null)
  const [highlight, setHighlight] = useState<number | null>(null)

  const atualizarAuditorias = useCallback(() => void reloadAuditorias(), [reloadAuditorias])

  const novoInitial = useCallback(
    (): Partial<EntregaValues> => ({
      codigo: proximoCodigo(rows.map(config.codigo), config.codigoPadrao),
      // com um filtro de grupo ativo, já vem preenchido
      grupo_id: grupoAtivo && grupoAtivo !== SEM_GRUPO ? Number(grupoAtivo) : null,
      status: 'Pendente',
      inexistente: false,
    }),
    [rows, config, grupoAtivo],
  )
  const abrirNovo = () => setForm({ open: true, row: null, initial: novoInitial() })

  const abrirEdicao = useCallback(
    (r: R) =>
      setForm({
        open: true,
        row: r,
        initial: {
          codigo: config.codigo(r),
          grupo_id: config.grupoId(r),
          texto: config.texto(r),
          observacao: r.observacao,
          inexistente: r.inexistente,
          status: r.status,
        },
      }),
    [config],
  )

  // atalhos ?novo=1 e ?importar=1: a flag na URL abre o modal (após carregar, para sugerir o próximo código)
  const { active: pedidoNovo, clear: limparNovo } = useQueryFlag('novo')
  const { active: pedidoImportar, clear: limparImportar } = useQueryFlag('importar')
  const pronto = !!selectedId && !loading && !!data
  const novoPorUrl = pronto && pedidoNovo && !form.open
  const formAberto = form.open || novoPorUrl
  const formRow = novoPorUrl ? null : form.row
  const formInitial = novoPorUrl ? novoInitial() : form.initial
  const importAberto = importOpen || (pronto && pedidoImportar)

  const fecharForm = () => {
    setForm((f) => ({ ...f, open: false }))
    if (pedidoNovo) limparNovo()
  }
  const fecharImport = () => {
    setImportOpen(false)
    if (pedidoImportar) limparImportar()
  }

  // ---------------------------------------------------------------- mutações
  const trocarLinha = useCallback(
    (id: number, fn: (r: R) => R) => setData((d) => (d ? d.map((r) => (r.id === id ? fn(r) : r)) : d)),
    [setData],
  )

  const alterarStatus = useCallback(
    async (row: R, status: StatusEntrega) => {
      const anterior = row.status
      trocarLinha(row.id, (r) => ({ ...r, status }))
      try {
        const atualizada = await config.atualizarStatus(row.id, status)
        trocarLinha(row.id, () => atualizada)
        toast.success(`${config.codigo(row)} → ${status}`)
        atualizarAuditorias()
      } catch (e) {
        trocarLinha(row.id, (r) => ({ ...r, status: anterior }))
        toast.error('Não foi possível alterar o status', { description: errorMessage(e) })
      }
    },
    [config, trocarLinha, toast, atualizarAuditorias],
  )

  const excluir = useCallback(
    async (row: R) => {
      const codigo = config.codigo(row)
      const ok = await confirm({
        title: `Excluir ${codigo}?`,
        description: row.anexos
          ? `A ${config.singular} e ${pluralize(row.anexos, 'anexo')} serão excluídos definitivamente.`
          : `A ${config.singular} será excluída definitivamente.`,
        confirmLabel: 'Excluir',
      })
      if (!ok) return
      try {
        await config.excluir(row.id)
        setData((d) => (d ? d.filter((r) => r.id !== row.id) : d))
        setDetail((d) => (d && d.row.id === row.id ? { ...d, open: false } : d))
        toast.success(`${Singular} ${codigo} excluída`)
        void reload()
        atualizarAuditorias()
      } catch (e) {
        toast.error('Não foi possível excluir', { description: errorMessage(e) })
      }
    },
    [config, confirm, setData, toast, reload, atualizarAuditorias, Singular],
  )

  const statusEmLote = async (sel: R[], clear: () => void, status: StatusEntrega) => {
    try {
      const { atualizados } = await api.statusLote(config.entidade, sel.map((r) => r.id), status)
      toast.success(`${pluralize(atualizados, config.singular, config.plural)} → ${status}`)
      clear()
      await reload()
      atualizarAuditorias()
    } catch (e) {
      toast.error('Não foi possível alterar o status', { description: errorMessage(e) })
    }
  }

  const excluirEmLote = async (sel: R[], clear: () => void) => {
    const anexos = sel.reduce((s, r) => s + r.anexos, 0)
    const ok = await confirm({
      title: `Excluir ${pluralize(sel.length, config.singular, config.plural)}?`,
      description: `${sel.map(config.codigo).slice(0, 6).join(', ')}${sel.length > 6 ? '…' : ''} ${
        anexos ? `e ${pluralize(anexos, 'anexo')} ` : ''
      }serão excluídos definitivamente.`,
      confirmLabel: `Excluir ${sel.length}`,
    })
    if (!ok) return
    try {
      const { excluidos } = await api.excluirLote(config.entidade, sel.map((r) => r.id))
      toast.success(
        `${pluralize(excluidos, config.singular, config.plural)} ${excluidos === 1 ? 'excluída' : 'excluídas'}`,
      )
      clear()
      setDetail((d) => (d && sel.some((r) => r.id === d.row.id) ? { ...d, open: false } : d))
      await reload()
      atualizarAuditorias()
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  const salvar = async (v: Record<string, unknown>) => {
    if (!selectedId) return
    const valores = v as unknown as EntregaValues
    const salvo = formRow ? await config.atualizar(formRow.id, valores) : await config.criar(selectedId, valores)
    // garante que a linha salva fique visível
    if (!casa(salvo)) limparFiltros()
    setHighlight(salvo.id)
    setData((d) => {
      const lista = d ?? []
      return lista.some((r) => r.id === salvo.id) ? lista.map((r) => (r.id === salvo.id ? salvo : r)) : [...lista, salvo]
    })
    void reload()
    atualizarAuditorias()
  }

  // ---------------------------------------------------------------- formulário
  const formFields = useMemo<FormField[]>(() => {
    const editando = formRow
    return [
      {
        name: 'codigo',
        label: config.codigoLabel,
        type: 'text',
        required: true,
        uppercase: true,
        maxLength: 50,
        placeholder: config.codigoPadrao,
        help: editando
          ? undefined
          : config.codigoRepetido
            ? `Sugerimos o próximo código livre; use um ${config.codigoLabel} existente para acrescentar outro item a ele.`
            : 'Sugerimos o próximo código livre.',
        validate: (v: string) =>
          !config.codigoRepetido &&
          rows.some((r) => r.id !== editando?.id && normalize(config.codigo(r)) === normalize(v))
            ? `Já existe ${v} nesta auditoria`
            : null,
      },
      {
        name: 'grupo_id',
        label: config.grupo.label,
        type: 'combobox',
        options: grupos.options,
        placeholder: config.grupo.placeholder,
        onCreateOption: grupos.criar,
        createLabel: config.grupo.tipo === 'processos' ? 'Cadastrar processo' : 'Cadastrar indicador',
      },
      {
        name: 'status',
        label: 'Status',
        type: 'segmented',
        colSpan: 2,
        options: STATUS_ENTREGA.map((s) => ({ value: s, label: s })),
      },
      {
        name: 'texto',
        label: config.textoLabel,
        type: 'textarea',
        required: true,
        placeholder: config.textoPlaceholder,
      },
      {
        name: 'observacao',
        label: 'Observação',
        type: 'textarea',
        placeholder: 'Comentários do auditor, referência a documentos…',
      },
      {
        name: 'inexistente',
        label: 'Inexistente?',
        type: 'switch',
        colSpan: 2,
        help: 'Marque quando o dado ou documento não existir para o prestador (não se aplica).',
      },
    ]
  }, [formRow, config, rows, grupos.options, grupos.criar])

  // ---------------------------------------------------------------- tabela
  const columns = useMemo<Column<R>[]>(
    () => [
      {
        key: 'codigo',
        header: config.codigoLabel,
        value: config.codigo,
        width: '88px',
        render: (r) => <span className="whitespace-nowrap text-[13px] font-semibold tabular-nums text-fg">{config.codigo(r)}</span>,
      },
      {
        key: 'grupo',
        header: config.grupo.label,
        value: config.grupoNome,
        hideBelow: 'xl',
        render: (r) => {
          const nome = config.grupoNome(r)
          if (!nome) return <span className="text-subtle">—</span>
          const desc = config.grupoDescricao?.(r)
          return (
            <Badge tone="neutral" title={desc ? `${nome} — ${desc}` : nome} className={cn('max-w-[10rem]', config.grupo.tabular && 'tabular-nums')}>
              {nome}
            </Badge>
          )
        },
      },
      {
        key: 'texto',
        header: config.textoLabel,
        value: config.texto,
        render: (r) => (
          <>
            <p className="line-clamp-3 min-w-[10rem] text-[13.5px] leading-relaxed text-fg/90 transition-colors group-hover/row:text-fg sm:min-w-[13rem]">
              {config.texto(r)}
            </p>
            {/* telas pequenas: status e marcadores sob o texto (ações completas no painel de detalhes) */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5 md:hidden">
              <StatusPill status={r.status} />
              {r.inexistente && (
                <Badge tone="neutral" icon={CircleDashed}>
                  Inexistente
                </Badge>
              )}
              {r.anexos > 0 && (
                <Badge tone="primary" icon={Paperclip} title={pluralize(r.anexos, 'anexo')}>
                  {r.anexos}
                </Badge>
              )}
            </div>
          </>
        ),
      },
      {
        key: 'observacao',
        header: 'Observação',
        value: (r) => r.observacao,
        hideBelow: 'xl',
        render: (r) =>
          r.observacao ? (
            <p className="line-clamp-2 min-w-[9rem] text-[13px] leading-relaxed text-muted">{r.observacao}</p>
          ) : (
            <span className="text-subtle">—</span>
          ),
      },
      {
        key: 'status',
        header: 'Status',
        value: (r) => r.status,
        hideBelow: 'md',
        render: (r) => (
          <div className="flex flex-col items-start gap-1.5">
            <StatusSelect value={r.status} onChange={(s) => alterarStatus(r, s)} />
            {r.inexistente && (
              <Badge tone="neutral" icon={CircleDashed} title="Marcada como inexistente (não se aplica)">
                Inexistente
              </Badge>
            )}
          </div>
        ),
      },
    ],
    [config, alterarStatus],
  )

  // ---------------------------------------------------------------- detalhes
  const detailRow = detail ? (rows.find((r) => r.id === detail.row.id) ?? detail.row) : null
  const detailIndex = detail ? filtradas.findIndex((r) => r.id === detail.row.id) : -1
  const irPara = (i: number) => {
    const r = filtradas[i]
    if (r) setDetail({ open: true, row: r })
  }

  const semAuditoria = !selected

  return (
    <>
      <PageHeader
        title={config.title}
        description={config.description}
        icon={config.icon}
        actions={
          <>
            <Button variant="outline" icon={Upload} disabled={semAuditoria} onClick={() => setImportOpen(true)}>
              Importar
            </Button>
            <Button icon={Plus} disabled={semAuditoria || loading} onClick={abrirNovo}>
              Nova {config.singular}
            </Button>
          </>
        }
      />

      <RequireAuditoria>
        <EntregaKpis
          contagem={contagem}
          loading={loading}
          filtro={filtroStatus}
          onFiltro={setFiltroStatus}
          icon={config.icon}
          totalLabel={`${config.codigoLabel}s`}
        />

        <div
          className="mb-3 mt-6 flex animate-fade-up flex-col gap-3 md:flex-row md:items-center md:justify-between"
          style={{ animationDelay: '220ms' }}
        >
          <SegmentedControl<FiltroStatus>
            aria-label="Filtrar por status"
            className="hidden sm:inline-flex"
            size="sm"
            value={filtroStatus}
            onChange={setFiltroStatus}
            options={[
              { value: 'todos', label: 'Todos', count: contagem.todos },
              ...FILTROS.map((f) => ({ value: f.key, label: f.short, count: contagem[f.key] })),
            ]}
          />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Select
              size="sm"
              aria-label={`Filtrar por ${config.grupo.label.toLowerCase()}`}
              value={grupoAtivo}
              onChange={(e) => setFiltroGrupo(e.target.value)}
              options={grupoFiltroOptions}
              className="w-full sm:w-56"
            />
            <Switch size="sm" checked={soAnexos} onChange={setSoAnexos} label="Somente com anexos" />
            {filtrosAtivos && (
              <Button variant="ghost" size="sm" icon={FilterX} onClick={limparFiltros} className="animate-fade-in">
                Limpar filtros
              </Button>
            )}
          </div>
        </div>

        <DataTable<R>
          className="animate-fade-up [animation-delay:280ms]"
          rows={filtradas}
          columns={columns}
          rowKey={(r) => r.id}
          loading={loading}
          error={error}
          onRetry={() => void reload()}
          search={false}
          filters={
            <SearchInput
              value={busca}
              onChange={setBusca}
              placeholder={`Buscar ${config.codigoLabel}, ${config.grupo.label.toLowerCase()}, texto…`}
              className="w-full sm:w-80"
            />
          }
          caption={config.title}
          selectable
          highlightId={highlight}
          onRowClick={(r) => setDetail({ open: true, row: r })}
          toolbarActions={
            <>
              {refreshing && <Spinner size="sm" label="Atualizando" className="text-muted" />}
              <Button variant="outline" size="sm" icon={Download} disabled={loading || !filtradas.length} onClick={exportar}>
                Exportar
              </Button>
            </>
          }
          rowActions={(r) => (
            <div className="hidden items-center gap-0.5 md:flex">
              <IconButton
                icon={Paperclip}
                size="sm"
                variant={r.anexos ? 'outline' : 'ghost'}
                badge={r.anexos}
                label={r.anexos ? `Anexos de ${config.codigo(r)} (${r.anexos})` : `Anexar arquivos a ${config.codigo(r)}`}
                onClick={() => setAnexosRow(r)}
                className="mr-1"
              />
              <IconButton icon={Pencil} size="sm" label={`Editar ${config.codigo(r)}`} onClick={() => abrirEdicao(r)} />
              <IconButton
                icon={Trash2}
                size="sm"
                label={`Excluir ${config.codigo(r)}`}
                onClick={() => void excluir(r)}
                className="hover:bg-danger/10 hover:text-danger-ink"
              />
            </div>
          )}
          bulkActions={(sel, clear) => (
            <>
              <Dropdown
                label="Alterar status dos selecionados"
                align="start"
                trigger={
                  <Button variant="outline" size="sm" icon={ListChecks}>
                    Alterar status
                  </Button>
                }
                items={STATUS_ENTREGA.map((s) => ({
                  label: s,
                  icon: STATUS_META[s].icon,
                  onClick: () => void statusEmLote(sel, clear, s),
                }))}
              />
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => void excluirEmLote(sel, clear)}>
                Excluir
              </Button>
            </>
          )}
          empty={
            rows.length ? (
              <EmptyState
                icon={FilterX}
                compact
                title="Nenhum resultado"
                description={tokens.length ? `Nada encontrado para “${termos.trim()}” com os filtros atuais.` : 'Nenhum item corresponde aos filtros.'}
                action={
                  <Button variant="outline" size="sm" icon={X} onClick={limparFiltros}>
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={config.icon}
                title={`Nenhuma ${config.singular} nesta auditoria`}
                description="Adicione uma a uma pelo formulário ou importe várias de uma planilha (CSV, XLSX ou colada do Excel)."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>
                      Importar planilha
                    </Button>
                    <Button icon={Plus} onClick={abrirNovo}>
                      Nova {config.singular}
                    </Button>
                  </div>
                }
              />
            )
          }
        />
      </RequireAuditoria>

      <FormModal
        open={formAberto}
        onClose={fecharForm}
        title={formRow ? `Editar ${config.codigo(formRow)}` : `Nova ${config.singular}`}
        description={
          selected ? `${selected.prestadora_sigla} · ${selected.municipio}/${selected.uf} · ${selected.ano}` : undefined
        }
        icon={formRow ? Pencil : config.icon}
        fields={formFields}
        initial={formInitial}
        submitLabel={formRow ? 'Salvar alterações' : `Criar ${config.singular}`}
        successMessage={formRow ? 'Alterações salvas' : `${Singular} criada`}
        onSubmit={salvar}
      />
      {grupos.modal}

      <ImportModal
        open={importAberto}
        onClose={fecharImport}
        title={`Importar ${config.plural}`}
        entityLabel={config.plural}
        description={config.importDescription}
        columns={config.importColumns}
        keyColumns={config.keyColumns}
        templateName={config.templateName}
        onImport={(linhas, modo) =>
          selectedId ? config.importar(selectedId, linhas, modo) : Promise.reject(new Error('Selecione uma auditoria'))
        }
        onDone={(r) => {
          toast.success('Importação concluída', {
            description: `${pluralize(r.inseridos, 'inserida')} · ${pluralize(r.atualizados, 'atualizada')}${
              r.ignorados ? ` · ${pluralize(r.ignorados, 'ignorada')}` : ''
            }`,
          })
          void reload()
          atualizarAuditorias()
        }}
      />

      <EntregaDrawer<R>
        config={config}
        row={detailRow}
        open={!!detail?.open}
        grupo={detailRow ? (grupos.byId.get(config.grupoId(detailRow) ?? -1) ?? null) : null}
        anexosVersion={anexosVersion}
        posicao={{ index: detailIndex, total: filtradas.length }}
        onPrev={detailIndex > 0 ? () => irPara(detailIndex - 1) : undefined}
        onNext={detailIndex >= 0 && detailIndex < filtradas.length - 1 ? () => irPara(detailIndex + 1) : undefined}
        onClose={() => setDetail((d) => (d ? { ...d, open: false } : d))}
        onEdit={abrirEdicao}
        onDelete={(r) => void excluir(r)}
        onStatus={alterarStatus}
        onAnexos={setAnexosRow}
      />

      {anexosRow && (
        <AnexosModal
          tipo={config.anexoTipo}
          id={anexosRow.id}
          titulo={`${config.codigo(anexosRow)} · ${config.texto(anexosRow).slice(0, 90)}${config.texto(anexosRow).length > 90 ? '…' : ''}`}
          onClose={() => setAnexosRow(null)}
          onChange={() => {
            setAnexosVersion((v) => v + 1)
            void reload()
            atualizarAuditorias()
          }}
        />
      )}
    </>
  )
}
