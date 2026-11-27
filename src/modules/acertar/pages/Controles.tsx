// Avaliação de confiança — classificação dos testes de controle (Guia, Etapa 3).
// Cada CT vinculado às informações da auditoria recebe um nível de implementação (IM/PI/NI/N/A): pela
// classificação do auditor (com papel de trabalho) ou, sem ela, pelo resultado dos atributos. Também aplica o
// parecer do auditor independente e o congelamento de resultados de auditorias anteriores.
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Building2, ClipboardCheck, FilterX, Info, ListChecks, ShieldCheck, Snowflake, Undo2 } from 'lucide-react'
import {
  api,
  STATUS_ATRIBUTO,
  type AtributoCT,
  type Auditoria,
  type ClassificacaoCTInput,
  type ControleTeste,
  type StatusAtributo,
} from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtInt, pluralize } from '../lib/format'
import {
  AMOSTRA_CONTROLE,
  ANOS_VALIDADE_CONGELAMENTO,
  FONTES_CLASSIFICACAO,
  NIVEIS_IMPLEMENTACAO,
  VERSOES_GUIA,
  amostraControle,
  congelamentoValido,
  type FonteClassificacao,
  type NivelImplementacao,
} from '../lib/metodologia'
import { errorMessage, useFetch } from '../lib/useFetch'
import {
  Badge,
  Button,
  Checkbox,
  DataTable,
  Drawer,
  EmptyState,
  Field,
  Input,
  KpiCard,
  Modal,
  PageHeader,
  RequireAuditoria,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  useConfirm,
  useToast,
  type Column,
} from '../components/ui'
import { FonteBadge, NivelImplementacaoBadge } from '../components/metodologia/Badges'

const TITLE = 'Avaliação de confiança (testes de controle)'
const audLabel = (a: Auditoria) => `${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano}`

type NivelFiltro = 'todos' | NivelImplementacao | 'EM'

export default function ControlesPage() {
  const { selected } = useAuditoria()
  if (selected) return <ControlesView key={selected.id} auditoria={selected} />
  return (
    <>
      <PageHeader title={TITLE} icon={ShieldCheck} description="Classificação dos controles (IM/PI/NI/N/A) e papéis de trabalho (Guia, Etapa 3)." />
      <RequireAuditoria>{null}</RequireAuditoria>
    </>
  )
}

const COLUMNS: Column<ControleTeste>[] = [
  {
    key: 'ct',
    header: 'CT',
    render: (r) => (
      <div className="min-w-0">
        <span className="whitespace-nowrap font-mono text-[13px] font-semibold text-fg">{r.ct}</span>
        <p className="mt-0.5 truncate text-xs text-muted md:hidden">{r.processo ?? '—'}</p>
      </div>
    ),
  },
  { key: 'processo', header: 'Processo', hideBelow: 'md', render: (r) => <span className="text-sm">{r.processo ?? '—'}</span> },
  {
    key: 'objetivo',
    header: 'Objetivo',
    hideBelow: 'xl',
    render: (r) => (
      <span className="text-sm text-muted">
        {r.objetivo ?? '—'}
        {r.tipo ? ` · ${r.tipo}` : ''}
      </span>
    ),
  },
  {
    key: 'dados',
    header: 'Informações',
    align: 'center',
    hideBelow: 'lg',
    value: (r) => r.dados_vinculados.length,
    render: (r) => (
      <span className="tabular-nums text-sm" title={r.dados_vinculados.join(', ')}>
        {r.dados_vinculados.length}
      </span>
    ),
  },
  {
    key: 'origem',
    header: 'Origem',
    hideBelow: 'sm',
    value: (r) => r.classificacao?.fonte ?? (r.origem === 'atributos' ? 'atributos' : ''),
    render: (r) =>
      r.origem === 'classificacao' && r.classificacao ? (
        <FonteBadge fonte={r.classificacao.fonte} ano={r.classificacao.origem_ano} />
      ) : r.origem === 'atributos' ? (
        <Badge tone="neutral">{pluralize(r.atributos.length, 'atributo')}</Badge>
      ) : (
        <span className="text-subtle">—</span>
      ),
  },
  {
    key: 'nivel',
    header: 'Nível',
    align: 'center',
    value: (r) => r.nivel ?? 'EM',
    render: (r) => <NivelImplementacaoBadge nivel={r.nivel} curto />,
  },
]

function ControlesView({ auditoria }: { auditoria: Auditoria }) {
  const audId = auditoria.id
  const { reload: reloadAuditorias } = useAuditoria()
  const ctl = useFetch(() => api.controles(audId), [audId])
  const rows = ctl.data
  const [nivelF, setNivelF] = useState<NivelFiltro>('todos')
  const [processoF, setProcessoF] = useState('')
  const [aberto, setAberto] = useState<string | null>(null)
  const [modal, setModal] = useState<'auditor' | 'congelar' | null>(null)

  const contagem = useMemo(() => {
    const c: Record<NivelFiltro, number> = { todos: 0, IM: 0, PI: 0, NI: 0, NA: 0, EM: 0 }
    for (const r of rows ?? []) {
      c.todos++
      c[r.nivel ?? 'EM']++
    }
    return c
  }, [rows])

  const processos = useMemo(
    () => [...new Set((rows ?? []).map((r) => r.processo).filter((p): p is string => !!p))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [rows],
  )
  const filtered = useMemo(
    () =>
      (rows ?? []).filter(
        (r) => (nivelF === 'todos' || (r.nivel ?? 'EM') === nivelF) && (!processoF || r.processo === processoF),
      ),
    [rows, nivelF, processoF],
  )
  const atual = useMemo(() => rows?.find((r) => r.ct === aberto) ?? null, [rows, aberto])

  const atualizarLinha = (row: ControleTeste) => ctl.setData((list) => list?.map((r) => (r.ct === row.ct ? row : r)) ?? list)
  const aposMudanca = () => {
    void ctl.reload()
    void reloadAuditorias()
  }

  const filtering = nivelF !== 'todos' || processoF !== ''
  const nivelOptions = (['todos', 'IM', 'PI', 'NI', 'NA', 'EM'] as NivelFiltro[]).map((v) => ({
    value: v,
    label: v === 'todos' ? 'Todos' : v === 'NA' ? 'N/A' : v === 'EM' ? 'Em auditoria' : v,
    count: contagem[v],
  }))

  return (
    <>
      <PageHeader
        title={TITLE}
        icon={ShieldCheck}
        description={
          <>
            Nível de implementação de cada controle e papéis de trabalho ·{' '}
            <span className="font-medium text-fg">{audLabel(auditoria)}</span>
          </>
        }
        actions={
          <>
            <Button variant="outline" icon={Snowflake} onClick={() => setModal('congelar')}>
              Congelar resultado anterior
            </Button>
            <Button variant="outline" icon={Building2} onClick={() => setModal('auditor')}>
              Parecer do auditor independente
            </Button>
          </>
        }
      />

      <div className="space-y-6">
        <p className="flex items-start gap-2 rounded-xl bg-primary/5 px-4 py-3 text-sm text-fg ring-1 ring-inset ring-primary/15">
          <Info size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden />
          <span>
            O percentual de confiança de cada informação é a média ponderada dos seus controles: <strong>IM 100%</strong>,{' '}
            <strong>PI 50%</strong>, <strong>NI 0%</strong>; N/A fica fora (só para controles sem nenhuma informação declarada).
            Sem classificação do auditor, vale o resultado dos atributos. Um controle só é IM se a amostra não tiver desvios
            (segunda amostra = o dobro, descartando a primeira).{' '}
            <span className="text-muted">
              Catálogo: {VERSOES_GUIA.find((v) => v.value === auditoria.versao_guia)?.label ?? auditoria.versao_guia}.
            </span>
          </span>
        </p>

        <section aria-label="Resumo dos controles" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-5">
          <KpiCard label="Controles" value={contagem.todos} icon={ListChecks} tone="primary" loading={ctl.loading} hint="Vinculados às informações" />
          <KpiCard label="Implementados" value={contagem.IM} tone="success" loading={ctl.loading} onClick={() => setNivelF((f) => (f === 'IM' ? 'todos' : 'IM'))} active={nivelF === 'IM'} />
          <KpiCard label="Parciais" value={contagem.PI} tone="warning" loading={ctl.loading} onClick={() => setNivelF((f) => (f === 'PI' ? 'todos' : 'PI'))} active={nivelF === 'PI'} />
          <KpiCard label="Não implementados" value={contagem.NI} tone="danger" loading={ctl.loading} onClick={() => setNivelF((f) => (f === 'NI' ? 'todos' : 'NI'))} active={nivelF === 'NI'} />
          <KpiCard
            label="Em auditoria"
            value={contagem.EM}
            tone={contagem.EM ? 'info' : 'neutral'}
            loading={ctl.loading}
            onClick={() => setNivelF((f) => (f === 'EM' ? 'todos' : 'EM'))}
            active={nivelF === 'EM'}
            hint={contagem.EM ? 'Deixam a confiança parcial' : 'Todos classificados'}
          />
        </section>

        <DataTable
          rows={filtered}
          columns={COLUMNS}
          rowKey={(r) => r.ct}
          loading={ctl.loading}
          error={ctl.error}
          onRetry={() => void ctl.reload()}
          searchPlaceholder="Buscar CT ou processo…"
          filters={
            !!rows?.length && (
              <>
                <SegmentedControl<NivelFiltro> size="sm" aria-label="Filtrar por nível" value={nivelF} onChange={setNivelF} options={nivelOptions} />
                {processos.length > 1 && (
                  <Select
                    size="sm"
                    aria-label="Filtrar por processo"
                    value={processoF}
                    onChange={(e) => setProcessoF(e.target.value)}
                    options={[{ value: '', label: 'Todos os processos' }, ...processos.map((p) => ({ value: p, label: p }))]}
                    className="w-full sm:w-56"
                  />
                )}
                {filtering && (
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={FilterX}
                    onClick={() => {
                      setNivelF('todos')
                      setProcessoF('')
                    }}
                  >
                    Limpar
                  </Button>
                )}
              </>
            )
          }
          onRowClick={(r) => setAberto(r.ct)}
          empty={
            <EmptyState
              icon={ShieldCheck}
              title={rows?.length ? 'Nenhum controle com esses filtros' : 'Nenhum controle nesta auditoria'}
              description={
                rows?.length
                  ? 'Ajuste os filtros para ver outros controles.'
                  : 'Inclua as informações a certificar na Avaliação AC + AE: os CTs do catálogo vinculados a elas aparecem aqui.'
              }
            />
          }
          pageSize={50}
          initialSort={{ key: 'ct', dir: 'asc' }}
          highlightId={aberto}
          exportName={`controles-${auditoria.prestadora_sigla.toLowerCase()}-${auditoria.ano}`}
          caption="Testes de controle e nível de implementação"
        />
      </div>

      <ControleDrawer auditoria={auditoria} row={atual} onClose={() => setAberto(null)} onSaved={atualizarLinha} onChanged={aposMudanca} />
      <AuditorIndependenteModal
        open={modal === 'auditor'}
        auditoria={auditoria}
        controles={rows ?? []}
        onClose={() => setModal(null)}
        onDone={aposMudanca}
      />
      <CongelarModal open={modal === 'congelar'} auditoria={auditoria} onClose={() => setModal(null)} onDone={aposMudanca} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Gaveta do controle: catálogo, atributos e papel de trabalho
// ---------------------------------------------------------------------------

function Secao({ title, children, actions }: { title: ReactNode; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-subtle">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

function ControleDrawer({
  auditoria,
  row,
  onClose,
  onSaved,
  onChanged,
}: {
  auditoria: Auditoria
  row: ControleTeste | null
  onClose: () => void
  onSaved: (r: ControleTeste) => void
  onChanged: () => void
}) {
  return (
    <Drawer
      open={!!row}
      onClose={onClose}
      width={720}
      icon={ClipboardCheck}
      title={row ? `${row.ct} · ${row.processo ?? 'controle'}` : ''}
      description={row ? [row.objetivo, row.tipo].filter(Boolean).join(' · ') || undefined : undefined}
    >
      {row && <ControleConteudo key={row.ct} auditoria={auditoria} row={row} onSaved={onSaved} onChanged={onChanged} />}
    </Drawer>
  )
}

type Papel = {
  nivel: NivelImplementacao | ''
  fonte: FonteClassificacao
  periodicidade: string
  populacao: string
  amostra: string
  segunda_amostra: boolean
  desvios: string
  procedimentos: string
  conclusao: string
}

function ControleConteudo({
  auditoria,
  row,
  onSaved,
  onChanged,
}: {
  auditoria: Auditoria
  row: ControleTeste
  onSaved: (r: ControleTeste) => void
  onChanged: () => void
}) {
  const toast = useToast()
  const confirm = useConfirm()
  const c = row.classificacao
  const [p, setP] = useState<Papel>(() => ({
    nivel: c?.nivel ?? '',
    fonte: c?.fonte ?? 'TESTE',
    periodicidade: c?.periodicidade ?? '',
    populacao: c?.populacao === null || c?.populacao === undefined ? '' : String(c.populacao),
    amostra: c?.amostra === null || c?.amostra === undefined ? '' : String(c.amostra),
    segunda_amostra: c?.segunda_amostra ?? false,
    desvios: c?.desvios === null || c?.desvios === undefined ? '' : String(c.desvios),
    procedimentos: c?.procedimentos ?? '',
    conclusao: c?.conclusao ?? '',
  }))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const set = <K extends keyof Papel>(k: K, v: Papel[K]) => setP((x) => ({ ...x, [k]: v }))
  const sugestao = amostraControle(p.periodicidade, p.segunda_amostra)
  const fontes = FONTES_CLASSIFICACAO.filter((f) => f.value !== 'CONGELADO' || c?.fonte === 'CONGELADO')

  const inteiro = (s: string, rotulo: string): number | null => {
    if (s.trim() === '') return null
    const n = Number(s)
    if (!Number.isInteger(n) || n < 0) throw new Error(`${rotulo}: informe um número inteiro`)
    return n
  }

  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    let body: ClassificacaoCTInput
    try {
      body = {
        nivel: p.nivel || null,
        fonte: p.fonte,
        origem_auditoria_id: p.fonte === 'CONGELADO' ? (c?.origem_auditoria_id ?? null) : null,
        periodicidade: p.periodicidade || null,
        populacao: inteiro(p.populacao, 'População'),
        amostra: inteiro(p.amostra, 'Amostra'),
        segunda_amostra: p.segunda_amostra,
        desvios: inteiro(p.desvios, 'Desvios'),
        procedimentos: p.procedimentos.trim() || null,
        conclusao: p.conclusao.trim() || null,
      }
    } catch (e2) {
      return setErro(errorMessage(e2))
    }
    if (body.nivel === 'IM' && body.desvios) {
      const ok = await confirm({
        title: 'Classificar como Implementado com desvios na amostra?',
        description:
          'Pelo Guia, o controle só é considerado implementado se não houver desvios na amostra analisada (ou na segunda amostra, com o dobro do tamanho).',
        confirmLabel: 'Classificar mesmo assim',
      })
      if (!ok) return
    }
    setSalvando(true)
    try {
      const saved = await api.classificarControle(auditoria.id, row.ct, body)
      onSaved(saved)
      onChanged()
      toast.success(`${row.ct} classificado`, { description: 'As informações vinculadas foram recalculadas.' })
    } catch (e2) {
      setErro(errorMessage(e2))
    } finally {
      setSalvando(false)
    }
  }

  const remover = async () => {
    const ok = await confirm({
      title: `Remover a classificação de ${row.ct}?`,
      description: 'O controle volta a valer pelo resultado dos atributos (e o papel de trabalho é apagado).',
      confirmLabel: 'Remover',
      tone: 'danger',
    })
    if (!ok) return
    try {
      const saved = await api.removerClassificacao(auditoria.id, row.ct)
      onSaved(saved)
      onChanged()
      toast.success('Classificação removida')
    } catch (e2) {
      toast.error('Não foi possível remover', { description: errorMessage(e2) })
    }
  }

  const mudarAtributo = async (a: AtributoCT, status: StatusAtributo) => {
    try {
      await api.atualizarAtributo(a.id, status)
      onChanged()
    } catch (e2) {
      toast.error('Não foi possível alterar o atributo', { description: errorMessage(e2) })
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center gap-2">
        <NivelImplementacaoBadge nivel={row.nivel} />
        {row.origem === 'classificacao' && c ? <FonteBadge fonte={c.fonte} ano={c.origem_ano} /> : row.origem === 'atributos' ? <Badge tone="neutral">pelos atributos</Badge> : null}
        {row.auditor_independente && <Badge tone="accent">Elegível ao parecer do auditor independente</Badge>}
        {!row.no_catalogo && <Badge tone="warning">Fora do catálogo</Badge>}
      </div>

      {(row.atividade || row.criterios) && (
        <Secao title="Atividade de controle e critérios (Guia, Anexo VIII)">
          {row.atividade && <p className="whitespace-pre-line text-sm text-fg">{row.atividade}</p>}
          {row.criterios && (
            <dl className="space-y-1.5 text-sm">
              {(['NI', 'PI', 'IM'] as const).map((k) =>
                row.criterios?.[k] ? (
                  <div key={k} className="flex gap-2">
                    <dt>
                      <NivelImplementacaoBadge nivel={k} curto />
                    </dt>
                    <dd className="text-muted">{row.criterios[k]}</dd>
                  </div>
                ) : null,
              )}
            </dl>
          )}
        </Secao>
      )}

      <Secao title={`Informações vinculadas (${row.dados_vinculados.length})`}>
        {row.dados_vinculados.length ? (
          <div className="flex flex-wrap gap-1.5">
            {row.dados_vinculados.map((s) => (
              <Badge key={s} tone="neutral" className="font-mono">
                {s}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-subtle">Nenhuma informação vinculada no catálogo.</p>
        )}
        {!!row.fatores_risco.length && (
          <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted">
            {row.fatores_risco.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        )}
      </Secao>

      <Secao title={`Atributos testados (${row.atributos.length})`}>
        {row.atributos.length ? (
          <ul className="divide-y divide-border overflow-hidden rounded-xl ring-1 ring-inset ring-border">
            {row.atributos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1 text-sm">
                  <strong className="font-semibold">Atributo {a.numero}:</strong> {a.descricao.replace(/^Atributo \d+:\s*/i, '')}
                </span>
                <Select
                  size="sm"
                  aria-label={`Status do atributo ${a.numero}`}
                  value={a.status}
                  onChange={(e) => void mudarAtributo(a, e.target.value as StatusAtributo)}
                  options={STATUS_ATRIBUTO.map((s) => ({ value: s, label: s }))}
                  className="w-48"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-subtle">
            {row.atributos_catalogo?.length
              ? `Atributos do Guia: ${row.atributos_catalogo.map((a) => `${a.numero}) ${a.titulo}`).join(' · ')}`
              : 'Sem atributos registrados nesta auditoria — classifique o controle no papel de trabalho abaixo.'}
          </p>
        )}
        {row.nivel_atributos && (
          <p className="text-xs text-muted">
            Resultado pelos atributos: <NivelImplementacaoBadge nivel={row.nivel_atributos} curto /> (todos atendidos → IM; nenhum → NI;
            misto → PI)
          </p>
        )}
      </Secao>

      <form onSubmit={salvar} className="space-y-4 rounded-xl border border-border p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-subtle">Classificação e papel de trabalho (Anexo III)</h3>
        {erro && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger-ink">{erro}</p>}
        <Field label="Nível de implementação" help="“Pelos atributos” usa o resultado dos atributos testados">
          <SegmentedControl<NivelImplementacao | ''>
            size="sm"
            value={p.nivel}
            onChange={(v) => set('nivel', v)}
            options={[{ value: '', label: 'Pelos atributos' }, ...NIVEIS_IMPLEMENTACAO.map((n) => ({ value: n.value, label: n.value === 'NA' ? 'N/A' : n.value }))]}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Fonte da classificação">
            <Select value={p.fonte} onChange={(e) => set('fonte', e.target.value as FonteClassificacao)} options={fontes.map((f) => ({ value: f.value, label: f.label }))} />
          </Field>
          <Field label="Periodicidade do controle (Tabela 10)" help={sugestao !== null ? `Amostra do Guia: ${sugestao}` : 'Define a amostra'}>
            <Select
              value={p.periodicidade}
              onChange={(e) => set('periodicidade', e.target.value)}
              placeholder="Selecione…"
              options={AMOSTRA_CONTROLE.map((a) => ({ value: a.periodicidade, label: `${a.periodicidade} (${a.casos} casos/ano)` }))}
            />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="População">
            <Input inputMode="numeric" value={p.populacao} onChange={(e) => set('populacao', e.target.value)} />
          </Field>
          <Field label="Amostra">
            <Input
              inputMode="numeric"
              value={p.amostra}
              placeholder={sugestao !== null ? String(sugestao) : ''}
              onChange={(e) => set('amostra', e.target.value)}
            />
          </Field>
          <Field label="Desvios na amostra">
            <Input inputMode="numeric" value={p.desvios} onChange={(e) => set('desvios', e.target.value)} />
          </Field>
          <Field label="2ª amostra?">
            <Switch checked={p.segunda_amostra} onChange={(v) => set('segunda_amostra', v)} label={p.segunda_amostra ? 'Sim (dobro)' : 'Não'} />
          </Field>
        </div>
        <Field label="Procedimentos executados" help="Testes aplicados, evidências inspecionadas, uso de auditoria interna/independente">
          <Textarea value={p.procedimentos} onChange={(e) => set('procedimentos', e.target.value)} minRows={3} />
        </Field>
        <Field label="Conclusão">
          <Textarea value={p.conclusao} onChange={(e) => set('conclusao', e.target.value)} minRows={2} />
        </Field>
        <div className="flex flex-wrap justify-end gap-2">
          {c && (
            <Button type="button" variant="ghost" icon={Undo2} onClick={() => void remover()}>
              Remover classificação
            </Button>
          )}
          <Button type="submit" loading={salvando}>
            Salvar classificação
          </Button>
        </div>
      </form>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Parecer do auditor independente
// ---------------------------------------------------------------------------

function AuditorIndependenteModal({
  open,
  auditoria,
  controles,
  onClose,
  onDone,
}: {
  open: boolean
  auditoria: Auditoria
  controles: ControleTeste[]
  onClose: () => void
  onDone: () => void
}) {
  const toast = useToast()
  const [ressalvas, setRessalvas] = useState(auditoria.parecer_com_ressalvas)
  const [impactados, setImpactados] = useState<Set<string>>(new Set())
  const [enviando, setEnviando] = useState(false)
  const elegiveis = controles.filter((c) => c.auditor_independente)

  const aplicar = async () => {
    if (ressalvas && !impactados.size) {
      toast.error('Marque os CTs impactados pelas ressalvas')
      return
    }
    setEnviando(true)
    try {
      const r = await api.aplicarAuditorIndependente(auditoria.id, ressalvas, [...impactados])
      toast.success(`${pluralize(r.classificados, 'controle classificado', 'controles classificados')} pelo parecer`, {
        description: ressalvas ? `${pluralize(r.nao_implementados, 'impactado como NI', 'impactados como NI')}` : 'Parecer sem ressalvas: IM',
      })
      onDone()
      onClose()
    } catch (e) {
      toast.error('Não foi possível aplicar o parecer', { description: errorMessage(e) })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!enviando}
      size="lg"
      icon={Building2}
      title="Parecer do auditor independente"
      description="Guia, Etapa 3: prestador com demonstrações financeiras auditadas pode ter os controles contábeis classificados pelo parecer."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={() => void aplicar()} loading={enviando}>
            Aplicar aos controles elegíveis
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-muted">
          Sem ressalvas, os controles elegíveis (Guia 2023: CT001–CT008, CT011–CT034, CT036–CT071, CT075 e CT076
          {auditoria.versao_guia === 'ANTERIOR' ? ', na numeração anterior da plataforma' : ''}) ficam <strong className="text-fg">IM</strong>. Com
          ressalvas, os controles dos processos/informações impactados na opinião do auditor ficam <strong className="text-fg">NI</strong> e os demais
          IM. A decisão de não usar o parecer deve ser justificada no relatório de certificação.
        </p>
        <Switch checked={ressalvas} onChange={setRessalvas} label="O parecer contém ressalvas" />
        {ressalvas && (
          <div className="max-h-72 space-y-1 overflow-y-auto rounded-xl p-3 ring-1 ring-inset ring-border">
            {elegiveis.length === 0 && <p className="text-subtle">Nenhum controle elegível vinculado às informações desta auditoria.</p>}
            {elegiveis.map((c) => (
              <Checkbox
                key={c.ct}
                checked={impactados.has(c.ct)}
                onChange={(v) =>
                  setImpactados((s) => {
                    const n = new Set(s)
                    if (v) n.add(c.ct)
                    else n.delete(c.ct)
                    return n
                  })
                }
                label={
                  <span>
                    <span className="font-mono font-semibold">{c.ct}</span> <span className="text-muted">· {c.processo ?? '—'}</span>
                  </span>
                }
                className="flex w-full"
              />
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Congelamento (aplicação periódica dos testes de controle)
// ---------------------------------------------------------------------------

function CongelarModal({ open, auditoria, onClose, onDone }: { open: boolean; auditoria: Auditoria; onClose: () => void; onDone: () => void }) {
  const toast = useToast()
  const { auditorias } = useAuditoria()
  const [origem, setOrigem] = useState('')
  const [enviando, setEnviando] = useState(false)
  const candidatas = auditorias.filter(
    (a) =>
      a.id !== auditoria.id &&
      a.prestadora_id === auditoria.prestadora_id &&
      a.municipio_id === auditoria.municipio_id &&
      a.agencia_id === auditoria.agencia_id,
  )

  const congelar = async () => {
    if (!origem) return
    setEnviando(true)
    try {
      const r = await api.congelarControles(auditoria.id, Number(origem))
      toast.success(`${pluralize(r.congelados, 'controle congelado', 'controles congelados')} de ${r.origem_ano}`, {
        description: 'Registre no relatório que o resultado de confiança foi congelado.',
      })
      onDone()
      onClose()
    } catch (e) {
      toast.error('Não foi possível congelar', { description: errorMessage(e) })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!enviando}
      icon={Snowflake}
      title="Congelar resultado de confiança"
      description="Guia, “Aplicação periódica dos testes de controle”."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button onClick={() => void congelar()} loading={enviando} disabled={!origem}>
            Replicar classificação
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p className="text-muted">
          O resultado dos testes de controle de um ano vale para ele e os {ANOS_VALIDADE_CONGELAMENTO - 1} anos seguintes, desde que o prestador
          confirme que não houve alterações significativas nos processos e sistemas. Os controles com melhorias implantadas podem ser
          reavaliados depois, um a um.
        </p>
        <Field label="Auditoria de origem (mesmo prestador)">
          <Select
            value={origem}
            onChange={(e) => setOrigem(e.target.value)}
            placeholder={candidatas.length ? 'Selecione…' : 'Nenhuma outra auditoria deste prestador'}
            options={candidatas.map((a) => ({
              value: a.id,
              label: `${a.ano}${congelamentoValido(a.ano, auditoria.ano) ? '' : ' — fora da validade'}`,
              disabled: !congelamentoValido(a.ano, auditoria.ano),
            }))}
          />
        </Field>
        <p className={cn('text-xs', candidatas.some((a) => congelamentoValido(a.ano, auditoria.ano)) ? 'text-subtle' : 'text-warning-ink')}>
          Válidas para {auditoria.ano}: auditorias de {auditoria.ano - (ANOS_VALIDADE_CONGELAMENTO - 1)} a {auditoria.ano} ·{' '}
          {fmtInt(candidatas.filter((a) => congelamentoValido(a.ano, auditoria.ano)).length)} disponível(is).
        </p>
      </div>
    </Modal>
  )
}
