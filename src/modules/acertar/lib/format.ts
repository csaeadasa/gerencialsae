// Formatação pt-BR e utilitários de texto (puros — sem dependências).

type Num = number | null | undefined

const intFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 })
const decFmts = new Map<number, Intl.NumberFormat>()
function decFmt(digits: number) {
  let f = decFmts.get(digits)
  if (!f) {
    f = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: digits })
    decFmts.set(digits, f)
  }
  return f
}

const isNum = (n: Num): n is number => typeof n === 'number' && Number.isFinite(n)

/** 1234 → "1.234"; null → "—". */
export function fmtInt(n: Num): string {
  return isNum(n) ? intFmt.format(n) : '—'
}

/** 83.5 → "83,5"; até `digits` casas (sem zeros à direita). */
export function fmtDec(n: Num, digits = 1): string {
  return isNum(n) ? decFmt(digits).format(n) : '—'
}

/** 83.5 → "83,5%". `n` já em 0-100. */
export function fmtPct(n: Num, digits = 0): string {
  return isNum(n) ? `${decFmt(digits).format(n)}%` : '—'
}

/** Tamanho de arquivo legível. */
export function fmtBytes(bytes: Num): string {
  if (!isNum(bytes) || bytes <= 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${fmtDec(bytes / 1024, 0)} KB`
  return `${fmtDec(bytes / 1024 / 1024, 1)} MB`
}

/**
 * pluralize(3, 'linha') → "3 linhas"; pluralize(1, 'item', 'itens') → "1 item".
 * Com `withCount=false` devolve só a palavra.
 */
export function pluralize(n: number, singular: string, plural?: string, withCount = true): string {
  const word = Math.abs(n) === 1 ? singular : (plural ?? `${singular}s`)
  return withCount ? `${fmtInt(n)} ${word}` : word
}

/** Minúsculas, sem acentos e sem espaços nas pontas (para busca/comparação). */
export function normalize(s: unknown): string {
  if (s === null || s === undefined) return ''
  return String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** "Maria da Silva" → "MS"; "admin" → "AD". */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '')
    .trim()
    .split(/[\s._-]+/)
    .filter((p) => p && !/^(da|de|do|das|dos|e)$/i.test(p))
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/**
 * Converte texto numérico em pt-BR ou en para número.
 * "1.234,5" → 1234.5 · "83,5" → 83.5 · "83%" → 83 · "1,234.5" → 1234.5 · "0.835" → 0.835 · "" → null.
 * Retorna NaN quando o texto não é um número.
 */
export function parseNumberBR(input: unknown): number | null {
  if (input === null || input === undefined) return null
  if (typeof input === 'number') return Number.isFinite(input) ? input : NaN
  let s = String(input).trim()
  if (!s) return null
  s = s.replace(/[\s %]/g, '').replace(/^R\$/i, '')
  if (!s) return NaN
  let neg = false
  if (/^\(.*\)$/.test(s)) {
    neg = true
    s = s.slice(1, -1)
  }
  if (s.startsWith('-')) {
    neg = !neg
    s = s.slice(1)
  } else if (s.startsWith('+')) {
    s = s.slice(1)
  }
  const hasDot = s.includes('.')
  const hasComma = s.includes(',')
  if (hasDot && hasComma) {
    // o separador que aparece por último é o decimal
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.')
    else s = s.replace(/,/g, '')
  } else if (hasComma) {
    // "1,234,567" (milhar en) ou "83,5" (decimal pt-BR)
    s = /^\d{1,3}(,\d{3}){2,}$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.')
  } else if (hasDot) {
    // "1.234" / "12.345.678" = milhar pt-BR; "83.5" / "0.835" = decimal
    if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return NaN
  const n = Number(s)
  return neg ? -n : n
}
