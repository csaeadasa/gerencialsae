import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3 } from 'lucide-react'
import { prefersReducedMotion } from '../../lib/cn'
import { pluralize } from '../../lib/format'
import { ChartCard, ChartTooltip, EmptyState, useChartTheme } from '../ui'
import { matchNota, type NotaFiltro } from './shared'

interface Props {
  /** Índice = nota (1–7; o índice 0 não é usado). */
  porNota: number[]
  semNota: number
  /** Faixa ativa no filtro da tabela: as demais barras ficam esmaecidas. */
  filtro: NotaFiltro
  className?: string
}

/** Histograma das notas finais (série única). */
export function NotasChart({ porNota, semNota, filtro, className }: Props) {
  const chart = useChartTheme()
  const [animate] = useState(() => !prefersReducedMotion())
  const data = [1, 2, 3, 4, 5, 6, 7].map((nota) => ({
    nota: String(nota),
    total: porNota[nota] ?? 0,
    ativo: filtro !== 'sem' && matchNota(nota, filtro),
  }))
  const comNota = data.reduce((s, d) => s + d.total, 0)

  return (
    <ChartCard
      title="Distribuição das certificações"
      subtitle={
        comNota
          ? `${pluralize(comNota, 'informação certificada', 'informações certificadas')}${semNota ? ` · ${semNota} NC` : ''}`
          : 'Nota de certificação (1 a 7)'
      }
      icon={BarChart3}
      className={className}
    >
      {comNota ? (
        <div className="h-[240px]" role="img" aria-label={describe(porNota)}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 22, right: 8, bottom: 0, left: -12 }}>
              <CartesianGrid vertical={false} stroke={chart.grid} strokeWidth={1} />
              <XAxis
                dataKey="nota"
                tick={chart.tick}
                tickLine={false}
                axisLine={{ stroke: chart.axis }}
                interval={0}
                tickMargin={8}
              />
              <YAxis allowDecimals={false} tick={chart.tick} tickLine={false} axisLine={false} width={44} />
              <Tooltip
                cursor={chart.cursor}
                content={
                  <ChartTooltip
                    labelFormatter={(l) => `Certificação ${String(l)}`}
                    valueFormatter={(v) => pluralize(v, 'informação', 'informações')}
                  />
                }
              />
              <Bar dataKey="total" name="Avaliações" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={animate}>
                {data.map((d) => (
                  <Cell
                    key={d.nota}
                    fill={chart.primary}
                    fillOpacity={filtro === 'todas' || d.ativo ? 1 : 0.28}
                    className="transition-[fill-opacity] duration-300"
                  />
                ))}
                <LabelList
                  dataKey="total"
                  position="top"
                  offset={6}
                  fill={chart.muted}
                  fontSize={12}
                  fontWeight={600}
                  formatter={(v: unknown) => (Number(v) > 0 ? String(v) : '')}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <EmptyState
          compact
          icon={BarChart3}
          title="Nenhuma informação certificada"
          description="As notas aparecem aqui assim que a confiança das informações for calculada."
        />
      )}
    </ChartCard>
  )
}

function describe(porNota: number[]): string {
  const parts = porNota.flatMap((n, nota) => (n && nota >= 1 ? [`certificação ${nota}: ${n}`] : []))
  return `Distribuição das notas de certificação — ${parts.join(', ')}`
}
