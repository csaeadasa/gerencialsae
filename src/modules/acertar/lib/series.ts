// Séries importadas das planilhas: índice para consultas rápidas e formatação por unidade.
import type { Serie, SeriesData } from './api'
import { fmtDec, fmtInt } from './format'

export const MESES_CURTOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export interface SeriesIndex {
  series: Serie[]
  serie: (codigo: string) => Serie | undefined
  /** Valor do ano: o anual informado (mês 0) ou, sem ele, a soma / o último mês, conforme a série. */
  anual: (codigo: string, ano: number, dimensao?: string) => number | null
  /** 12 posições (jan…dez); null onde não há valor. */
  mensal: (codigo: string, ano: number, dimensao?: string) => (number | null)[]
  /** Quantos meses têm valor no ano (para marcar somas parciais). */
  meses: (codigo: string, ano: number) => number
  /** Anos com valor (de uma série, ou de todas). */
  anos: (codigo?: string) => number[]
  /** Dimensões (ETE, categoria, RA…) com valor no ano, da maior para a menor. */
  dimensoes: (codigo: string, ano: number) => { dimensao: string; valor: number }[]
}

export function indexarSeries(data: SeriesData): SeriesIndex {
  const porCodigo = new Map(data.series.map((s) => [s.codigo, s]))
  const mapa = new Map<string, (number | null)[]>() // "codigo|dimensao|ano" → [anual, jan…dez]
  const anosPorCodigo = new Map<string, Set<number>>()
  const dims = new Map<string, Set<string>>() // "codigo|ano" → dimensões
  for (const [codigo, dimensao, ano, mes, valor] of data.valores) {
    const k = `${codigo}|${dimensao}|${ano}`
    let arr = mapa.get(k)
    if (!arr) mapa.set(k, (arr = Array<number | null>(13).fill(null)))
    arr[mes] = valor
    if (dimensao) {
      const kd = `${codigo}|${ano}`
      if (!dims.has(kd)) dims.set(kd, new Set())
      dims.get(kd)!.add(dimensao)
    } else {
      if (!anosPorCodigo.has(codigo)) anosPorCodigo.set(codigo, new Set())
      anosPorCodigo.get(codigo)!.add(ano)
    }
  }

  const anual = (codigo: string, ano: number, dimensao = ''): number | null => {
    const arr = mapa.get(`${codigo}|${dimensao}|${ano}`)
    if (!arr) return null
    if (arr[0] !== null) return arr[0]
    const meses = arr.slice(1).filter((v): v is number => v !== null)
    if (!meses.length) return null
    if (porCodigo.get(codigo)?.agregacao === 'soma') return meses.reduce((s, v) => s + v, 0)
    for (let m = 12; m >= 1; m--) if (arr[m] !== null) return arr[m]
    return null
  }

  return {
    series: data.series,
    serie: (codigo) => porCodigo.get(codigo),
    anual,
    mensal: (codigo, ano, dimensao = '') => (mapa.get(`${codigo}|${dimensao}|${ano}`) ?? Array(13).fill(null)).slice(1),
    meses: (codigo, ano) => (mapa.get(`${codigo}||${ano}`) ?? []).slice(1).filter((v) => v !== null).length,
    anos: (codigo) => {
      const set = codigo ? (anosPorCodigo.get(codigo) ?? new Set<number>()) : new Set([...anosPorCodigo.values()].flatMap((s) => [...s]))
      return [...set].sort((a, b) => a - b)
    },
    dimensoes: (codigo, ano) =>
      [...(dims.get(`${codigo}|${ano}`) ?? [])]
        .map((dimensao) => ({ dimensao, valor: anual(codigo, ano, dimensao) ?? 0 }))
        .sort((a, b) => b.valor - a.valor),
  }
}

/** 1.767.604.485 → "1,77 bi"; 245.961.903 → "246 mi"; 12.345 → "12,3 mil". */
export function fmtCompacto(n: number): string {
  const a = Math.abs(n)
  if (a >= 1e9) return `${fmtDec(n / 1e9, 2)} bi`
  if (a >= 1e6) return `${fmtDec(n / 1e6, a >= 1e8 ? 0 : 1)} mi`
  if (a >= 1e4) return `${fmtDec(n / 1e3, 1)} mil`
  return fmtDec(n, 1)
}

const SINGULAR: Record<string, string> = {
  documentos: 'documento',
  'ligações': 'ligação',
  economias: 'economia',
  'ocorrências': 'ocorrência',
}

/** Valor com a unidade da série. `compacto` abrevia (para cards e eixos). Volumes vêm em 1.000 m³. */
export function fmtSerie(v: number | null | undefined, unidade: string, compacto = false): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—'
  switch (unidade) {
    case 'R$':
      return compacto ? `R$ ${fmtCompacto(v)}` : `R$ ${fmtInt(v)}`
    case '1.000 m³':
      return compacto ? `${fmtCompacto(v * 1000)} m³` : `${fmtInt(v)} mil m³`
    case '%':
      return `${fmtDec(v, 1)}%`
    case 'km':
      return `${fmtInt(v)} km`
    default:
      return `${compacto ? fmtCompacto(v) : fmtInt(v)} ${Math.abs(v) === 1 ? (SINGULAR[unidade] ?? unidade) : unidade}`
  }
}

/** Unidade mostrada junto dos eixos (volumes saem em m³, já multiplicados por mil). */
export const unidadeEixo = (unidade: string) => (unidade === '1.000 m³' ? 'm³' : unidade)

/** Só o número, abreviado (eixos de gráfico). */
export function fmtEixo(v: number, unidade: string): string {
  if (unidade === '1.000 m³') return fmtCompacto(v * 1000)
  if (unidade === '%') return `${fmtDec(v, 0)}%`
  return fmtCompacto(v)
}

/** Variação % entre dois valores (null se não dá para calcular). */
export function variacao(atual: number | null, anterior: number | null): number | null {
  if (atual === null || anterior === null || anterior === 0) return null
  return ((atual - anterior) / Math.abs(anterior)) * 100
}
