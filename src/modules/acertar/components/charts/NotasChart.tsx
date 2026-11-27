import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Resumo } from '../../lib/api'
import { prefersReducedMotion } from '../../lib/cn'
import { fmtInt, pluralize } from '../../lib/format'
import { useChartTheme } from '../ui'
import { TipCard } from './TipCard'
import { niceScale } from './useWidth'

interface NotaRow {
  label: string
  nota: number | null
  total: number
}

const SEM_NOTA = 'NC'

/** Informações por nota de certificação (1–7 + NC, Guia Figuras 16/17). Série única; contagem no topo das colunas. */
export function NotasChart({ porNota, height = 248 }: { porNota: Resumo['avaliacoes']['por_nota']; height?: number }) {
  const chart = useChartTheme()
  const [reduced] = useState(prefersReducedMotion)
  const byNota = new Map(porNota.map((p) => [p.nota, p.total]))
  const rows: NotaRow[] = Array.from({ length: 7 }, (_, i) => ({ label: String(i + 1), nota: i + 1, total: byNota.get(i + 1) ?? 0 }))
  const sem = byNota.get(null) ?? 0
  if (sem > 0) rows.push({ label: SEM_NOTA, nota: null, total: sem })
  const scale = niceScale(Math.max(1, ...rows.map((r) => r.total)), 4)

  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height }}>
        <BarChart data={rows} margin={{ top: 22, right: 4, bottom: 0, left: 4 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={chart.grid} />
          <XAxis
            dataKey="label"
            interval={0}
            tickLine={false}
            axisLine={{ stroke: chart.axis }}
            tick={{ ...chart.tick, fontSize: 11 }}
            tickMargin={8}
          />
          <YAxis hide domain={[0, scale.max]} ticks={scale.ticks} allowDecimals={false} />
          <Tooltip
            cursor={chart.cursor}
            content={({ active, payload }) => {
              const r = active ? (payload?.[0]?.payload as NotaRow | undefined) : undefined
              if (!r) return null
              return (
                <TipCard
                  title={r.nota === null ? 'NC — não certificada' : `Certificação ${r.nota}`}
                  rows={[{ label: 'Indicadores', value: fmtInt(r.total), color: r.nota === null ? chart.status.naoSeAplica : chart.primary }]}
                  footer={r.total ? pluralize(r.total, 'indicador avaliado', 'indicadores avaliados') : 'Nenhum indicador com esta nota'}
                />
              )
            }}
          />
          <Bar dataKey="total" name="Indicadores" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={!reduced} animationDuration={800}>
            {rows.map((r) => (
              <Cell key={r.label} fill={r.nota === null ? chart.status.naoSeAplica : chart.primary} />
            ))}
            <LabelList
              dataKey="total"
              position="top"
              offset={6}
              formatter={(v: unknown) => (Number(v) > 0 ? fmtInt(Number(v)) : '')}
              style={{ fill: chart.text, fontSize: 11, fontWeight: 600 }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
