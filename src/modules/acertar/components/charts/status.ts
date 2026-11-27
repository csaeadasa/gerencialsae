// Faixas de status de entrega usadas nos gráficos (mesma semântica do /radar):
// itens "inexistentes" contam como "Não se aplica" e saem das demais faixas — as 4 somam o total.
import type { LucideIcon } from 'lucide-react'
import type { StatusEntrega } from '../../lib/api'
import { fmtInt } from '../../lib/format'
import { STATUS_META, TONE_TEXT, type ChartTheme } from '../ui'
import type { TipRow } from './TipCard'

export type StatusKey = 'entregue' | 'pendente' | 'naoEntregue' | 'naoSeAplica'

/** Ordem fixa (legendas, pilhas, tooltips). */
export const STATUS_KEYS: StatusKey[] = ['entregue', 'pendente', 'naoEntregue', 'naoSeAplica']

export type StatusCounts = Record<StatusKey, number>

const LABEL: Record<StatusKey, string> = {
  entregue: 'Dados entregues',
  pendente: 'Pendente',
  naoEntregue: 'Não entregue',
  naoSeAplica: 'Não se aplica',
}

const PLURAL: Record<StatusKey, string> = {
  entregue: 'Entregues',
  pendente: 'Pendentes',
  naoEntregue: 'Não entregues',
  naoSeAplica: 'Não se aplica',
}

export interface StatusInfo {
  key: StatusKey
  label: string
  plural: string
  icon: LucideIcon
  /** Classe de texto/ícone legível sobre a superfície. */
  ink: string
}

export const STATUS_INFO: Record<StatusKey, StatusInfo> = Object.fromEntries(
  STATUS_KEYS.map((k) => {
    const meta = STATUS_META[LABEL[k]]
    return [k, { key: k, label: LABEL[k], plural: PLURAL[k], icon: meta.icon, ink: TONE_TEXT[meta.tone] }]
  }),
) as Record<StatusKey, StatusInfo>

export const STATUS_KEY_OF: Record<StatusEntrega, StatusKey> = {
  'Dados entregues': 'entregue',
  Pendente: 'pendente',
  'Não entregue': 'naoEntregue',
  'Não se aplica': 'naoSeAplica',
}

/** Faixa de um item: inexistente → "Não se aplica"; senão o próprio status (que também pode ser "Não se aplica"). */
export function bucketOf(item: { status: StatusEntrega; inexistente: boolean }): StatusKey {
  return item.inexistente ? 'naoSeAplica' : STATUS_KEY_OF[item.status]
}

export const zeroCounts = (): StatusCounts => ({ entregue: 0, pendente: 0, naoEntregue: 0, naoSeAplica: 0 })

export const countsTotal = (c: StatusCounts) => c.entregue + c.pendente + c.naoEntregue + c.naoSeAplica

/** % entregue sobre os itens aplicáveis (desconsidera "Não se aplica"); null se não houver. */
export function pctEntregue(c: StatusCounts): number | null {
  const base = countsTotal(c) - c.naoSeAplica
  return base > 0 ? Math.round((c.entregue / base) * 100) : null
}

/** Linha de tooltip de um status (marcador + ícone + rótulo + valor). */
export function statusTipRow(chart: ChartTheme, key: StatusKey, value: number): TipRow {
  const info = STATUS_INFO[key]
  return { label: info.label, value: fmtInt(value), color: chart.status[key], icon: info.icon, iconClass: info.ink, dim: !value }
}
