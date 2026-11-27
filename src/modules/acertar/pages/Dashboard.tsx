import type { CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight,
  Award,
  BarChart3,
  ChartBarStacked,
  ChartColumn,
  ChartLine,
  ChartPie,
  ChevronDown,
  FileCheck2,
  FileQuestion,
  FolderOpen,
  Gauge,
  ListChecks,
  Paperclip,
  Plus,
  Radar as RadarIcon,
  RefreshCw,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { HBars, type HBarRow } from '../components/charts/HBars'
import { MiniStack } from '../components/charts/MiniStack'
import { NotasChart } from '../components/charts/NotasChart'
import { RadarProcessos } from '../components/charts/RadarProcessos'
import { STATUS_INFO, STATUS_KEYS, statusTipRow, zeroCounts, type StatusCounts, type StatusKey } from '../components/charts/status'
import { StatusDonut } from '../components/charts/StatusDonut'
import { StatusLegend } from '../components/charts/StatusLegend'
import { TipCard } from '../components/charts/TipCard'
import { DadosPrestadora } from '../components/dados/DadosPrestadora'
import {
  AuditoriaStatusBadge,
  Badge,
  Button,
  Card,
  ChartCard,
  CountUp,
  Dropdown,
  EmptyState,
  ErrorState,
  IconButton,
  KpiCard,
  PageHeader,
  ProgressRing,
  RequireAuditoria,
  Skeleton,
  useChartTheme,
} from '../components/ui'
import { api, type AcervoResumo, type Auditoria, type RadarItem, type Resumo } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtDec, fmtInt, pluralize } from '../lib/format'
import { useFetch } from '../lib/useFetch'

interface DashData {
  resumo: Resumo
  radar: RadarItem[]
  anexosEvidencias: number
  /** null se o acervo não puder ser lido (não derruba o Dashboard). */
  acervo: AcervoResumo | null
}

const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })
const pctOf = (n: number, total: number) => (total > 0 ? Math.round((n / total) * 100) : 0)
const ENTREGA_KEYS: StatusKey[] = ['entregue', 'pendente', 'naoEntregue']

export default function Dashboard() {
  const navigate = useNavigate()
  const { selected, selectedId } = useAuditoria()
  const { data, loading, refreshing, error, reload } = useFetch<DashData | null>(async () => {
    if (!selectedId) return null
    const [resumo, radar, evidencias, acervo] = await Promise.all([
      api.resumo(selectedId),
      api.radar(selectedId),
      api.evidencias(selectedId),
      api.acervoResumo().catch(() => null),
    ])
    return { resumo, radar, anexosEvidencias: evidencias.reduce((s, e) => s + (e.anexos || 0), 0), acervo }
  }, [selectedId])

  const go = (to: string) => () => navigate(to)

  return (
    <>
      <PageHeader
        title="Dashboard"
        icon={RadarIcon}
        description={selected ? <AuditoriaLine a={selected} /> : 'Visão geral da auditoria selecionada'}
        actions={
          selected && (
            <>
              <IconButton
                icon={RefreshCw}
                label="Atualizar dados"
                variant="outline"
                loading={refreshing}
                disabled={loading}
                onClick={() => void reload()}
              />
              <Dropdown
                label="Adicionar dados"
                width={264}
                trigger={
                  <Button icon={Plus} iconRight={ChevronDown}>
                    Adicionar dados
                  </Button>
                }
                items={[
                  { label: 'Nova solicitação (CT)', icon: FileQuestion, onClick: go('/solicitacoes?novo=1') },
                  { label: 'Nova evidência (TS)', icon: FileCheck2, onClick: go('/evidencias?novo=1') },
                  { label: 'Nova avaliação', icon: Gauge, onClick: go('/avaliacao?novo=1') },
                  { label: 'Autodiagnóstico', icon: BarChart3, onClick: go('/dash-autodiagnostico?novo=1') },
                  { label: 'Importar solicitações', icon: Upload, onClick: go('/solicitacoes?importar=1'), separator: true },
                  { label: 'Importar evidências', icon: Upload, onClick: go('/evidencias?importar=1') },
                  { label: 'Importar avaliações', icon: Upload, onClick: go('/avaliacao?importar=1') },
                  { label: 'Importar autodiagnóstico', icon: Upload, onClick: go('/dash-autodiagnostico?importar=1') },
                ]}
              />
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
          <DashboardBody data={loading ? null : data} refreshing={refreshing} ano={selected?.ano ?? null} />
        )}
      </RequireAuditoria>
    </>
  )
}

function AuditoriaLine({ a }: { a: Auditoria }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-medium text-fg">{a.prestadora_sigla}</span>
      <span aria-hidden>·</span>
      <span>
        {a.municipio}/{a.uf}
      </span>
      <span aria-hidden>·</span>
      <span className="tabular-nums">{a.ano}</span>
      <AuditoriaStatusBadge status={a.status} className="ml-1" />
    </span>
  )
}

// ---------------------------------------------------------------------------

function DashboardBody({ data, refreshing, ano }: { data: DashData | null; refreshing: boolean; ano: number | null }) {
  const navigate = useNavigate()
  const chart = useChartTheme()
  const r = data?.resumo
  const loading = !data

  const sol = r?.solicitacoes
  const evi = r?.evidencias
  const av = r?.avaliacoes
  const totalCT = sol?.total ?? 0

  // faixas do radar (somam o total de CTs)
  const radarTotals: StatusCounts = zeroCounts()
  for (const p of data?.radar ?? []) {
    radarTotals.entregue += p.entregue
    radarTotals.pendente += p.pendente
    radarTotals.naoEntregue += p.nao_entregue
    radarTotals.naoSeAplica += p.nao_se_aplica
  }
  const withCT = (data?.radar ?? []).filter((p) => p.total > 0)
  const statusRows: HBarRow[] = [...withCT]
    .sort((a, b) => b.total - a.total || a.processo.localeCompare(b.processo, 'pt-BR'))
    .map((p) => ({
      id: p.processo_id,
      label: p.processo,
      segments: STATUS_KEYS.map((k) => ({
        key: k,
        label: STATUS_INFO[k].label,
        value: k === 'entregue' ? p.entregue : k === 'pendente' ? p.pendente : k === 'naoEntregue' ? p.nao_entregue : p.nao_se_aplica,
        color: chart.status[k],
      })),
    }))
  const semCT = (data?.radar.length ?? 0) - withCT.length

  const ctaSolicitacao = (
    <div className="flex flex-wrap justify-center gap-2">
      <Button variant="outline" size="sm" icon={Upload} onClick={() => navigate('/solicitacoes?importar=1')}>
        Importar
      </Button>
      <Button size="sm" icon={Plus} onClick={() => navigate('/solicitacoes?novo=1')}>
        Nova solicitação
      </Button>
    </div>
  )

  return (
    <div className={cn('space-y-6 transition-opacity duration-300', refreshing && 'opacity-70')} aria-busy={loading || refreshing}>
      {/* KPIs */}
      <section aria-label="Indicadores da auditoria" className="grid gap-4 xl:grid-cols-2">
        <HeroProgress resumo={r} />
        <div className="grid gap-4 sm:grid-cols-2">
          <KpiCard
            className="animate-fade-up"
            style={stagger(1)}
            label="Solicitações entregues"
            icon={FileQuestion}
            tone="success"
            loading={loading}
            value={sol?.entregues ?? null}
            format={(n) => `${fmtInt(n)}/${fmtInt(sol?.total ?? 0)}`}
            progress={pctOf(sol?.entregues ?? 0, sol?.total ?? 0)}
            hint={sol?.total ? `${pctOf(sol.entregues, sol.total)}% das solicitações (CT)` : 'Nenhuma solicitação cadastrada'}
            onClick={() => navigate('/solicitacoes')}
          />
          <KpiCard
            className="animate-fade-up"
            style={stagger(2)}
            label="Evidências entregues"
            icon={FileCheck2}
            tone="success"
            loading={loading}
            value={evi?.entregues ?? null}
            format={(n) => `${fmtInt(n)}/${fmtInt(evi?.total ?? 0)}`}
            progress={pctOf(evi?.entregues ?? 0, evi?.total ?? 0)}
            hint={evi?.total ? `${pctOf(evi.entregues, evi.total)}% das evidências (TS)` : 'Nenhuma evidência cadastrada'}
            onClick={() => navigate('/evidencias')}
          />
          <KpiCard
            className="animate-fade-up"
            style={stagger(3)}
            label="Certificação média"
            icon={Award}
            tone="primary"
            loading={loading}
            value={av?.media_nota ?? null}
            format={(n) => fmtDec(n, 1)}
            progress={av?.media_nota !== null && av?.media_nota !== undefined ? (av.media_nota / 7) * 100 : undefined}
            hint={
              av?.total
                ? `${pluralize(av.total, 'informação avaliada', 'informações avaliadas')} · escala 1 a 7${av.sem_nota ? ` · ${fmtInt(av.sem_nota)} NC` : ''}`
                : 'Nenhuma avaliação cadastrada'
            }
            onClick={() => navigate('/avaliacao')}
          />
          <KpiCard
            className="animate-fade-up"
            style={stagger(4)}
            label="Anexos"
            icon={Paperclip}
            tone="accent"
            loading={loading}
            value={r?.anexos ?? null}
            hint="Arquivos em CTs, TSs e na auditoria"
          />
        </div>
      </section>

      {/* Gráficos */}
      <section aria-label="Gráficos" className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          className="animate-fade-up lg:col-span-7"
          title="Radar por processo"
          subtitle="Solicitações (CT) com dados entregues e que não se aplicam"
          icon={RadarIcon}
          legend={!loading && totalCT > 0 && <StatusLegend keys={['entregue', 'naoSeAplica']} counts={radarTotals} />}
        >
          {loading ? (
            <Skeleton className="mx-auto mt-2 h-[360px] w-full max-w-[420px] rounded-full opacity-60" />
          ) : totalCT > 0 ? (
            <RadarProcessos data={data.radar} />
          ) : (
            <EmptyState
              icon={FileQuestion}
              title="Sem solicitações nesta auditoria"
              description="Cadastre ou importe as solicitações de informação (CT) para ver o radar por processo."
              action={ctaSolicitacao}
            />
          )}
        </ChartCard>

        <ChartCard
          className="animate-fade-up lg:col-span-5"
          title="Distribuição de status"
          subtitle="Solicitações (CT) e evidências (TS)"
          icon={ChartPie}
        >
          {loading ? (
            <div className="flex flex-col items-center gap-6 py-2">
              <Skeleton className="h-48 w-48 rounded-full" />
              <div className="w-full space-y-3">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-4" />
                ))}
              </div>
            </div>
          ) : sol && evi && sol.total + evi.total > 0 ? (
            <StatusDonut sol={sol} evi={evi} />
          ) : (
            <EmptyState
              icon={ChartPie}
              title="Nenhum item cadastrado"
              description="Solicitações e evidências aparecem aqui assim que forem cadastradas."
              action={
                <Button variant="outline" size="sm" icon={Upload} onClick={() => navigate('/evidencias?importar=1')}>
                  Importar evidências
                </Button>
              }
            />
          )}
        </ChartCard>

        <ChartCard
          className="animate-fade-up lg:col-span-7"
          title="Status por processo"
          subtitle="Solicitações (CT) por status, do maior para o menor total"
          icon={ChartBarStacked}
          legend={!loading && totalCT > 0 && <StatusLegend counts={radarTotals} />}
        >
          {loading ? (
            <div className="space-y-3 px-2 pt-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-5" style={{ width: `${92 - i * 11}%` }} />
              ))}
            </div>
          ) : statusRows.length ? (
            <>
              <HBars
                rows={statusRows}
                ariaLabel="Solicitações por processo e status"
                onSelect={(row) => navigate(`/dash-ct?processo=${row.id}`)}
                selectHint="abrir no CT detalhado"
                tooltip={(row, total) => (
                  <TipCard
                    title={row.label}
                    rows={row.segments.map((s) => statusTipRow(chart, s.key as StatusKey, s.value))}
                    total={{ label: 'Total', value: fmtInt(total) }}
                    footer="Clique para abrir no CT detalhado"
                  />
                )}
              />
              {semCT > 0 && (
                <p className="mt-3 px-2 text-xs text-muted">
                  {pluralize(semCT, 'processo cadastrado', 'processos cadastrados')} sem solicitações nesta auditoria.
                </p>
              )}
            </>
          ) : (
            <EmptyState
              compact
              icon={ChartBarStacked}
              title="Sem solicitações por processo"
              description="Associe as solicitações (CT) a processos para ver o status de cada um."
              action={ctaSolicitacao}
            />
          )}
        </ChartCard>

        <ChartCard
          className="animate-fade-up lg:col-span-5"
          bodyClassName="flex flex-col"
          title="Notas finais"
          subtitle="Indicadores por nota de certificação"
          icon={ChartColumn}
          actions={
            av?.media_nota !== null && av?.media_nota !== undefined ? (
              <Badge tone="primary" size="md">
                Média {fmtDec(av.media_nota, 1)}
              </Badge>
            ) : undefined
          }
        >
          {loading ? (
            <Skeleton className="mt-2 h-[248px] w-full" />
          ) : av && av.total > 0 ? (
            <>
              <NotasChart porNota={av.por_nota} />
              <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-border px-2 pt-4 text-center">
                <MiniStat label="Avaliados" value={fmtInt(av.total)} />
                <MiniStat label="% confiança médio" value={av.media_percentual === null ? '—' : `${fmtDec(av.media_percentual, 1)}%`} />
                <MiniStat label="Não certificadas (NC)" value={fmtInt(av.sem_nota)} />
              </dl>
            </>
          ) : (
            <EmptyState
              icon={Award}
              title="Nenhuma avaliação"
              description="Cadastre ou importe as avaliações de confiança e exatidão (AC + AE)."
              action={
                <Button size="sm" icon={Plus} onClick={() => navigate('/avaliacao?novo=1')}>
                  Nova avaliação
                </Button>
              }
            />
          )}
        </ChartCard>
      </section>

      {/* Dados importados das pastas (séries e documentos do ano da auditoria) */}
      {ano !== null && <DadosPrestadora ano={ano} />}

      {/* Navegação (antigas abas com contadores) */}
      <section aria-labelledby="dash-nav-title">
        <h2 id="dash-nav-title" className="mb-3 text-sm font-semibold text-fg">
          Ir para
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <NavCard
            i={0}
            to="/solicitacoes"
            icon={FileQuestion}
            title="Solicitação de informação"
            description="Solicitações da auditoria"
            count={sol?.total}
          />
          <NavCard i={1} to="/dash-ct" icon={ListChecks} title="Atributos — CT's" description="CTs por processo e status" count={sol?.total} />
          <NavCard i={2} to="/evidencias" icon={FileCheck2} title="Teste substantivo" description="Evidências (TS) cadastradas" count={evi?.total} />
          <NavCard
            i={3}
            to="/evidencias"
            icon={Paperclip}
            title="Evidências substantivas"
            description="Anexos enviados nas evidências"
            count={data?.anexosEvidencias}
          />
          <NavCard
            i={4}
            to="/documentos"
            icon={FolderOpen}
            title="Documentos importados"
            description="Acervo único das pastas Página 1 a 6"
            count={data ? (data.acervo?.documentos ?? 0) : undefined}
          />
          <NavCard
            i={5}
            to={ano !== null ? `/indicadores?ano=${ano}` : '/indicadores'}
            icon={ChartLine}
            title="Indicadores"
            description="Valores extraídos das planilhas"
            count={data ? (data.acervo?.valores ?? 0) : undefined}
          />
        </div>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------

function HeroProgress({ resumo }: { resumo: Resumo | undefined }) {
  const counts: StatusCounts = zeroCounts()
  if (resumo) {
    for (const c of [resumo.solicitacoes, resumo.evidencias]) {
      counts.entregue += c.entregues
      counts.pendente += c.pendentes
      counts.naoEntregue += c.nao_entregues
    }
  }
  const total = counts.entregue + counts.pendente + counts.naoEntregue
  const prog = resumo?.progresso ?? 0
  return (
    <Card className="relative animate-fade-up overflow-hidden p-5 sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-24 left-10 h-48 w-48 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative flex h-full flex-col items-center gap-6 sm:flex-row sm:items-center">
        {resumo ? (
          <ProgressRing
            value={prog}
            size={152}
            stroke={12}
            tone="auto"
            label={
              <span className="flex flex-col items-center font-sans">
                <span className="text-[2.5rem] font-semibold leading-none tracking-tight [font-variant-numeric:normal]">
                  <CountUp value={prog} className="[font-variant-numeric:normal]" />
                  <span className="text-2xl text-muted">%</span>
                </span>
                <span className="mt-1.5 text-[11px] font-medium text-muted">entregue</span>
              </span>
            }
          />
        ) : (
          <Skeleton className="h-[152px] w-[152px] shrink-0 rounded-full" />
        )}
        <div className="w-full min-w-0 flex-1">
          <p className="text-[13px] font-medium text-muted">Progresso geral</p>
          {resumo ? (
            <p className="mt-1 text-xl font-semibold tracking-tight text-fg">
              {fmtInt(counts.entregue)} de {pluralize(total, 'item entregue', 'itens entregues')}
            </p>
          ) : (
            <Skeleton className="mt-2 h-6 w-48" />
          )}
          <p className="mt-1 text-sm leading-relaxed text-muted">Solicitações (CT) e evidências (TS) com “Dados entregues”.</p>
          <MiniStack counts={counts} keys={ENTREGA_KEYS} className="mt-4 h-2" />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs" aria-label="Itens por status">
            {ENTREGA_KEYS.map((k) => {
              const info = STATUS_INFO[k]
              const Icon = info.icon
              return (
                <li key={k} className="inline-flex items-center gap-1.5">
                  <Icon size={13} strokeWidth={2.2} aria-hidden className={info.ink} />
                  <span className="font-semibold tabular-nums text-fg">{resumo ? fmtInt(counts[k]) : '—'}</span>
                  <span className="text-muted">{info.plural.toLowerCase()}</span>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </Card>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-[11px] text-muted">{label}</dt>
      <dd className="mt-0.5 text-base font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  )
}

function NavCard({
  i,
  to,
  icon: Icon,
  title,
  description,
  count,
}: {
  i: number
  to: string
  icon: LucideIcon
  title: string
  description: string
  count: number | undefined
}) {
  return (
    <Link
      to={to}
      style={stagger(i)}
      className={cn(
        'group relative flex animate-fade-up flex-col gap-3 overflow-hidden rounded-2xl border border-border bg-surface p-4 shadow-ac-sm outline-hidden sm:p-5',
        'transition-[transform,translate,scale,rotate,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-ac-md',
        'focus-visible:ring-2 focus-visible:ring-primary/45',
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/15 transition-transform duration-300 group-hover:scale-105">
          <Icon size={19} strokeWidth={1.9} aria-hidden />
        </span>
        <span className="text-[1.75rem] font-semibold leading-none tracking-tight text-fg">
          {count === undefined ? <Skeleton className="h-7 w-10" /> : <CountUp value={count} />}
        </span>
      </span>
      <span className="min-w-0">
        <span className="flex items-center gap-1 text-sm font-semibold text-fg">
          <span className="truncate">{title}</span>
          <ArrowUpRight
            size={15}
            aria-hidden
            className="shrink-0 text-subtle transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary-ink"
          />
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted">{description}</span>
      </span>
    </Link>
  )
}
