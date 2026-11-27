import { useMemo, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Banknote, ChartColumn, ChartLine, Droplets, Factory, FolderOpen, HardHat, Landmark, Receipt, Users, Waves } from 'lucide-react'
import { api } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtInt, pluralize } from '../../lib/format'
import { fmtSerie, indexarSeries } from '../../lib/series'
import { useFetch } from '../../lib/useFetch'
import { Card, ChartCard, ChartLegend, EmptyState, ErrorState, KpiCard, Skeleton, useChartTheme } from '../ui'
import { DimensaoBars, SerieAnualChart, SerieMensalChart } from './SerieCharts'
import { SerieKpi, VariacaoHint } from './SerieKpi'

const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })

const linkCls =
  'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary-ink outline-hidden transition-colors hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-primary/45'

/** Seção do Dashboard com os dados importados (séries e documentos) do ano da auditoria. */
export function DadosPrestadora({ ano }: { ano: number }) {
  const chart = useChartTheme()
  const { data, loading, error, reload } = useFetch(() => Promise.all([api.series(), api.documentos()]), [])
  const idx = useMemo(() => (data ? indexarSeries(data[0]) : null), [data])
  const docs = data?.[1]

  const anosComDados = idx ? idx.anos('AG002').concat(idx.anos('FN017')).filter((a, i, l) => l.indexOf(a) === i).sort() : []
  const docsAno = useMemo(() => (docs ?? []).filter((d) => d.anos.includes(ano)), [docs, ano])
  const porProcesso = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of docsAno) m.set(d.processo ?? 'Geral / sem processo', (m.get(d.processo ?? 'Geral / sem processo') ?? 0) + 1)
    return [...m].map(([dimensao, valor]) => ({ dimensao, valor })).sort((a, b) => b.valor - a.valor)
  }, [docsAno])

  const fatAno = (a: number) => {
    const ag = idx?.anual('FAT_AGUA_VALOR', a) ?? null
    const es = idx?.anual('FAT_ESGOTO_VALOR', a) ?? null
    return ag === null && es === null ? null : (ag ?? 0) + (es ?? 0)
  }
  const temSeries = anosComDados.includes(ano)

  const cabecalho = (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 id="dados-prestadora" className="text-sm font-semibold text-fg">
          Dados da prestadora · {ano}
        </h2>
        <p className="text-xs text-muted">Extraídos dos documentos importados das pastas Página 1 a 6</p>
      </div>
      <div className="flex items-center gap-1">
        <Link to={`/indicadores?ano=${ano}`} className={linkCls}>
          <ChartLine size={14} aria-hidden /> Indicadores
        </Link>
        <Link to={`/documentos?ano=${ano}`} className={linkCls}>
          <FolderOpen size={14} aria-hidden /> Documentos de {ano}
        </Link>
      </div>
    </div>
  )

  if (error && !data) {
    return (
      <section aria-labelledby="dados-prestadora">
        {cabecalho}
        <Card>
          <ErrorState message={error} onRetry={() => void reload()} compact />
        </Card>
      </section>
    )
  }

  if (loading || !idx) {
    return (
      <section aria-labelledby="dados-prestadora" aria-busy>
        {cabecalho}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-[118px]" />
          ))}
        </div>
      </section>
    )
  }

  const cardDocumentos = (
    <ChartCard
      className="animate-fade-up lg:col-span-5"
      title={`Documentos de ${ano}`}
      subtitle={`${pluralize(docsAno.length, 'documento único', 'documentos únicos')} por processo`}
      icon={FolderOpen}
      actions={
        <Link to={`/documentos?ano=${ano}`} className={linkCls}>
          Abrir <ArrowUpRight size={14} aria-hidden />
        </Link>
      }
    >
      {porProcesso.length ? (
        <DimensaoBars itens={porProcesso} unidade="documentos" max={7} />
      ) : (
        <EmptyState compact icon={FolderOpen} title={`Nenhum documento de ${ano}`} />
      )}
    </ChartCard>
  )

  // ano sem séries (ex.: 2023): avisa quais anos têm dados e mostra só os documentos do ano
  if (!temSeries) {
    return (
      <section aria-labelledby="dados-prestadora">
        {cabecalho}
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className={docsAno.length ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <EmptyState
              icon={ChartColumn}
              title={`Sem indicadores importados para ${ano}`}
              description={
                anosComDados.length
                  ? `As planilhas importadas cobrem ${anosComDados.join(', ')}. Selecione uma auditoria desses anos ou veja todos os indicadores.`
                  : 'Importe as pastas de documentos para ver os dados aqui.'
              }
              action={
                <Link to="/indicadores" className={linkCls}>
                  Ver indicadores <ArrowUpRight size={14} aria-hidden />
                </Link>
              }
            />
          </Card>
          {docsAno.length > 0 && cardDocumentos}
        </div>
      </section>
    )
  }

  return (
    <section aria-labelledby="dados-prestadora" className="space-y-4">
      {cabecalho}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SerieKpi idx={idx} codigo="AG001" ano={ano} icon={Users} tone="info" i={0} label="População atendida com água" />
        <SerieKpi idx={idx} codigo="AG002" ano={ano} icon={Droplets} i={1} label="Ligações ativas de água" />
        <SerieKpi idx={idx} codigo="AG011" ano={ano} icon={Droplets} i={2} label="Volume de água faturado" />
        <SerieKpi idx={idx} codigo="ES006" ano={ano} icon={Factory} tone="accent" i={3} label="Esgoto tratado" />
        <KpiCard
          className="animate-fade-up"
          style={stagger(4)}
          label="Faturamento água + esgoto"
          icon={Receipt}
          tone="success"
          value={fatAno(ano)}
          format={(n) => fmtSerie(n, 'R$', true)}
          hint={<VariacaoHint codigo="LIFAI" valor={fatAno(ano)} anterior={fatAno(ano - 1)} ano={ano} />}
        />
        <SerieKpi idx={idx} codigo="ARRECADACAO" ano={ano} icon={Banknote} tone="success" i={5} label="Arrecadação" />
        <SerieKpi idx={idx} codigo="INVESTIMENTOS" ano={ano} icon={HardHat} tone="warning" i={6} label="Investimentos" />
        <SerieKpi idx={idx} codigo="FN017" ano={ano} icon={Landmark} tone="warning" i={7} label="Despesas totais (DTS)" />
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          className="animate-fade-up lg:col-span-7"
          title="Volumes mensais"
          subtitle={`Água faturada, esgoto faturado e esgoto tratado · ${ano} · m³`}
          icon={Waves}
          legend={
            <ChartLegend
              items={[
                { label: 'Água faturada (AG011)', color: chart.series[0], shape: 'line' },
                { label: 'Esgoto faturado (ES007)', color: chart.series[1], shape: 'line' },
                { label: 'Esgoto tratado (ES006)', color: chart.series[2], shape: 'line' },
              ]}
            />
          }
        >
          <SerieMensalChart
            idx={idx}
            ano={ano}
            unidade="1.000 m³"
            linhas={[
              { codigo: 'AG011', label: 'Água faturada' },
              { codigo: 'ES007', label: 'Esgoto faturado' },
              { codigo: 'ES006', label: 'Esgoto tratado' },
            ]}
          />
        </ChartCard>

        {cardDocumentos}

        <ChartCard
          className="animate-fade-up lg:col-span-7"
          title="Faturamento × arrecadação"
          subtitle={`Valor faturado (LIFAI) e arrecadado por mês · ${ano}`}
          icon={Receipt}
          legend={
            <ChartLegend
              items={[
                { label: 'Faturado — água', color: chart.series[0] },
                { label: 'Faturado — esgoto', color: chart.series[1] },
                { label: 'Arrecadação', color: chart.series[2], shape: 'line' },
              ]}
            />
          }
        >
          <SerieMensalChart
            idx={idx}
            ano={ano}
            unidade="R$"
            linhas={[
              { codigo: 'FAT_AGUA_VALOR', label: 'Faturado — água', tipo: 'barra' },
              { codigo: 'FAT_ESGOTO_VALOR', label: 'Faturado — esgoto', tipo: 'barra' },
              { codigo: 'ARRECADACAO', label: 'Arrecadação', tipo: 'linha' },
            ]}
          />
        </ChartCard>

        <ChartCard
          className="animate-fade-up lg:col-span-5"
          title="Despesas e investimentos por ano"
          subtitle={`${ano} em destaque`}
          icon={Landmark}
          legend={
            <ChartLegend
              items={[
                { label: 'DTS (FN017)', color: chart.series[0] },
                { label: 'DEX (FN015)', color: chart.series[1] },
                { label: 'Investimentos', color: chart.series[2] },
              ]}
            />
          }
        >
          <SerieAnualChart
            idx={idx}
            unidade="R$"
            destaque={ano}
            anos={anosComDados}
            linhas={[
              { codigo: 'FN017', label: 'DTS (FN017)' },
              { codigo: 'FN015', label: 'DEX (FN015)' },
              { codigo: 'INVESTIMENTOS', label: 'Investimentos' },
            ]}
          />
        </ChartCard>
      </div>

      <p className={cn('text-xs text-muted')}>
        {fmtInt(idx.series.length)} séries · {fmtInt(data?.[0].valores.length ?? 0)} valores importados ·{' '}
        <Link to={`/indicadores?ano=${ano}`} className="font-medium text-primary-ink hover:underline">
          ver todas por grupo
        </Link>
      </p>
    </section>
  )
}
