// Filtros de status (KPIs + SegmentedControl) e sugestão de código.
import { CircleCheck, CircleDashed, CircleX, Clock, type LucideIcon } from 'lucide-react'
import type { Tone } from '../ui'
import type { EntregaRow } from './types'

export type FiltroStatus = 'todos' | 'entregue' | 'pendente' | 'nao_entregue' | 'inexistente'

export interface FiltroMeta {
  key: Exclude<FiltroStatus, 'todos'>
  label: string
  short: string
  tone: Tone
  icon: LucideIcon
  match: (r: EntregaRow) => boolean
}

/** Status contam independentemente de "inexistente"; "Não se aplica" reúne os inexistentes e o status de mesmo nome. */
export const FILTROS: FiltroMeta[] = [
  { key: 'entregue', label: 'Dados entregues', short: 'Entregues', tone: 'success', icon: CircleCheck, match: (r) => r.status === 'Dados entregues' },
  { key: 'pendente', label: 'Pendentes', short: 'Pendentes', tone: 'warning', icon: Clock, match: (r) => r.status === 'Pendente' },
  { key: 'nao_entregue', label: 'Não entregues', short: 'Não entregues', tone: 'danger', icon: CircleX, match: (r) => r.status === 'Não entregue' },
  { key: 'inexistente', label: 'Não se aplica', short: 'Não se aplica', tone: 'neutral', icon: CircleDashed, match: (r) => r.inexistente || r.status === 'Não se aplica' },
]

export type Contagem = Record<FiltroStatus, number>

export function contar(rows: EntregaRow[]): Contagem {
  const c: Contagem = { todos: rows.length, entregue: 0, pendente: 0, nao_entregue: 0, inexistente: 0 }
  for (const r of rows) for (const f of FILTROS) if (f.match(r)) c[f.key]++
  return c
}

export function casaStatus(r: EntregaRow, filtro: FiltroStatus): boolean {
  return filtro === 'todos' || !!FILTROS.find((f) => f.key === filtro)?.match(r)
}

/**
 * Próximo código livre mantendo o prefixo mais usado e o nº de dígitos existente:
 * CT001…CT003 → CT004; TS01…TS04 → TS05. Sem códigos numerados → `padrao`.
 */
export function proximoCodigo(codigos: string[], padrao: string): string {
  const usados = new Set(codigos.map((c) => c.trim().toUpperCase()))
  const partes = [...usados]
    .map((c) => /^(.*?)(\d+)$/.exec(c))
    .filter((m): m is RegExpExecArray => !!m)
  if (!partes.length) return padrao

  const freq = new Map<string, number>()
  for (const m of partes) freq.set(m[1], (freq.get(m[1]) ?? 0) + 1)
  const prefixo = [...freq.entries()].sort((a, b) => b[1] - a[1])[0][0]
  const mesmos = partes.filter((m) => m[1] === prefixo)
  const maior = mesmos.reduce((a, b) => (Number(b[2]) > Number(a[2]) ? b : a))
  const digitos = maior[2].length

  let n = Number(maior[2]) + 1
  let codigo = `${prefixo}${String(n).padStart(digitos, '0')}`
  while (usados.has(codigo)) {
    n++
    codigo = `${prefixo}${String(n).padStart(digitos, '0')}`
  }
  return codigo
}
