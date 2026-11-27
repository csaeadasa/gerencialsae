import { useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ChartBarStacked,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleX,
  Clock,
  FilterX,
  ListChecks,
  ShieldAlert,
  Tags,
  type LucideIcon,
} from 'lucide-react'
import { HBars, type HBarRow } from '../components/charts/HBars'
import { TipCard } from '../components/charts/TipCard'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  ChartCard,
  ChartLegend,
  DataTable,
  Drawer,
  EmptyState,
  KpiCard,
  PageHeader,
  RequireAuditoria,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  TONE_SOFT,
  TONE_SOLID,
  TONE_TEXT,
  useChartTheme,
  useToast,
  type ChartTheme,
  type Column,
  type Tone,
} from '../components/ui'
import {
  api,
  STATUS_ATRIBUTO,
  STATUS_CT,
  type AtributoCT,
  type Auditoria,
  type ControleTeste,
  type StatusAtributo,
  type StatusCT,
} from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtInt, fmtPct, pluralize } from '../lib/format'
import { errorMessage, useFetch } from '../lib/useFetch'

const TITLE = 'Dash CT detalhado'
const KPI_CLASS = 'animate-fade-up max-sm:p-4!'
const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })
const audLabel = (a: Auditoria) => `${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano}`

const CT_META: Record<StatusCT, { tone: Tone; icon: LucideIcon; plural: string }> = {
  Implementado: { tone: 'success', icon: CircleCheck, plural: 'Implementados' },
  'Parcialmente implementado': { tone: 'warning', icon: CircleDot, plural: 'Parcialmente implementados' },
  'Não implementado': { tone: 'danger', icon: CircleX, plural: 'Não implementados' },
  'Não aplicável': { tone: 'neutral', icon: CircleDashed, plural: 'Não aplicáveis' },
  'Em auditoria': { tone: 'info', icon: Clock, plural: 'Em auditoria' },
}

const ATR_META: Record<StatusAtributo, { tone: Tone; icon: LucideIcon }> = {
  Atendido: { tone: 'success', icon: CircleCheck },
  'Parcialmente Atendido': { tone: 'warning', icon: CircleDot },
  'Não Atendido': { tone: 'danger', icon: CircleX },
  'Não se aplica': { tone: 'neutral', icon: CircleDashed },
}

/** Mesmas cores das faixas de status de entrega nos gráficos. */
function ctColor(chart: ChartTheme, s: StatusCT): string {
  const map: Record<StatusCT, string> = {
    Implementado: chart.status.entregue,
    'Parcialmente implementado': chart.status.pendente,
    'Não implementado': chart.status.naoEntregue,
    'Não aplicável': chart.status.naoSeAplica,
    'Em auditoria': chart.primary,
  }
  return map[s]
}
function atrColor(chart: ChartTheme, s: StatusAtributo): string {
  const map: Record<StatusAtributo, string> = {
    Atendido: chart.status.entregue,
    'Parcialmente Atendido': chart.status.pendente,
    'Não Atendido': chart.status.naoEntregue,
    'Não se aplica': chart.status.naoSeAplica,
  }
  return map[s]
}

function CtStatusBadge({ status, size }: { status: StatusCT; size?: 'sm' | 'md' }) {
  const m = CT_META[status]
  return (
    <Badge tone={m.tone} icon={m.icon} size={size}>
      {status}
    </Badge>
  )
}

/** Um quadradinho por atributo, na cor do status (título = descrição). */
function AtributoDots({ atributos }: { atributos: AtributoCT[] }) {
  if (!atributos.length) return <span className="text-subtle">—</span>
  return (
    <span className="inline-flex items-center gap-1" aria-label={atributos.map((a) => `Atributo ${a.numero}: ${a.status}`).join('; ')}>
      {atributos.map((a) => (
        <span
          key={a.id}
          title={`Atributo ${a.numero}: ${a.status}`}
          className={cn('h-2.5 w-2.5 rounded-[3px]', TONE_SOLID[ATR_META[a.status].tone])}
        />
      ))}
    </span>
  )
}

const COLUMNS: Column<ControleTeste>[] = [
  {
    key: 'ct',
    header: 'CT',
    width: '6rem',
    value: (r) => r.ct,
    render: (r) => <span className="font-semibold tabular-nums text-fg">{r.ct}</span>,
  },
  {
    key: 'processo',
    header: 'Processo',
    value: (r) => r.processo ?? '',
    render: (r) => (
      <div className="min-w-[9rem]">
        <p className="text-[13.5px] leading-snug text-fg">{r.processo ?? '—'}</p>
        {r.objetivo && <p className="mt-0.5 line-clamp-1 text-xs text-muted md:hidden">{r.objetivo}</p>}
      </div>
    ),
  },
  {
    key: 'objetivo',
    header: 'Objetivo',
    hideBelow: 'md',
    value: (r) => r.objetivo ?? '',
    render: (r) => <span className="line-clamp-2 text-[13px] text-muted">{r.objetivo ?? '—'}</span>,
  },
  {
    key: 'tipo',
    header: 'Tipo',
    hideBelow: 'xl',
    value: (r) => r.tipo ?? '',
    render: (r) => (r.tipo ? <Badge tone={r.tipo === 'TOTAL' ? 'primary' : 'accent'}>{r.tipo}</Badge> : <span className="text-subtle">—</span>),
  },
  {
    key: 'atributos',
    header: 'Atributos',
    hideBelow: 'sm',
    value: (r) => r.atributos.length,
    render: (r) => <AtributoDots atributos={r.atributos} />,
  },
  {
    key: 'solicitacoes',
    header: 'Solicitações',
    align: 'center',
    hideBelow: 'lg',
    value: (r) => r.solicitacoes,
    render: (r) => <span className="tabular-nums text-muted">{fmtInt(r.solicitacoes)}</span>,
  },
  {
    key: 'dados',
    header: 'Dados vinculados',
    align: 'center',
    hideBelow: 'xl',
    value: (r) => r.dados_vinculados.join(', '),
    render: (r) => <span className="tabular-nums text-muted">{fmtInt(r.dados_vinculados.length)}</span>,
  },
  { key: 'status', header: 'Status', value: (r) => r.status, render: (r) => <CtStatusBadge status={r.status} /> },
]

export default function DashCTDetalhadoPage() {
  const { selected } = useAuditoria()
  if (selected) return <DashCTView key={selected.id} auditoria={selected} />
  return (
    <>
      <PageHeader title={TITLE} icon={ListChecks} description="Testes de controle, atributos avaliados e status por processo." />
      <RequireAuditoria>{null}</RequireAuditoria>
    </>
  )
}

type FiltroStatus = StatusCT | 'todos'

function DashCTView({ auditoria }: { auditoria: Auditoria }) {
  const audId = auditoria.id
  const chart = useChartTheme()
  const toast = useToast()
  const { data, loading, refreshing, error, reload } = useFetch(() => api.controles(audId), [audId])
  const rows = data
  const hasRows = !!rows?.length

  // ?processo=<id> (vindo do Dashboard) filtra pelo processo
  const [params, setParams] = useSearchParams()
  const processo = params.get('processo') ?? ''
  const setProcesso = (v: string) =>
    setParams(
      (p) => {
        if (v) p.set('processo', v)
        else p.delete('processo')
        return p
      },
      { replace: true },
    )
  const [status, setStatus] = useState<FiltroStatus>('todos')
  const [aberto, setAberto] = useState<string | null>(null)
  const [salvando, setSalvando] = useState<number | null>(null)

  const porProcesso = useMemo(
    () => (rows ?? []).filter((r) => !processo || String(r.processo_id ?? '') === processo),
    [rows, processo],
  )
  const filtered = useMemo(() => porProcesso.filter((r) => status === 'todos' || r.status === status), [porProcesso, status])

  const contagem = useMemo(() => {
    const c = Object.fromEntries(STATUS_CT.map((s) => [s, 0])) as Record<StatusCT, number>
    for (const r of porProcesso) c[r.status]++
    return c
  }, [porProcesso])

  const atributos = useMemo(() => {
    const c = Object.fromEntries(STATUS_ATRIBUTO.map((s) => [s, 0])) as Record<StatusAtributo, number>
    for (const r of porProcesso) for (const a of r.atributos) c[a.status]++
    return c
  }, [porProcesso])
  const totalAtributos = STATUS_ATRIBUTO.reduce((s, k) => s + atributos[k], 0)

  const processoOptions = useMemo(() => {
    const m = new Map<number, string>()
    for (const r of rows ?? []) if (r.processo_id) m.set(r.processo_id, r.processo ?? '')
    const opts = [...m.entries()]
      .sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
      .map(([id, nome]) => ({ value: String(id), label: nome }))
    return [{ value: '', label: 'Todos os processos' }, ...opts]
  }, [rows])

  // barras: todos os processos (o filtro de processo destaca a linha)
  const barras: HBarRow[] = useMemo(() => {
    const m = new Map<number, { label: string; c: Record<StatusCT, number> }>()
    for (const r of rows ?? []) {
      if (!r.processo_id) continue
      const p = m.get(r.processo_id) ?? { label: r.processo ?? '', c: Object.fromEntries(STATUS_CT.map((s) => [s, 0])) as Record<StatusCT, number> }
      p.c[r.status]++
      m.set(r.processo_id, p)
    }
    return [...m.entries()]
      .map(([id, p]) => ({
        id,
        label: p.label,
        segments: STATUS_CT.map((s) => ({ key: s, label: s, value: p.c[s], color: ctColor(chart, s) })),
      }))
      .sort((a, b) => {
        const ta = a.segments.reduce((s, x) => s + x.value, 0)
        const tb = b.segments.reduce((s, x) => s + x.value, 0)
        return tb - ta || a.label.localeCompare(b.label, 'pt-BR')
      })
  }, [rows, chart])

  const filtering = processo !== '' || status !== 'todos'
  const clearFilters = () => {
    setProcesso('')
    setStatus('todos')
  }

  const ct = rows?.find((r) => r.ct === aberto) ?? null

  const mudarStatus = async (a: AtributoCT, novo: StatusAtributo) => {
    if (novo === a.status) return
    setSalvando(a.id)
    try {
      await api.atualizarAtributo(a.id, novo)
      // o status do CT é derivado no servidor: recarrega a lista
      await reload()
      toast.success(`Atributo ${a.numero} → ${novo}`)
    } catch (e) {
      toast.error('Não foi possível alterar o status', { description: errorMessage(e) })
    } finally {
      setSalvando(null)
    }
  }

  const statusOptions = [
    { value: 'todos' as FiltroStatus, label: 'Todos', count: porProcesso.length },
    ...STATUS_CT.filter((s) => contagem[s] > 0 || s === status).map((s) => ({
      value: s as FiltroStatus,
      label: CT_META[s].plural,
      count: contagem[s],
    })),
  ]

  const KPIS: StatusCT[] = ['Implementado', 'Parcialmente implementado', 'Não implementado', 'Não aplicável']
  const aplicaveis = porProcesso.length - contagem['Não aplicável']

  return (
    <>
      <PageHeader
        title={TITLE}
        icon={ListChecks}
        description={
          <>
            Testes de controle, atributos avaliados e status por processo ·{' '}
            <span className="font-medium text-fg">{audLabel(auditoria)}</span>
          </>
        }
        actions={refreshing && <Spinner size="sm" label="Atualizando" className="text-muted" />}
      />

      <div className="space-y-6">
        <section aria-label="CTs por status" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
          <KpiCard
            label="Testes de controle"
            value={porProcesso.length}
            icon={ListChecks}
            tone="primary"
            loading={loading}
            progress={aplicaveis ? (contagem.Implementado / aplicaveis) * 100 : 0}
            hint={
              aplicaveis
                ? `${fmtPct((contagem.Implementado / aplicaveis) * 100)} dos aplicáveis implementados`
                : 'Nenhum CT aplicável'
            }
            onClick={() => setStatus('todos')}
            className={cn(KPI_CLASS, 'col-span-2 lg:col-span-1')}
          />
          {KPIS.map((s, i) => (
            <KpiCard
              key={s}
              label={CT_META[s].plural}
              value={contagem[s]}
              icon={CT_META[s].icon}
              tone={CT_META[s].tone}
              loading={loading}
              active={status === s}
              hint={status === s ? 'Filtro ativo · clique para limpar' : `${fmtPct(porProcesso.length ? (contagem[s] / porProcesso.length) * 100 : 0)} do total`}
              onClick={() => setStatus((f) => (f === s ? 'todos' : s))}
              className={KPI_CLASS}
              style={stagger(i + 1)}
            />
          ))}
        </section>

        <section aria-label="Resumo por processo e atributos" className="grid gap-4 lg:grid-cols-12">
          <ChartCard
            className="animate-fade-up lg:col-span-7"
            title="Status por processo"
            subtitle="CTs por status do teste de controle — clique para filtrar"
            icon={ChartBarStacked}
            legend={
              hasRows && (
                <ChartLegend
                  items={STATUS_CT.filter((s) => (rows ?? []).some((r) => r.status === s)).map((s) => ({
                    label: s,
                    color: ctColor(chart, s),
                  }))}
                />
              )
            }
          >
            {loading ? (
              <div className="space-y-3 px-2 pt-2">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="h-5" style={{ width: `${92 - i * 11}%` }} />
                ))}
              </div>
            ) : barras.length ? (
              <HBars
                rows={barras}
                ariaLabel="CTs por processo e status"
                selectedId={processo ? Number(processo) : null}
                onSelect={(row) => setProcesso(String(row.id) === processo ? '' : String(row.id))}
                selectHint="filtrar a lista"
                tooltip={(row, total) => (
                  <TipCard
                    title={row.label}
                    rows={row.segments.map((s) => ({ label: s.label, value: fmtInt(s.value), color: s.color, dim: !s.value }))}
                    total={{ label: 'Total', value: fmtInt(total) }}
                    footer={String(row.id) === processo ? 'Clique para limpar o filtro' : 'Clique para filtrar a lista'}
                  />
                )}
              />
            ) : (
              <EmptyState compact icon={ChartBarStacked} title="Sem CTs por processo" description="Os CTs desta auditoria ainda não têm processo." />
            )}
          </ChartCard>

          <Card className="animate-fade-up flex min-w-0 flex-col [animation-delay:80ms] lg:col-span-5">
            <CardHeader
              title="Atributos avaliados"
              subtitle={processo ? processoOptions.find((o) => o.value === processo)?.label : 'Todos os processos'}
              icon={Tags}
            />
            <div className="flex-1 px-5 pb-5">
              {loading ? (
                <Skeleton className="h-40 rounded-xl" />
              ) : totalAtributos ? (
                <>
                  <div className="flex items-baseline gap-2">
                    <span className="text-[2rem] font-semibold leading-none tracking-tight text-fg">{fmtInt(totalAtributos)}</span>
                    <span className="text-sm text-muted">{pluralize(totalAtributos, 'atributo', 'atributos', false)}</span>
                  </div>
                  <div className="mt-4 flex h-3 w-full gap-0.5 overflow-hidden rounded-full" aria-hidden>
                    {STATUS_ATRIBUTO.filter((s) => atributos[s]).map((s) => (
                      <span key={s} style={{ flexGrow: atributos[s], background: atrColor(chart, s) }} />
                    ))}
                  </div>
                  <ul className="mt-5 space-y-3" aria-label="Atributos por status">
                    {STATUS_ATRIBUTO.map((s) => {
                      const Icon = ATR_META[s].icon
                      return (
                        <li key={s} className="flex items-center gap-2.5 text-sm">
                          <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: atrColor(chart, s) }} />
                          <Icon size={14} strokeWidth={2.1} aria-hidden className={cn('shrink-0', TONE_TEXT[ATR_META[s].tone])} />
                          <span className="min-w-0 flex-1 truncate text-muted">{s}</span>
                          <span className="font-semibold tabular-nums text-fg">{fmtInt(atributos[s])}</span>
                          <span className="w-11 text-right text-xs tabular-nums text-muted">{fmtPct((atributos[s] / totalAtributos) * 100)}</span>
                        </li>
                      )
                    })}
                  </ul>
                </>
              ) : (
                <EmptyState compact icon={Tags} title="Sem atributos" description="Nenhum atributo avaliado nesta seleção." />
              )}
            </div>
          </Card>
        </section>

        <DataTable
          rows={filtered}
          columns={COLUMNS}
          rowKey={(r) => r.ct}
          loading={loading}
          error={error}
          onRetry={() => void reload()}
          searchPlaceholder="Buscar CT, processo, objetivo…"
          filters={
            hasRows && (
              <>
                {processoOptions.length > 2 && (
                  <Select
                    size="sm"
                    aria-label="Filtrar por processo"
                    value={processo}
                    onChange={(e) => setProcesso(e.target.value)}
                    options={processoOptions}
                    className="w-full sm:w-56"
                  />
                )}
                <SegmentedControl<FiltroStatus> size="sm" aria-label="Filtrar por status" value={status} onChange={setStatus} options={statusOptions} />
                {filtering && (
                  <Button variant="ghost" size="sm" icon={FilterX} onClick={clearFilters}>
                    Limpar
                  </Button>
                )}
              </>
            )
          }
          onRowClick={(r) => setAberto(r.ct)}
          empty={
            hasRows ? (
              <EmptyState
                compact
                icon={FilterX}
                title="Nenhum CT com esses filtros"
                action={
                  <Button variant="outline" size="sm" icon={FilterX} onClick={clearFilters}>
                    Limpar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ListChecks}
                title="Nenhum teste de controle nesta auditoria"
                description="Os CTs aparecem aqui quando a auditoria tem solicitações de informação ou atributos avaliados. Importe as exportações com npm run acertar:importar:auditoria (no servidor)."
              />
            )
          }
          pageSize={50}
          initialSort={{ key: 'ct', dir: 'asc' }}
          exportName={`ct-detalhado-${auditoria.prestadora_sigla.toLowerCase()}-${auditoria.ano}`}
          caption="Testes de controle da auditoria"
        />
      </div>

      <Drawer
        open={ct !== null}
        onClose={() => setAberto(null)}
        title={ct ? `${ct.ct}${ct.processo ? ` · ${ct.processo}` : ''}` : ''}
        description={ct?.objetivo ?? undefined}
        icon={ListChecks}
        width={620}
      >
        {ct && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <CtStatusBadge status={ct.status} size="md" />
              {ct.tipo && <Badge tone={ct.tipo === 'TOTAL' ? 'primary' : 'accent'} size="md">{ct.tipo}</Badge>}
              <Badge tone="neutral" size="md">
                {pluralize(ct.solicitacoes, 'solicitação', 'solicitações')}
              </Badge>
            </div>

            <section aria-label="Atributos">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">Atributos</h3>
              {ct.atributos.length ? (
                <ul className="space-y-2.5">
                  {ct.atributos.map((a) => (
                    <li key={a.id} className={cn('rounded-xl px-3.5 py-3 ring-1 ring-inset', TONE_SOFT[ATR_META[a.status].tone])}>
                      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start">
                        <p className="min-w-0 flex-1 text-sm leading-relaxed text-fg">
                          <span className="font-semibold">Atributo {a.numero}:</span> {a.descricao}
                        </p>
                        <div className="flex shrink-0 items-center gap-2">
                          {salvando === a.id && <Spinner size="sm" label="Salvando" className="text-muted" />}
                          <Select
                            size="sm"
                            aria-label={`Status do atributo ${a.numero}`}
                            value={a.status}
                            disabled={salvando !== null}
                            onChange={(e) => void mudarStatus(a, e.target.value as StatusAtributo)}
                            options={STATUS_ATRIBUTO.map((s) => ({ value: s, label: s }))}
                            className="w-48"
                          />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">Nenhum atributo avaliado — o CT segue em auditoria.</p>
              )}
            </section>

            <section aria-label="Dados vinculados">
              <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
                Dados vinculados ({fmtInt(ct.dados_vinculados.length)})
              </h3>
              {ct.dados_vinculados.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {ct.dados_vinculados.map((d) => (
                    <Badge key={d} tone="neutral" className="tabular-nums">
                      {d}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </section>

            {ct.fatores_risco.length > 0 && (
              <section aria-label="Fatores de risco">
                <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                  <ShieldAlert size={14} aria-hidden /> Fatores de risco
                </h3>
                <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-fg">
                  {ct.fatores_risco.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Drawer>
    </>
  )
}
