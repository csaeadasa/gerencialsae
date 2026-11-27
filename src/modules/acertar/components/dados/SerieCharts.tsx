import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { cn, prefersReducedMotion } from '../../lib/cn'
import { fmtPct } from '../../lib/format'
import { MESES_CURTOS, fmtEixo, fmtSerie, type SeriesIndex } from '../../lib/series'
import { ChartTooltip, useChartTheme } from '../ui'

export interface LinhaSerie {
  codigo: string
  label: string
  dimensao?: string
  /** Ano desta linha (padrão: o ano do gráfico) — ex.: ano anterior para comparar. */
  ano?: number
  tipo?: 'barra' | 'linha'
  cor?: string
  tracejada?: boolean
}

/** Valores mensais (jan…dez) de uma ou mais séries com a mesma unidade. */
export function SerieMensalChart({
  idx,
  linhas,
  ano,
  unidade,
  height = 260,
}: {
  idx: SeriesIndex
  linhas: LinhaSerie[]
  ano: number
  unidade: string
  height?: number
}) {
  const chart = useChartTheme()
  const [reduced] = useState(prefersReducedMotion)
  const valores = linhas.map((l) => idx.mensal(l.codigo, l.ano ?? ano, l.dimensao))
  const data = MESES_CURTOS.map((mes, i) => Object.fromEntries([['mes', mes], ...valores.map((v, j) => [`s${j}`, v[i]])]))

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis dataKey="mes" tickLine={false} axisLine={{ stroke: chart.axis }} tick={{ ...chart.tick, fontSize: 11 }} tickMargin={8} />
          <YAxis
            width={58}
            tickLine={false}
            axisLine={false}
            tick={{ ...chart.tick, fontSize: 11 }}
            tickFormatter={(v: number) => fmtEixo(v, unidade)}
          />
          <Tooltip cursor={chart.cursor} content={<ChartTooltip valueFormatter={(v) => fmtSerie(v, unidade)} />} />
          {linhas.map((l, j) => {
            const cor = l.cor ?? chart.series[j % chart.series.length]
            return l.tipo === 'barra' ? (
              <Bar
                key={j}
                dataKey={`s${j}`}
                name={l.label}
                fill={cor}
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
                isAnimationActive={!reduced}
                animationDuration={700}
              />
            ) : (
              <Line
                key={j}
                dataKey={`s${j}`}
                name={l.label}
                stroke={cor}
                strokeWidth={2}
                strokeDasharray={l.tracejada ? '5 4' : undefined}
                dot={false}
                activeDot={{ r: 4 }}
                connectNulls
                isAnimationActive={!reduced}
                animationDuration={700}
              />
            )
          })}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Valor anual por ano (uma ou mais séries com a mesma unidade); o ano em destaque fica mais forte. */
export function SerieAnualChart({
  idx,
  linhas,
  anos,
  unidade,
  destaque,
  height = 240,
}: {
  idx: SeriesIndex
  linhas: { codigo: string; label: string; cor?: string }[]
  anos: number[]
  unidade: string
  destaque?: number
  height?: number
}) {
  const chart = useChartTheme()
  const [reduced] = useState(prefersReducedMotion)
  const data = anos.map((ano) => Object.fromEntries([['ano', String(ano)], ...linhas.map((l, j) => [`s${j}`, idx.anual(l.codigo, ano)])]))

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} barCategoryGap="28%">
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis dataKey="ano" tickLine={false} axisLine={{ stroke: chart.axis }} tick={{ ...chart.tick, fontSize: 12 }} tickMargin={8} />
          <YAxis
            width={58}
            tickLine={false}
            axisLine={false}
            tick={{ ...chart.tick, fontSize: 11 }}
            tickFormatter={(v: number) => fmtEixo(v, unidade)}
          />
          <Tooltip cursor={chart.cursor} content={<ChartTooltip valueFormatter={(v) => fmtSerie(v, unidade)} />} />
          {linhas.map((l, j) => {
            const cor = l.cor ?? chart.series[j % chart.series.length]
            return (
              <Bar key={j} dataKey={`s${j}`} name={l.label} fill={cor} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={!reduced}>
                {data.map((d) => (
                  <Cell key={String(d.ano)} fill={cor} fillOpacity={destaque === undefined || Number(d.ano) === destaque ? 1 : 0.45} />
                ))}
              </Bar>
            )
          })}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Barras horizontais (HTML) do valor por dimensão: ETE, categoria, região… — top N + "Outras". */
export function DimensaoBars({
  itens,
  unidade,
  max = 10,
  cor,
  className,
}: {
  itens: { dimensao: string; valor: number }[]
  unidade: string
  max?: number
  cor?: string
  className?: string
}) {
  const chart = useChartTheme()
  const top = itens.slice(0, max)
  const resto = itens.slice(max)
  const linhas = resto.length
    ? [...top, { dimensao: `Outras (${resto.length})`, valor: resto.reduce((s, i) => s + i.valor, 0) }]
    : top
  const maior = Math.max(...linhas.map((l) => Math.abs(l.valor)), 1)
  const total = itens.reduce((s, i) => s + i.valor, 0)

  return (
    <ul className={cn('space-y-2.5', className)}>
      {linhas.map((l, i) => (
        <li key={l.dimensao} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate text-fg" title={l.dimensao}>
              {l.dimensao}
            </span>
            <span className="shrink-0 tabular-nums text-muted">
              <span className="font-semibold text-fg">{fmtSerie(l.valor, unidade, true)}</span>
              {total > 0 && <span className="ml-1.5 text-xs">{fmtPct((l.valor / total) * 100, 1)}</span>}
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full origin-left animate-grow-x rounded-full"
              style={{
                width: `${Math.max(1.5, (Math.abs(l.valor) / maior) * 100)}%`,
                background: cor ?? chart.primary,
                opacity: i >= top.length ? 0.5 : 1,
                animationDelay: `${i * 40}ms`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
