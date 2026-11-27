import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Award, CircleDashed, FilterX, Gauge, Info, ListChecks, Pencil, Plus, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { AvaliacaoDrawer } from '../components/avaliacao/AvaliacaoDrawer'
import { ConfiancaCard } from '../components/avaliacao/ConfiancaCard'
import { ConfiancaMeter, InlineScores, ScoreDots } from '../components/avaliacao/Meters'
import { NotasChart } from '../components/avaliacao/NotasChart'
import {
  IMPORT_COLUMNS,
  NIVEL_OPTIONS,
  NOTA_FILTROS,
  SEM_GRUPO,
  faixaTone,
  indicadorLabel,
  matchGrupo,
  matchNota,
  notaBucket,
  notaTone,
  resumir,
  rowToInput,
  toAvaliacaoInput,
  upsertSorted,
  type NotaFiltro,
} from '../components/avaliacao/shared'
import { useNovoIndicador } from '../components/avaliacao/useNovoIndicador'
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  FormModal,
  IconButton,
  ImportModal,
  KpiCard,
  NotaBadge,
  PageHeader,
  RequireAuditoria,
  SegmentedControl,
  Select,
  Spinner,
  useConfirm,
  useToast,
  type Column,
  type FieldOption,
  type FormField,
} from '../components/ui'
import { api, type Auditoria, type Avaliacao, type AvaliacaoImportRow, type Indicador } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtDec, fmtInt, fmtPct, pluralize } from '../lib/format'
import { METODOLOGIAS, ROTULO_SITUACAO_CONFIANCA, descricaoNota } from '../lib/metodologia'
import { errorMessage, useFetch } from '../lib/useFetch'
import { useQueryFlag } from '../lib/useQueryFlag'

const TITLE = 'Avaliação de confiança e exatidão'

/** KPIs: entrada escalonada; padding menor no celular para os rótulos caberem em 2 colunas. */
const KPI_CLASS = 'animate-fade-up max-sm:p-4!'

const audLabel = (a: Auditoria) => `${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano}`

const COLUMNS: Column<Avaliacao>[] = [
  {
    key: 'sigla',
    header: 'Sigla',
    render: (r) => (
      <div className="min-w-0">
        <span className="whitespace-nowrap font-mono text-[13px] font-semibold tracking-tight text-fg">{r.sigla}</span>
        <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-muted [overflow-wrap:anywhere] md:hidden">{r.descricao}</p>
        <InlineScores row={r} showPct className="mt-1.5 md:hidden" />
      </div>
    ),
  },
  {
    key: 'descricao',
    header: 'Descrição',
    hideBelow: 'md',
    render: (r) => (
      <div className="min-w-[11rem]">
        <p className="line-clamp-2 text-[13.5px] leading-snug text-fg" title={r.descricao}>
          {r.descricao}
        </p>
        <InlineScores row={r} className="mt-1.5 xl:hidden" />
      </div>
    ),
  },
  {
    key: 'grupo',
    header: 'Grupo',
    hideBelow: 'xl',
    render: (r) => (r.grupo ? <Badge tone="neutral">{r.grupo}</Badge> : <span className="text-subtle">—</span>),
  },
  {
    key: 'percentual',
    header: 'Confiança',
    hideBelow: 'sm',
    render: (r) => (
      <div>
        <ConfiancaMeter value={r.percentual} />
        {r.situacao_confianca !== 'CALCULADA' && (
          <p
            className={cn('mt-0.5 text-[11px]', r.situacao_confianca === 'PARCIAL' ? 'text-warning-ink' : 'text-subtle')}
            title={ROTULO_SITUACAO_CONFIANCA[r.situacao_confianca]}
          >
            {r.situacao_confianca === 'PARCIAL'
              ? `parcial · ${pluralize(r.controles_pendentes, 'CT pendente', 'CTs pendentes')}`
              : r.situacao_confianca === 'INFORMADA'
                ? 'informada'
                : r.situacao_confianca === 'NAO_APLICAVEL'
                  ? 'N/A (controles N/A)'
                  : 'pendente'}
          </p>
        )}
      </div>
    ),
  },
  { key: 'ac', header: 'AC', align: 'center', hideBelow: 'xl', render: (r) => <ScoreDots value={r.ac} kind="AC" /> },
  { key: 'ae', header: 'AE', align: 'center', hideBelow: 'xl', render: (r) => <ScoreDots value={r.ae} kind="AE" /> },
  { key: 'nota', header: 'Certificação', align: 'center', render: (r) => <NotaBadge nota={r.nota} title={descricaoNota(r.nota)} /> },
]

export default function AvaliacaoPage() {
  const { selected } = useAuditoria()
  if (selected) return <AvaliacaoView key={selected.id} auditoria={selected} />
  return (
    <>
      <PageHeader title={TITLE} icon={Gauge} description="Confiança, exatidão e certificação das informações (Guia, Etapas 3 a 5)." />
      <RequireAuditoria>{null}</RequireAuditoria>
    </>
  )
}

/** Texto curto onde o KPI fica estreito: celular (2 colunas) e, com `tight`, a faixa xl–1400px (4 colunas). */
function ShortLabel({ short, full, tight }: { short: string; full: string; tight?: boolean }) {
  return (
    <>
      <span className={tight ? 'sm:hidden xl:inline min-[1400px]:hidden' : 'sm:hidden'}>{short}</span>
      <span className={tight ? 'hidden sm:inline xl:hidden min-[1400px]:inline' : 'hidden sm:inline'}>{full}</span>
    </>
  )
}

type FormState = { mode: 'create' } | { mode: 'edit'; row: Avaliacao } | null

function AvaliacaoView({ auditoria }: { auditoria: Auditoria }) {
  const audId = auditoria.id
  const { reload: reloadAuditorias } = useAuditoria()
  const toast = useToast()
  const confirm = useConfirm()
  const { active: novoAtivo, clear: clearNovo } = useQueryFlag('novo')
  const { active: importarAtivo, clear: clearImportar } = useQueryFlag('importar')

  const av = useFetch(() => api.avaliacoes(audId), [audId])
  const ind = useFetch(() => api.ref.listar('indicadores'), [])
  const rows = av.data

  const [grupo, setGrupo] = useState('')
  const [notaF, setNotaF] = useState<NotaFiltro>('todas')
  const [form, setForm] = useState<FormState>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [highlight, setHighlight] = useState<number | null>(null)
  const [detalheId, setDetalheId] = useState<number | null>(null)
  const detalhe = useMemo(() => rows?.find((r) => r.id === detalheId) ?? null, [rows, detalheId])
  const [recalculando, setRecalculando] = useState(false)
  const metodologia = METODOLOGIAS.find((m) => m.value === auditoria.metodologia)

  const recalcular = async () => {
    setRecalculando(true)
    try {
      await api.recalcular(audId)
      await av.reload()
      toast.success('Certificação recalculada pela metodologia')
    } catch (e) {
      toast.error('Não foi possível recalcular', { description: errorMessage(e) })
    } finally {
      setRecalculando(false)
    }
  }

  // atalhos ?novo=1 / ?importar=1 (Início): abrem o modal e saem da URL
  const [flags, setFlags] = useState({ novo: false, importar: false })
  if (flags.novo !== novoAtivo || flags.importar !== importarAtivo) {
    if (novoAtivo && !flags.novo) setForm({ mode: 'create' })
    if (importarAtivo && !flags.importar) setImportOpen(true)
    setFlags({ novo: novoAtivo, importar: importarAtivo })
  }
  useEffect(() => {
    if (novoAtivo) clearNovo()
  }, [novoAtivo, clearNovo])
  useEffect(() => {
    if (importarAtivo) clearImportar()
  }, [importarAtivo, clearImportar])

  const stats = useMemo(() => resumir(rows ?? []), [rows])

  const grupoOptions = useMemo(() => {
    const set = new Set<string>()
    let semGrupo = false
    for (const r of rows ?? []) {
      if (r.grupo) set.add(r.grupo)
      else semGrupo = true
    }
    const opts = [...set].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((g) => ({ value: g, label: g }))
    return [{ value: '', label: 'Todos os grupos' }, ...opts, ...(semGrupo ? [{ value: SEM_GRUPO, label: 'Sem grupo' }] : [])]
  }, [rows])

  const porGrupo = useMemo(() => (rows ?? []).filter((r) => matchGrupo(r.grupo, grupo)), [rows, grupo])
  const filtered = useMemo(() => porGrupo.filter((r) => matchNota(r.nota, notaF)), [porGrupo, notaF])
  const filtering = grupo !== '' || notaF !== 'todas'

  const notaOptions = useMemo(() => {
    const counts: Record<NotaFiltro, number> = { todas: porGrupo.length, alta: 0, media: 0, baixa: 0, sem: 0 }
    for (const r of porGrupo) counts[notaBucket(r.nota)]++
    // contagem só a partir de sm: no celular as 5 opções precisam caber na largura
    return NOTA_FILTROS.map((o) => ({
      value: o.value,
      label: (
        <>
          {o.label}
          <span
            className={cn(
              'hidden rounded-full px-1.5 text-[11px] font-semibold tabular-nums leading-[18px] transition-colors sm:inline',
              o.value === notaF ? 'bg-primary/10 text-primary-ink' : 'bg-border/70 text-muted',
            )}
          >
            {counts[o.value]}
          </span>
        </>
      ),
    }))
  }, [porGrupo, notaF])

  const clearFilters = () => {
    setGrupo('')
    setNotaF('todas')
  }

  // linha salva fora dos filtros atuais → limpa filtros para que apareça destacada
  const reveal = (row: Avaliacao) => {
    if (!matchGrupo(row.grupo, grupo) || !matchNota(row.nota, notaF)) clearFilters()
    setHighlight(row.id)
  }

  const novoIndicador = useNovoIndicador(ind.data, (created) =>
    ind.setData((list) => [...(list ?? []), created].sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { numeric: true }))),
  )

  // ---------------------------------------------------------------- formulário

  const editing = form?.mode === 'edit' ? form.row : null
  const avaliados = useMemo(() => new Set((rows ?? []).map((r) => r.indicador_id)), [rows])
  const indicadorOptions: FieldOption[] = useMemo(
    () =>
      (ind.data ?? []).map((i: Indicador) => ({
        value: i.id,
        label: indicadorLabel(i),
        hint: avaliados.has(i.id) && i.id !== editing?.indicador_id ? 'já avaliado' : undefined,
      })),
    [ind.data, avaliados, editing],
  )

  const fields: FormField[] = [
    {
      name: 'indicador_id',
      label: 'Informação do SNIS/SINISA',
      type: 'combobox',
      required: true,
      colSpan: 2,
      options: indicadorOptions,
      placeholder: ind.loading ? 'Carregando informações…' : 'Busque por sigla ou descrição…',
      onCreateOption: novoIndicador.create,
      createLabel: 'Cadastrar informação',
      help: ind.error
        ? `Não foi possível carregar as informações: ${ind.error}`
        : 'Não encontrou? Digite a sigla ou a descrição para cadastrar uma nova informação.',
    },
    {
      name: 'percentual',
      label: 'Percentual de confiança informado',
      type: 'percent',
      placeholder: 'Ex.: 83,5',
      help:
        editing && editing.controles_avaliados > 0
          ? `Ignorado: a confiança é calculada pelos ${pluralize(editing.controles_avaliados, 'controle classificado', 'controles classificados')}`
          : 'Só vale enquanto nenhum CT vinculado estiver classificado (0 a 100%)',
    },
    {
      name: 'ae',
      label: 'AE informada',
      type: 'segmented',
      options: NIVEL_OPTIONS,
      help:
        auditoria.metodologia === 'TRANSICAO_SINISA'
          ? 'Ignorada: na transição SNIS → SINISA a exatidão não é avaliada neste ciclo'
          : editing && editing.testes > 0
            ? 'Ignorada: a exatidão é calculada pelos testes registrados'
            : 'Só vale enquanto não houver testes de exatidão registrados',
    },
  ]

  const formInitial = editing
    ? {
        indicador_id: editing.indicador_id,
        percentual: editing.percentual_informado,
        ae: editing.ae_informado ?? '',
      }
    : undefined

  const submit = async (values: Record<string, unknown>) => {
    const body = toAvaliacaoInput(values)
    const saved = editing ? await api.atualizarAvaliacao(editing.id, body) : await api.criarAvaliacao(audId, body)
    av.setData((list) => upsertSorted(list, saved))
    reveal(saved)
    if (!editing) void reloadAuditorias()
  }

  // ---------------------------------------------------------------- exclusão (com desfazer)

  const restore = async (items: Avaliacao[]) => {
    const results = await Promise.allSettled(items.map((r) => api.criarAvaliacao(audId, rowToInput(r))))
    const ok = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    await av.reload()
    void reloadAuditorias()
    if (ok[0]) setHighlight(ok[0].id)
    if (ok.length === items.length) {
      toast.success(
        items.length === 1 ? `Avaliação ${items[0].sigla} restaurada` : pluralize(ok.length, 'avaliação restaurada', 'avaliações restauradas'),
      )
    } else {
      const fail = results.find((r): r is PromiseRejectedResult => r.status === 'rejected')
      toast.error(`Não foi possível restaurar ${pluralize(items.length - ok.length, 'avaliação', 'avaliações')}`, {
        description: errorMessage(fail?.reason),
      })
    }
  }

  const remove = async (row: Avaliacao) => {
    const ok = await confirm({
      title: `Excluir a avaliação de ${row.sigla}?`,
      description: 'O indicador continua cadastrado; só a avaliação desta auditoria é removida.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await api.excluirAvaliacao(row.id)
      av.setData((list) => list?.filter((r) => r.id !== row.id) ?? list)
      void reloadAuditorias()
      toast.success(`Avaliação ${row.sigla} excluída`, {
        duration: 7000,
        action: { label: 'Desfazer', onClick: () => void restore([row]) },
      })
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  const removeMany = async (sel: Avaliacao[], clear: () => void) => {
    const siglas = sel.map((r) => r.sigla)
    const ok = await confirm({
      title: `Excluir ${pluralize(sel.length, 'avaliação', 'avaliações')}?`,
      description: `${siglas.slice(0, 6).join(', ')}${siglas.length > 6 ? ` e mais ${siglas.length - 6}` : ''}. Os indicadores continuam cadastrados.`,
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const { excluidos } = await api.excluirLote(
        'avaliacoes',
        sel.map((r) => r.id),
      )
      clear()
      await av.reload()
      void reloadAuditorias()
      toast.success(pluralize(excluidos, 'avaliação excluída', 'avaliações excluídas'), {
        duration: 7000,
        action: { label: 'Desfazer', onClick: () => void restore(sel) },
      })
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  // ---------------------------------------------------------------- render

  const loading = av.loading
  const hasRows = !!rows?.length
  const pctTone = faixaTone(stats.mediaPercentual)

  const empty = hasRows ? (
    <EmptyState
      compact
      icon={FilterX}
      title="Nenhuma avaliação com esses filtros"
      description="Ajuste o grupo ou a faixa de nota para ver outras avaliações."
      action={
        <Button variant="outline" size="sm" icon={FilterX} onClick={clearFilters}>
          Limpar filtros
        </Button>
      }
    />
  ) : (
    <EmptyState
      icon={Gauge}
      title="Nenhuma informação no escopo desta auditoria"
      description="Inclua as informações a certificar uma a uma ou importe uma planilha com as siglas. A confiança é calculada pelos controles (CT) classificados; a exatidão, pelos testes substantivos."
      action={
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>
            Importar planilha
          </Button>
          <Button icon={Plus} onClick={() => setForm({ mode: 'create' })}>
            Nova avaliação
          </Button>
        </div>
      }
    />
  )

  return (
    <>
      <PageHeader
        title={TITLE}
        icon={Gauge}
        description={
          <>
            Confiança (AC), exatidão (AE) e certificação das informações, calculadas pela metodologia do Guia ·{' '}
            <span className="font-medium text-fg">{audLabel(auditoria)}</span>
          </>
        }
        actions={
          <>
            <Button variant="ghost" icon={RefreshCw} loading={recalculando} onClick={() => void recalcular()}>
              Recalcular
            </Button>
            <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>
              Importar
            </Button>
            <Button icon={Plus} onClick={() => setForm({ mode: 'create' })}>
              Incluir informação
            </Button>
          </>
        }
      />

      <div className="space-y-6">
        {metodologia && (
          <p className="flex items-start gap-2 rounded-xl bg-primary/5 px-4 py-3 text-sm text-fg ring-1 ring-inset ring-primary/15">
            <Info size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
            <span>
              <strong className="font-semibold">{metodologia.label}.</strong> {metodologia.descricao}
              {auditoria.metodologia === 'SNIS' &&
                ` Exatidão: alta até ${fmtDec(auditoria.exatidao_alto_max, 1)}%, média até ${fmtDec(auditoria.exatidao_medio_max, 1)}% de desvio.`}{' '}
              Clique numa informação para ver a memória de cálculo
              {auditoria.metodologia === 'SNIS' ? ' e registrar os testes de exatidão' : ''}.
              {hasRows && (stats.confiancaPendente > 0 || (auditoria.metodologia === 'SNIS' && stats.exatidaoPendente > 0)) && (
                <span className="text-warning-ink">
                  {' '}
                  Pendências: {pluralize(stats.confiancaPendente, 'informação com confiança pendente/parcial', 'informações com confiança pendente/parcial')}
                  {auditoria.metodologia === 'SNIS' && `, ${pluralize(stats.exatidaoPendente, 'com exatidão pendente', 'com exatidão pendente')}`}.
                </span>
              )}
            </span>
          </p>
        )}
        <section aria-label="Indicadores-chave" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard
            label={<ShortLabel short="Informações" full="Informações no escopo" tight />}
            value={stats.total}
            icon={ListChecks}
            tone="primary"
            loading={loading}
            hint={
              stats.grupos
                ? `${pluralize(stats.grupos, 'grupo')} · ${fmtInt(ind.data?.length ?? 0)} cadastrados`
                : `${fmtInt(ind.data?.length ?? 0)} indicadores cadastrados`
            }
            className={KPI_CLASS}
          />
          <KpiCard
            label={<ShortLabel short="Confiança" full="Confiança média" />}
            value={stats.mediaPercentual}
            format={(n) => fmtPct(n, 1)}
            icon={ShieldCheck}
            tone={pctTone === 'neutral' ? 'primary' : pctTone}
            progress={stats.mediaPercentual ?? 0}
            loading={loading}
            hint={hasRows ? `${fmtInt(stats.porFaixa.alta)} com confiança alta (> 75%)` : 'Sem avaliações'}
            className={KPI_CLASS}
            style={{ animationDelay: '60ms' }}
          />
          <KpiCard
            label={<ShortLabel short="Certificação" full="Certificação média" />}
            value={stats.mediaNota}
            format={(n) => fmtDec(n, 1)}
            icon={Award}
            tone={notaTone(stats.mediaNota) === 'neutral' ? 'primary' : notaTone(stats.mediaNota)}
            loading={loading}
            hint={
              hasRows ? (
                auditoria.metodologia === 'TRANSICAO_SINISA' ? (
                  'Escala 1 a 3 (transição SINISA)'
                ) : (
                  <ShortLabel short={`Média · ${fmtInt(stats.notaMaxima)} nota 7`} full={`${fmtInt(stats.notaMaxima)} com nota 7 (máxima)`} />
                )
              ) : (
                'Sem avaliações'
              )
            }
            className={KPI_CLASS}
            style={{ animationDelay: '120ms' }}
          />
          <KpiCard
            label={<ShortLabel short="NC" full="Não certificadas (NC)" />}
            // como botão, o conteúdo ficaria centralizado na vertical
            className={cn(KPI_CLASS, 'flex flex-col')}
            value={stats.semNota}
            icon={CircleDashed}
            tone={stats.semNota ? 'warning' : 'neutral'}
            loading={loading}
            active={notaF === 'sem'}
            onClick={hasRows ? () => setNotaF((f) => (f === 'sem' ? 'todas' : 'sem')) : undefined}
            hint={
              notaF === 'sem'
                ? 'Filtro ativo · clique para limpar'
                : stats.semNota
                  ? 'Clique para filtrar'
                  : hasRows
                    ? 'Todas as informações certificadas'
                    : 'Sem avaliações'
            }
            style={{ animationDelay: '180ms' }}
          />
        </section>

        <DataTable
          rows={filtered}
          columns={COLUMNS}
          rowKey={(r) => r.id}
          loading={loading}
          error={av.error}
          onRetry={() => void av.reload()}
          searchPlaceholder="Buscar sigla ou descrição…"
          filters={
            hasRows && (
              <>
                {grupoOptions.length > 2 && (
                  <Select
                    size="sm"
                    aria-label="Filtrar por grupo"
                    value={grupo}
                    onChange={(e) => setGrupo(e.target.value)}
                    options={grupoOptions}
                    className="w-full sm:w-44"
                  />
                )}
                <SegmentedControl<NotaFiltro> size="sm" aria-label="Filtrar por nota final" value={notaF} onChange={setNotaF} options={notaOptions} />
                {filtering && (
                  <Button variant="ghost" size="sm" icon={FilterX} onClick={clearFilters}>
                    Limpar
                  </Button>
                )}
              </>
            )
          }
          toolbarActions={av.refreshing && <Spinner size="sm" label="Atualizando" className="text-muted" />}
          selectable
          bulkActions={(sel, clear) => (
            <Button variant="danger" size="sm" icon={Trash2} onClick={() => void removeMany(sel, clear)}>
              Excluir
            </Button>
          )}
          rowActions={(r) => (
            <>
              {/* no celular, tocar na linha já abre a edição */}
              <IconButton
                icon={Pencil}
                label={`Editar valores informados de ${r.sigla}`}
                size="sm"
                className="hidden sm:inline-flex"
                onClick={() => setForm({ mode: 'edit', row: r })}
              />
              <IconButton
                icon={Trash2}
                label={`Excluir avaliação de ${r.sigla}`}
                size="sm"
                className="hover:bg-danger/10 hover:text-danger-ink"
                onClick={() => void remove(r)}
              />
            </>
          )}
          onRowClick={(r) => setDetalheId(r.id)}
          empty={empty}
          pageSize={50}
          initialSort={{ key: 'sigla', dir: 'asc' }}
          highlightId={highlight}
          exportName={`avaliacoes-${auditoria.prestadora_sigla.toLowerCase()}-${auditoria.ano}`}
          caption="Avaliações de confiança e exatidão dos indicadores"
        />

        {hasRows && (
          <section aria-label="Resumo das avaliações" className="grid gap-4 xl:grid-cols-5">
            <NotasChart
              porNota={stats.porNota}
              semNota={stats.semNota}
              filtro={notaF}
              className="animate-fade-up xl:col-span-3"
            />
            <ConfiancaCard stats={stats} className="animate-fade-up [animation-delay:80ms] xl:col-span-2" />
          </section>
        )}
      </div>

      <FormModal
        open={form !== null}
        onClose={() => setForm(null)}
        title={editing ? `Valores informados · ${editing.sigla}` : 'Incluir informação no escopo'}
        description={
          editing
            ? `${editing.descricao}. AC, AE efetiva e certificação são calculados pela metodologia do Guia.`
            : `Auditoria ${audLabel(auditoria)}. AC, AE e certificação são calculados pela metodologia do Guia.`
        }
        icon={Gauge}
        fields={fields}
        initial={formInitial}
        submitLabel={editing ? 'Salvar alterações' : 'Incluir informação'}
        successMessage={editing ? 'Valores atualizados' : 'Informação incluída'}
        onSubmit={submit}
      />
      {novoIndicador.modal}

      <AvaliacaoDrawer
        auditoria={auditoria}
        row={detalhe}
        open={detalheId !== null}
        onClose={() => setDetalheId(null)}
        onEdit={(r) => setForm({ mode: 'edit', row: r })}
        onChanged={() => void av.reload()}
      />

      <ImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Importar avaliações"
        entityLabel="avaliações"
        description={
          <>
            Atualiza pela <strong className="font-semibold text-fg">Sigla</strong> da informação na auditoria{' '}
            {audLabel(auditoria)}. Informações ainda não cadastradas são criadas quando a Descrição vier preenchida. AC e
            certificação da planilha são ignorados: o sistema calcula pela metodologia do Guia.
          </>
        }
        columns={IMPORT_COLUMNS}
        keyColumns={['sigla']}
        templateName="avaliacoes"
        onImport={(data, modo) => api.importarAvaliacoes(audId, data as unknown as AvaliacaoImportRow[], modo)}
        onDone={() => {
          void av.reload()
          void ind.reload()
          void reloadAuditorias()
        }}
      />
    </>
  )
}

/** @deprecated Compatibilidade temporária: as páginas antigas de Solicitações/Evidências ainda importam isto. */
export function StateRow({ cols, children, error }: { cols: number; children: ReactNode; error?: boolean }) {
  return (
    <tr>
      <td colSpan={cols} className={error ? 'px-4 py-10 text-center text-danger-ink' : 'px-4 py-10 text-center text-subtle'}>
        {children}
      </td>
    </tr>
  )
}
