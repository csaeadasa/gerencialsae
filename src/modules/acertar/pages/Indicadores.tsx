import { useEffect, useMemo, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Banknote, ChartBarBig, ChartColumn, ChartLine, Droplets, FileText, Receipt, RefreshCw, Users, Waves, type LucideIcon } from 'lucide-react'
import { DimensaoBars, SerieAnualChart, SerieMensalChart, type LinhaSerie } from '../components/dados/SerieCharts'
import { SerieKpi } from '../components/dados/SerieKpi'
import {
  Card,
  ChartCard,
  ChartLegend,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Tabs,
  useChartTheme,
  type Column,
  type Tone,
} from '../components/ui'
import { api, type Serie } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { cn } from '../lib/cn'
import { fmtDec, pluralize } from '../lib/format'
import { fmtSerie, indexarSeries, unidadeEixo, variacao, type SeriesIndex } from '../lib/series'
import { useFetch } from '../lib/useFetch'

type Grafico =
  | { tipo: 'mensal'; titulo: string; subtitulo?: string; linhas: Omit<LinhaSerie, 'ano'>[]; comparar?: boolean; largo?: boolean }
  | { tipo: 'anual'; titulo: string; subtitulo?: string; linhas: { codigo: string; label: string }[]; largo?: boolean }
  | { tipo: 'dimensao'; titulo: string; subtitulo?: string; codigo: string; max?: number; largo?: boolean }

interface GrupoConfig {
  key: string
  label: string
  icon: LucideIcon
  tone: Tone
  kpis: string[]
  graficos: Grafico[]
}

/** Grupos de séries (o `key` é o mesmo `grupo` gravado pelo script de importação). */
const GRUPOS: GrupoConfig[] = [
  {
    key: 'Água',
    label: 'Água',
    icon: Droplets,
    tone: 'primary',
    kpis: ['AG001', 'AG002', 'AG011', 'AG005'],
    graficos: [
      {
        tipo: 'mensal',
        titulo: 'Volumes de água por mês',
        subtitulo: 'Faturado (AG011) e macromedido (AG012)',
        linhas: [
          { codigo: 'AG011', label: 'Faturado', tipo: 'barra' },
          { codigo: 'AG012', label: 'Macromedido', tipo: 'linha' },
        ],
        largo: true,
      },
      { tipo: 'mensal', titulo: 'Ligações ativas de água', subtitulo: 'AG002 — mês a mês, comparado ao ano anterior', linhas: [{ codigo: 'AG002', label: 'Ligações' }], comparar: true },
      { tipo: 'dimensao', titulo: 'Extensão da rede por região', subtitulo: 'AG005 — km por região administrativa', codigo: 'AG005' },
    ],
  },
  {
    key: 'Esgoto',
    label: 'Esgoto',
    icon: Waves,
    tone: 'accent',
    kpis: ['ES001', 'ES006', 'ES007', 'EXTRAV'],
    graficos: [
      {
        tipo: 'mensal',
        titulo: 'Esgoto tratado × faturado',
        subtitulo: 'ES006 e ES007 por mês',
        linhas: [
          { codigo: 'ES006', label: 'Tratado', tipo: 'barra' },
          { codigo: 'ES007', label: 'Faturado', tipo: 'linha' },
        ],
        largo: true,
      },
      { tipo: 'dimensao', titulo: 'Esgoto tratado por ETE', subtitulo: 'ES006 no ano', codigo: 'ES006' },
      { tipo: 'mensal', titulo: 'Extravasamentos por mês', subtitulo: 'Ordens de serviço, comparado ao ano anterior', linhas: [{ codigo: 'EXTRAV', label: 'Ocorrências', tipo: 'barra' }], comparar: true },
      { tipo: 'dimensao', titulo: 'Extravasamentos por região', codigo: 'EXTRAV' },
      { tipo: 'dimensao', titulo: 'Extensão da rede de esgoto por região', subtitulo: 'ES004 — km', codigo: 'ES004' },
    ],
  },
  {
    key: 'Faturamento',
    label: 'Faturamento',
    icon: Receipt,
    tone: 'success',
    kpis: ['FAT_AGUA_VALOR', 'FAT_ESGOTO_VALOR', 'FAT_AGUA_ECONOMIAS', 'FAT_ESGOTO_ECONOMIAS'],
    graficos: [
      {
        tipo: 'mensal',
        titulo: 'Valor faturado por mês',
        subtitulo: 'Relatórios LIFAI de água e de esgoto',
        linhas: [
          { codigo: 'FAT_AGUA_VALOR', label: 'Água', tipo: 'barra' },
          { codigo: 'FAT_ESGOTO_VALOR', label: 'Esgoto', tipo: 'barra' },
        ],
        largo: true,
      },
      { tipo: 'dimensao', titulo: 'Faturamento de água por categoria', codigo: 'FAT_AGUA_VALOR' },
      { tipo: 'dimensao', titulo: 'Faturamento de esgoto por categoria', codigo: 'FAT_ESGOTO_VALOR' },
    ],
  },
  {
    key: 'Financeiro',
    label: 'Financeiro',
    icon: Banknote,
    tone: 'warning',
    kpis: ['ARRECADACAO', 'INVESTIMENTOS', 'FN017', 'FN015'],
    graficos: [
      { tipo: 'mensal', titulo: 'Arrecadação por mês', subtitulo: 'Comparada ao ano anterior', linhas: [{ codigo: 'ARRECADACAO', label: 'Arrecadação', tipo: 'barra' }], comparar: true },
      { tipo: 'mensal', titulo: 'Investimentos por mês', subtitulo: 'Comparados ao ano anterior', linhas: [{ codigo: 'INVESTIMENTOS', label: 'Investimentos', tipo: 'barra' }], comparar: true },
      {
        tipo: 'anual',
        titulo: 'Despesas (métricas FN)',
        subtitulo: 'DTS, DEX e serviço da dívida por ano',
        linhas: [
          { codigo: 'FN017', label: 'FN017 · DTS' },
          { codigo: 'FN015', label: 'FN015 · DEX' },
          { codigo: 'FN037', label: 'FN037 · Dívida' },
        ],
        largo: true,
      },
      { tipo: 'dimensao', titulo: 'Investimentos por sistema', codigo: 'INVESTIMENTOS' },
      { tipo: 'dimensao', titulo: 'Arrecadação por origem', codigo: 'ARRECADACAO' },
    ],
  },
  {
    key: 'População',
    label: 'População',
    icon: Users,
    tone: 'info',
    kpis: ['POP_TOTAL', 'AG001', 'ES001', 'IN056'],
    graficos: [
      {
        tipo: 'anual',
        titulo: 'População residente e atendida',
        subtitulo: 'G12a, AG001 e ES001',
        linhas: [
          { codigo: 'POP_TOTAL', label: 'Residente' },
          { codigo: 'AG001', label: 'Atendida c/ água' },
          { codigo: 'ES001', label: 'Atendida c/ esgoto' },
        ],
        largo: true,
      },
      { tipo: 'anual', titulo: 'Projeção do IBGE para o DF', subtitulo: 'População em dezembro de cada ano', linhas: [{ codigo: 'POP_DF_IBGE', label: 'População projetada' }], largo: true },
    ],
  },
]

export default function Indicadores() {
  const { selected } = useAuditoria()
  const [params, setParams] = useSearchParams()
  const { data, loading, refreshing, error, reload } = useFetch(() => api.series(), [])
  const idx = useMemo(() => (data ? indexarSeries(data) : null), [data])

  // anos com dados na maioria das séries principais (ex.: 2020–2022)
  const anos = useMemo(() => {
    if (!idx) return []
    const cont = new Map<number, number>()
    for (const s of idx.series) for (const a of idx.anos(s.codigo)) cont.set(a, (cont.get(a) ?? 0) + 1)
    return [...cont].filter(([, n]) => n >= idx.series.length / 3).map(([a]) => a).sort((a, b) => a - b)
  }, [idx])

  const serieFoco = params.get('serie')
  const grupoUrl = params.get('grupo')
  const grupoDaSerie = serieFoco && idx ? idx.serie(serieFoco)?.grupo : undefined
  const grupo = GRUPOS.find((g) => g.key === (grupoUrl ?? grupoDaSerie)) ?? GRUPOS[0]
  const anoUrl = Number(params.get('ano'))
  const ano = anos.includes(anoUrl) ? anoUrl : selected && anos.includes(selected.ano) ? selected.ano : anos[anos.length - 1]

  const setParam = (k: string, v: string | null) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (v) n.set(k, v)
        else n.delete(k)
        if (k === 'grupo') n.delete('serie')
        return n
      },
      { replace: true },
    )

  return (
    <>
      <PageHeader
        title="Indicadores"
        icon={ChartLine}
        description="Séries extraídas das planilhas importadas: SNIS, faturamento, arrecadação, investimentos, despesas e população."
        actions={
          <>
            {anos.length > 0 && (
              <SegmentedControl<number>
                aria-label="Ano"
                value={ano}
                onChange={(a) => setParam('ano', String(a))}
                options={anos.map((a) => ({ value: a, label: String(a) }))}
              />
            )}
            <IconButton icon={RefreshCw} label="Atualizar" variant="outline" loading={refreshing} disabled={loading} onClick={() => void reload()} />
          </>
        }
      />

      {error && !data ? (
        <Card>
          <ErrorState message={error} onRetry={() => void reload()} />
        </Card>
      ) : loading || !idx ? (
        <div className="space-y-4">
          <Skeleton className="h-10 w-full max-w-xl" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
          <Skeleton className="h-80" />
        </div>
      ) : !idx.series.length || ano === undefined ? (
        <Card>
          <EmptyState
            icon={ChartLine}
            title="Nenhuma série importada"
            description='Rode no servidor: npm run acertar:importar -- "<pasta com Pagina01…Pagina06>"'
          />
        </Card>
      ) : (
        <div className="space-y-6">
          <Tabs
            aria-label="Grupos de indicadores"
            tabs={GRUPOS.map((g) => ({ key: g.key, label: g.label, icon: g.icon, count: idx.series.filter((s) => s.grupo === g.key).length }))}
            value={grupo.key}
            onChange={(k) => setParam('grupo', k)}
          />
          <GrupoView key={grupo.key} grupo={grupo} idx={idx} ano={ano} anos={anos} foco={serieFoco} onFoco={(c) => setParam('serie', c)} />
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------

function GrupoView({
  grupo,
  idx,
  ano,
  anos,
  foco,
  onFoco,
}: {
  grupo: GrupoConfig
  idx: SeriesIndex
  ano: number
  anos: number[]
  foco: string | null
  onFoco: (codigo: string | null) => void
}) {
  const chart = useChartTheme()
  const series = idx.series.filter((s) => s.grupo === grupo.key)
  const focoRef = useRef<HTMLDivElement>(null)
  const serieFoco = foco ? series.find((s) => s.codigo === foco) : undefined

  useEffect(() => {
    if (serieFoco) focoRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [serieFoco])

  const colunas: Column<Serie>[] = [
    {
      key: 'codigo',
      header: 'Série',
      render: (s) => (
        <span className="block min-w-0 max-w-[420px]">
          <span className="block font-medium text-fg">{s.nome}</span>
          <span className="text-xs text-muted">
            {s.codigo} · {s.unidade}
          </span>
        </span>
      ),
      value: (s) => s.nome,
    },
    ...anos.map(
      (a): Column<Serie> => ({
        key: `a${a}`,
        header: String(a),
        align: 'right',
        value: (s) => idx.anual(s.codigo, a),
        render: (s) => (
          <span className={cn('whitespace-nowrap tabular-nums', a === ano ? 'font-semibold text-fg' : 'text-muted')}>
            {fmtSerie(idx.anual(s.codigo, a), s.unidade)}
          </span>
        ),
      }),
    ),
    {
      key: 'var',
      header: `Var. ${ano}`,
      align: 'right',
      hideBelow: 'md',
      value: (s) => variacao(idx.anual(s.codigo, ano), idx.anual(s.codigo, ano - 1)),
      render: (s) => {
        const v = variacao(idx.anual(s.codigo, ano), idx.anual(s.codigo, ano - 1))
        return v === null ? <span className="text-subtle">—</span> : <span className="tabular-nums text-muted">{`${v > 0 ? '+' : ''}${fmtDec(v, 1)}%`}</span>
      },
    },
  ]

  return (
    <div className="space-y-6">
      <section aria-label={`Indicadores de ${grupo.label}`} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {grupo.kpis.map((c, i) => (
          <SerieKpi key={c} idx={idx} codigo={c} ano={ano} tone={grupo.tone} icon={grupo.icon} i={i} onClick={() => onFoco(c)} />
        ))}
      </section>

      <section aria-label="Gráficos" className="grid gap-4 lg:grid-cols-2">
        {grupo.graficos.map((g, i) => (
          <GraficoCard key={i} g={g} idx={idx} ano={ano} anos={anos} className={g.largo ? 'lg:col-span-2' : undefined} />
        ))}
      </section>

      {serieFoco && (
        <div ref={focoRef} className="scroll-mt-24">
          <FocoSerie s={serieFoco} idx={idx} ano={ano} anos={anos} onFechar={() => onFoco(null)} cor={chart.primary} />
        </div>
      )}

      <section aria-labelledby="todas-series">
        <h2 id="todas-series" className="mb-3 text-sm font-semibold text-fg">
          Todas as séries de {grupo.label.toLowerCase()} <span className="font-normal text-muted">· clique para detalhar</span>
        </h2>
        <DataTable
          rows={series}
          columns={colunas}
          rowKey={(s) => s.codigo}
          pageSize={0}
          dense
          search={false}
          onRowClick={(s) => onFoco(s.codigo)}
          highlightId={foco}
          exportName={`indicadores-${grupo.key.toLowerCase()}`}
        />
      </section>
    </div>
  )
}

function GraficoCard({ g, idx, ano, anos, className }: { g: Grafico; idx: SeriesIndex; ano: number; anos: number[]; className?: string }) {
  const chart = useChartTheme()
  const icon = g.tipo === 'dimensao' ? ChartBarBig : g.tipo === 'anual' ? ChartColumn : ChartLine

  if (g.tipo === 'dimensao') {
    const s = idx.serie(g.codigo)
    const itens = idx.dimensoes(g.codigo, ano)
    return (
      <ChartCard className={cn('animate-fade-up', className)} title={g.titulo} subtitle={g.subtitulo ?? `${s?.nome ?? g.codigo} · ${ano}`} icon={icon}>
        {itens.length && s ? (
          <DimensaoBars itens={itens} unidade={s.unidade} max={g.max ?? 10} />
        ) : (
          <EmptyState compact icon={icon} title={`Sem detalhamento em ${ano}`} />
        )}
      </ChartCard>
    )
  }

  const unidade = idx.serie(g.linhas[0].codigo)?.unidade ?? ''
  if (g.tipo === 'anual') {
    const anosSerie = [...new Set(g.linhas.flatMap((l) => idx.anos(l.codigo)))].sort((a, b) => a - b)
    return (
      <ChartCard
        className={cn('animate-fade-up', className)}
        title={g.titulo}
        subtitle={g.subtitulo}
        icon={icon}
        legend={g.linhas.length > 1 && <ChartLegend items={g.linhas.map((l, j) => ({ label: l.label, color: chart.series[j] }))} />}
      >
        {anosSerie.length ? (
          <SerieAnualChart idx={idx} linhas={g.linhas} anos={anosSerie.length > 3 ? anosSerie : anos} unidade={unidade} destaque={ano} />
        ) : (
          <EmptyState compact icon={icon} title="Sem dados" />
        )}
      </ChartCard>
    )
  }

  const linhas: LinhaSerie[] = g.linhas.map((l) => ({ ...l }))
  if (g.comparar) {
    linhas.push({ ...g.linhas[0], label: `${g.linhas[0].label} ${ano - 1}`, ano: ano - 1, tipo: 'linha', tracejada: true, cor: chart.muted })
    linhas[0] = { ...linhas[0], label: `${g.linhas[0].label} ${ano}` }
  }
  const temDados = g.linhas.some((l) => idx.mensal(l.codigo, ano).some((v) => v !== null))
  return (
    <ChartCard
      className={cn('animate-fade-up', className)}
      title={g.titulo}
      subtitle={`${g.subtitulo ?? ''}${g.subtitulo ? ' · ' : ''}${unidadeEixo(unidade)}`}
      icon={icon}
      legend={
        temDados && (
          <ChartLegend
            items={linhas.map((l, j) => ({ label: l.label, color: l.cor ?? chart.series[j], shape: l.tipo === 'barra' ? 'square' : 'line' }))}
          />
        )
      }
    >
      {temDados ? (
        <SerieMensalChart idx={idx} linhas={linhas} ano={ano} unidade={unidade} />
      ) : (
        <EmptyState compact icon={icon} title={`Sem valores mensais em ${ano}`} />
      )}
    </ChartCard>
  )
}

function FocoSerie({ s, idx, ano, anos, onFechar, cor }: { s: Serie; idx: SeriesIndex; ano: number; anos: number[]; onFechar: () => void; cor: string }) {
  const chart = useChartTheme()
  const mensal = idx.mensal(s.codigo, ano).some((v) => v !== null)
  const dims = idx.dimensoes(s.codigo, ano)
  const anosSerie = idx.anos(s.codigo)
  return (
    <Card className="animate-fade-up p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-subtle">Série em foco · {s.codigo}</p>
          <h3 className="mt-1 text-lg font-semibold text-fg">{s.nome}</h3>
          <p className="mt-0.5 text-sm text-muted">
            {s.unidade} · {s.agregacao === 'soma' ? 'o ano é a soma dos meses' : 'o ano é o último valor (dezembro)'} ·{' '}
            {pluralize(s.documentos.length, 'documento de origem', 'documentos de origem')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {s.documentos.map((d) => (
            <Link
              key={d.id}
              to={`/documentos?doc=${d.id}`}
              title="Abrir documento de origem"
              className="inline-flex max-w-[260px] items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted outline-hidden transition-colors hover:border-primary/30 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/45"
            >
              <FileText size={13} aria-hidden className="shrink-0" /> <span className="truncate">{d.nome}</span>
            </Link>
          ))}
          <button type="button" onClick={onFechar} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-surface-2 hover:text-fg">
            Fechar
          </button>
        </div>
      </div>
      <div className={cn('mt-4 grid gap-6', dims.length ? 'lg:grid-cols-[3fr_2fr]' : '')}>
        <div className="min-w-0">
          {mensal ? (
            <>
              <ChartLegend
                className="mb-2"
                items={[
                  { label: String(ano), color: cor, shape: 'square' },
                  { label: String(ano - 1), color: chart.muted, shape: 'line' },
                ]}
              />
              <SerieMensalChart
                idx={idx}
                ano={ano}
                unidade={s.unidade}
                linhas={[
                  { codigo: s.codigo, label: String(ano), tipo: 'barra', cor },
                  { codigo: s.codigo, label: String(ano - 1), ano: ano - 1, tipo: 'linha', tracejada: true, cor: chart.muted },
                ]}
              />
            </>
          ) : (
            <SerieAnualChart idx={idx} linhas={[{ codigo: s.codigo, label: s.nome, cor }]} anos={anosSerie.length > 1 ? anosSerie : anos} unidade={s.unidade} destaque={ano} />
          )}
        </div>
        {dims.length > 0 && (
          <div className="min-w-0">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-subtle">Detalhamento em {ano}</p>
            <DimensaoBars itens={dims} unidade={s.unidade} max={12} />
          </div>
        )}
      </div>
    </Card>
  )
}
