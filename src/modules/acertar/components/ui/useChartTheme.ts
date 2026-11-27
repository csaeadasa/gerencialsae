import { useMemo } from 'react'
import { useTheme } from '../../lib/theme'

export interface ChartTheme {
  /** Grade (1px, recessiva). */
  grid: string
  /** Linhas de eixo. */
  axis: string
  /** Texto principal. */
  text: string
  /** Texto de ticks/legendas. */
  muted: string
  /** Fundo do card (gaps entre barras/segmentos). */
  surface: string
  primary: string
  accent: string
  /** Categóricas em ordem fixa (nunca reciclar; 9ª série → "Outros"). */
  series: string[]
  /** Cores de status de entrega. */
  status: { entregue: string; pendente: string; naoEntregue: string; naoSeAplica: string }
  /** Props prontas para ticks dos eixos do Recharts. */
  tick: { fill: string; fontSize: number }
  /** Cursor de hover (barras). */
  cursor: { fill: string }
}

// Espelha os tokens de src/index.css. Paletas validadas (CVD/normal) nos dois temas;
// no claro, 3 tons ficam < 3:1 contra o fundo → sempre legenda e tooltip.
const LIGHT: ChartTheme = {
  grid: '#e9eef5',
  axis: '#cbd5e1',
  text: '#0f172a',
  muted: '#526178',
  surface: '#ffffff',
  primary: '#1b6fb0',
  accent: '#3f9a2e',
  series: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  status: { entregue: '#0ca30c', pendente: '#fab219', naoEntregue: '#d03b3b', naoSeAplica: '#94a3b8' },
  tick: { fill: '#526178', fontSize: 12 },
  cursor: { fill: 'rgba(27, 111, 176, 0.06)' },
}

const DARK: ChartTheme = {
  grid: '#1c2a45',
  axis: '#2c3d5f',
  text: '#e6edf7',
  muted: '#93a3bd',
  surface: '#111a2e',
  primary: '#2b9bd8',
  accent: '#5cb544',
  series: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#008300', '#9085e9', '#e66767'],
  status: { entregue: '#0ca30c', pendente: '#fab219', naoEntregue: '#d03b3b', naoSeAplica: '#64748b' },
  tick: { fill: '#93a3bd', fontSize: 12 },
  cursor: { fill: 'rgba(43, 155, 216, 0.08)' },
}

/** Cores dos gráficos (Recharts) para o tema atual. */
export function useChartTheme(): ChartTheme {
  const { theme } = useTheme()
  return useMemo(() => (theme === 'dark' ? DARK : LIGHT), [theme])
}
