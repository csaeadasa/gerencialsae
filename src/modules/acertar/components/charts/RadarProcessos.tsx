import { useState } from 'react'
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { RadarItem } from '../../lib/api'
import { prefersReducedMotion } from '../../lib/cn'
import { fmtInt } from '../../lib/format'
import { useChartTheme } from '../ui'
import { STATUS_INFO, statusTipRow, type StatusKey } from './status'
import { TipCard } from './TipCard'
import { useWidth, niceScale } from './useWidth'

interface RadarRow {
  processo: string
  entregue: number
  naoSeAplica: number
  item: RadarItem
}

/** Quebra o rótulo em até `maxLines` linhas de ~`maxChars` (reticências no excesso). */
function wrapLabel(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (next.length <= maxChars || !cur) cur = next
    else {
      lines.push(cur)
      cur = w
    }
  }
  if (cur) lines.push(cur)
  const out = lines.slice(0, maxLines)
  const cut = lines.length > maxLines
  const last = out.length - 1
  if (out[last].length > maxChars || cut) {
    const base = out[last].length > maxChars ? out[last].slice(0, maxChars - 1) : out[last]
    out[last] = `${base.replace(/[\s/–-]+$/, '')}…`
  }
  return out
}

interface TickProps {
  x: number
  y: number
  textAnchor: 'start' | 'middle' | 'end' | 'inherit'
  verticalAnchor?: 'start' | 'middle' | 'end'
  payload: { value: string }
}

function AngleTick({ x, y, textAnchor, verticalAnchor, payload, maxChars, fill, fontSize }: TickProps & { maxChars: number; fill: string; fontSize: number }) {
  const lines = wrapLabel(String(payload.value), maxChars, 2)
  const lh = fontSize + 2
  const shift = verticalAnchor === 'end' ? -(lines.length - 1) * lh : verticalAnchor === 'middle' ? -((lines.length - 1) * lh) / 2 : 0
  const first = verticalAnchor === 'start' ? '0.71em' : verticalAnchor === 'end' ? '0' : '0.35em'
  return (
    <text x={x} y={y + shift} textAnchor={textAnchor} fill={fill} fontSize={fontSize}>
      <title>{payload.value}</title>
      {lines.map((l, i) => (
        <tspan key={i} x={x} dy={i === 0 ? first : lh}>
          {l}
        </tspan>
      ))}
    </text>
  )
}

const TIP_KEYS: { key: StatusKey; field: keyof RadarItem }[] = [
  { key: 'entregue', field: 'entregue' },
  { key: 'pendente', field: 'pendente' },
  { key: 'naoEntregue', field: 'nao_entregue' },
  { key: 'naoSeAplica', field: 'nao_se_aplica' },
]

/** Radar por processo: "Dados entregues" × "Não se aplica" (como no relatório original). */
export function RadarProcessos({ data, height = 380 }: { data: RadarItem[]; height?: number }) {
  const chart = useChartTheme()
  const [ref, width] = useWidth()
  const [reduced] = useState(prefersReducedMotion)
  const narrow = width > 0 && width < 540
  const rows: RadarRow[] = data.map((d) => ({ processo: d.processo, entregue: d.entregue, naoSeAplica: d.nao_se_aplica, item: d }))
  const peak = Math.max(1, ...rows.map((r) => Math.max(r.entregue, r.naoSeAplica)))
  const scale = niceScale(peak, 4)
  const dot = (color: string) => ({ r: 3.5, fill: color, stroke: chart.surface, strokeWidth: 2 })

  return (
    <div ref={ref} className="w-full" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>
        <RadarChart data={rows} outerRadius={narrow ? '56%' : '70%'} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <PolarGrid stroke={chart.grid} />
          <PolarAngleAxis
            dataKey="processo"
            stroke={chart.grid}
            tick={(p: unknown) => (
              <AngleTick {...(p as TickProps)} maxChars={narrow ? 11 : 20} fill={chart.muted} fontSize={narrow ? 10 : 11} />
            )}
          />
          <PolarRadiusAxis
            angle={rows.length > 2 ? 90 - 180 / rows.length : 90}
            domain={[0, scale.max]}
            tickCount={scale.ticks.length}
            allowDecimals={false}
            axisLine={false}
            tick={{ fill: chart.muted, fontSize: 10 }}
            stroke={chart.grid}
          />
          <Radar
            name={STATUS_INFO.naoSeAplica.label}
            dataKey="naoSeAplica"
            stroke={chart.status.naoSeAplica}
            fill={chart.status.naoSeAplica}
            fillOpacity={0.14}
            strokeWidth={2}
            dot={dot(chart.status.naoSeAplica)}
            activeDot={{ r: 5, stroke: chart.surface, strokeWidth: 2 }}
            isAnimationActive={!reduced}
            animationDuration={900}
          />
          <Radar
            name={STATUS_INFO.entregue.label}
            dataKey="entregue"
            stroke={chart.status.entregue}
            fill={chart.status.entregue}
            fillOpacity={0.2}
            strokeWidth={2}
            dot={dot(chart.status.entregue)}
            activeDot={{ r: 5, stroke: chart.surface, strokeWidth: 2 }}
            isAnimationActive={!reduced}
            animationDuration={900}
          />
          <Tooltip
            cursor={{ stroke: chart.axis, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const row = active ? (payload?.[0]?.payload as RadarRow | undefined) : undefined
              if (!row) return null
              return (
                <TipCard
                  title={row.processo}
                  rows={TIP_KEYS.map(({ key, field }) => statusTipRow(chart, key, row.item[field] as number))}
                  total={{ label: 'Total de CTs', value: fmtInt(row.item.total) }}
                />
              )
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
