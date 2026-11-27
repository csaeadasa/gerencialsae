// Leitura de planilhas (CSV/TSV/XLSX/colar do Excel), mapeamento de colunas, conversão de valores e exportação CSV.
// Funções puras (exceto leitura de arquivo/download) — testáveis em Node.
import Papa from 'papaparse'
import { normalize, parseNumberBR } from './format.ts'

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export type ImportParse = 'text' | 'upper' | 'int' | 'number' | 'percent' | 'bool' | 'status' | 'uf'

export interface ImportColumn {
  /** Nome do campo enviado à API. */
  key: string
  /** Cabeçalho usado no modelo e no mapeamento. */
  label: string
  /** Célula não pode ficar vazia (quando a coluna está mapeada). */
  required?: boolean
  /** Outros nomes de cabeçalho aceitos no auto-mapeamento. */
  aliases?: string[]
  parse?: ImportParse
  min?: number
  max?: number
  /** Valores permitidos (comparação sem acento/caixa; envia a forma canônica). */
  options?: readonly string[]
  /** Valor de exemplo para o modelo CSV. */
  example?: string
  help?: string
}

export type RawCell = string | number | boolean | Date | null | undefined
export type RawTable = RawCell[][]

export interface ParsedCell {
  value: unknown
  error?: string
  /** true → campo fica FORA da linha enviada (não sobrescreve nada). */
  omit?: boolean
}

export interface PreviewRow {
  /** Nº da linha na planilha (cabeçalho = 1). */
  linha: number
  values: Record<string, unknown>
  /** Erros por campo (key → mensagem). */
  errors: Record<string, string>
  /** Erros da linha inteira (ex.: chave repetida). */
  rowErrors: string[]
  duplicate: boolean
  valid: boolean
}

export interface ParsedSheet {
  headers: string[]
  /** Linhas de dados (sem o cabeçalho), com o nº da linha original. */
  rows: { linha: number; cells: RawCell[] }[]
}

export const MAX_IMPORT_ROWS = 5000

// ---------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------

/** Decodifica bytes de texto: UTF-8 (com/sem BOM) ou, se inválido, Windows-1252 (CSV "ANSI" do Excel). */
export function decodeText(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    text = new TextDecoder('windows-1252').decode(bytes)
  }
  return text.replace(/^﻿/, '')
}

/** Detecta o separador pelo 1º registro não vazio (fora de aspas): tab > ; > , > |. */
export function detectDelimiter(text: string): string {
  const candidates = ['\t', ';', ',', '|']
  const counts = new Map(candidates.map((c) => [c, 0]))
  let inQuotes = false
  let started = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (started) break
      continue
    } else if (!inQuotes && counts.has(ch)) counts.set(ch, counts.get(ch)! + 1)
    if (ch.trim()) started = true
  }
  let best = ','
  let max = 0
  for (const c of candidates) {
    const n = counts.get(c)!
    if (n > max) {
      max = n
      best = c
    }
  }
  return best
}

/** Texto delimitado (CSV/TSV/colado do Excel) → matriz de strings. Aspas e quebras de linha em células são respeitadas. */
export function parseDelimitedText(text: string, delimiter?: string): string[][] {
  const clean = text.replace(/^﻿/, '')
  const res = Papa.parse<string[]>(clean, {
    delimiter: delimiter ?? detectDelimiter(clean),
    skipEmptyLines: false,
    header: false,
  })
  return res.data
}

const isXlsx = (f: File) => /\.(xlsx|xlsm)$/i.test(f.name) || f.type.includes('spreadsheetml')

/** Lê um arquivo .csv/.tsv/.txt/.xlsx → matriz de células. XLSX é carregado sob demanda. */
export async function readTableFromFile(file: File): Promise<RawTable> {
  if (/\.xls$/i.test(file.name)) {
    throw new Error('Arquivos .xls (Excel 97-2003) não são suportados. Salve como .xlsx ou CSV e tente de novo.')
  }
  if (isXlsx(file)) {
    const { readSheet } = await import('read-excel-file/browser')
    const data = await readSheet(file)
    return data.map((row) => row.map((c) => c as unknown as RawCell))
  }
  if (/\.(ods|numbers|pdf|docx?)$/i.test(file.name)) {
    throw new Error('Formato não suportado. Use CSV, TSV, TXT ou XLSX.')
  }
  return parseDelimitedText(decodeText(await file.arrayBuffer()))
}

const cellText = (c: RawCell): string => {
  if (c === null || c === undefined) return ''
  if (c instanceof Date) return isoDate(c)
  return String(c).trim()
}

/** Separa cabeçalho (1º registro não vazio) e linhas de dados não vazias, preservando o nº da linha. */
export function splitSheet(table: RawTable): ParsedSheet {
  let h = 0
  while (h < table.length && !(table[h] ?? []).some((c) => cellText(c))) h++
  if (h >= table.length) return { headers: [], rows: [] }
  const headerCells = table[h]
  let width = headerCells.length
  while (width > 0 && !cellText(headerCells[width - 1])) width--
  const headers = headerCells.slice(0, width).map((c, i) => cellText(c) || `Coluna ${i + 1}`)
  const rows: ParsedSheet['rows'] = []
  for (let i = h + 1; i < table.length; i++) {
    const cells = table[i] ?? []
    if (!cells.some((c) => cellText(c))) continue
    rows.push({ linha: i + 1, cells: headers.map((_, j) => cells[j]) })
  }
  return { headers, rows }
}

// ---------------------------------------------------------------------------
// Mapeamento de colunas
// ---------------------------------------------------------------------------

/** "Percentual de confiança (%)" → "percentualdeconfianca". */
export function normalizeHeader(s: unknown): string {
  return normalize(s).replace(/[^a-z0-9]/g, '')
}

/** Para cada cabeçalho do arquivo, a `key` da coluna correspondente (ou null). Cada coluna é usada uma vez. */
export function autoMap(headers: string[], columns: ImportColumn[]): (string | null)[] {
  const cands = columns.map((c) => ({
    key: c.key,
    names: [c.key, c.label, ...(c.aliases ?? [])].map(normalizeHeader).filter(Boolean),
  }))
  const result: (string | null)[] = headers.map(() => null)
  const used = new Set<string>()
  const norm = headers.map(normalizeHeader)

  // 1) correspondência exata
  norm.forEach((nh, i) => {
    if (!nh) return
    const c = cands.find((c) => !used.has(c.key) && c.names.includes(nh))
    if (c) {
      result[i] = c.key
      used.add(c.key)
    }
  })
  // 2) prefixo (ex.: "Percentual de confiança (%)" ↔ "Percentual")
  norm.forEach((nh, i) => {
    if (result[i] || nh.length < 3) return
    const c = cands.find(
      (c) => !used.has(c.key) && c.names.some((n) => n.length >= 3 && (nh.startsWith(n) || n.startsWith(nh))),
    )
    if (c) {
      result[i] = c.key
      used.add(c.key)
    }
  })
  return result
}

// ---------------------------------------------------------------------------
// Conversão de valores
// ---------------------------------------------------------------------------

const TRUE_WORDS = new Set(['sim', 's', 'x', 'true', '1', 'yes', 'y', 'verdadeiro', 'v', 'ok'])
const FALSE_WORDS = new Set(['nao', 'n', 'false', '0', 'no', 'falso', 'f', '-'])

type StatusImport = 'Dados entregues' | 'Pendente' | 'Não entregue' | 'Não se aplica'

const STATUS_MAP: Record<string, StatusImport> = {
  'dados entregues': 'Dados entregues',
  'dado entregue': 'Dados entregues',
  entregue: 'Dados entregues',
  entregues: 'Dados entregues',
  ok: 'Dados entregues',
  pendente: 'Pendente',
  pendentes: 'Pendente',
  'nao entregue': 'Não entregue',
  'nao entregues': 'Não entregue',
  naoentregue: 'Não entregue',
  'nao se aplica': 'Não se aplica',
  'n a': 'Não se aplica',
}

/** "entregue" → "Dados entregues"; "nao entregue" → "Não entregue"; desconhecido → null. */
export function parseStatus(raw: unknown): StatusImport | null {
  const k = normalize(raw).replace(/[_.,;:!-]+/g, ' ').replace(/\s+/g, ' ').trim()
  return STATUS_MAP[k] ?? null
}

/** sim/s/x/true/1/yes → true; não/nao/n/false/0/no/vazio → false; outro → null. */
export function parseBool(raw: unknown): boolean | null {
  if (typeof raw === 'boolean') return raw
  if (typeof raw === 'number') return raw === 1 ? true : raw === 0 ? false : null
  const k = normalize(raw)
  if (!k) return false
  if (TRUE_WORDS.has(k)) return true
  if (FALSE_WORDS.has(k)) return false
  return null
}

function isoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6

function checkRange(n: number, col: ImportColumn, min?: number, max?: number): string | undefined {
  const lo = col.min ?? min
  const hi = col.max ?? max
  if (lo !== undefined && n < lo) return `Mínimo ${lo}`
  if (hi !== undefined && n > hi) return `Máximo ${hi}`
  return undefined
}

export interface ParseCellOptions {
  /**
   * Percentual vindo de XLSX: célula numérica 0 < n < 1 é sempre fração do Excel (0,835 → 83,5).
   * true = a COLUNA inteira está em frações (todas em 0–1), então 1 também vira 100 (célula "100%").
   */
  fractionPercent?: boolean
}

/** true se as células numéricas da coluna parecem frações de % do Excel (todas em 0–1 e alguma não inteira). */
export function looksLikeFractionPercent(cells: RawCell[]): boolean {
  const nums = cells.filter((c): c is number => typeof c === 'number' && Number.isFinite(c))
  return nums.length > 0 && nums.every((n) => n >= 0 && n <= 1) && nums.some((n) => n > 0 && n < 1)
}

/**
 * Converte uma célula conforme a coluna. Vazio: chave/obrigatória → erro; bool → false;
 * status/opções → omitido (não sobrescreve); demais → null.
 */
export function parseCell(raw: RawCell, col: ImportColumn, isKey = false, opts?: ParseCellOptions): ParsedCell {
  const kind = col.parse ?? 'text'
  const text = cellText(raw)

  if (!text && typeof raw !== 'boolean') {
    if (isKey) return { value: null, error: 'Chave obrigatória' }
    if (col.required) return { value: null, error: 'Obrigatório' }
    if (kind === 'bool') return { value: false }
    if (kind === 'status' || col.options) return { value: undefined, omit: true }
    return { value: null }
  }

  switch (kind) {
    case 'int':
    case 'number':
    case 'percent': {
      let n = typeof raw === 'number' ? raw : parseNumberBR(text)
      if (n === null || Number.isNaN(n)) return { value: text, error: 'Número inválido' }
      // XLSX em formato % chega como fração (0,85 → 85; 1 → 100)
      if (kind === 'percent' && typeof raw === 'number' && ((raw > 0 && raw < 1) || (opts?.fractionPercent && raw === 1))) {
        n = n * 100
      }
      n = round6(n)
      if (kind === 'int' && !Number.isInteger(n)) return { value: n, error: 'Deve ser um número inteiro' }
      const err = kind === 'percent' ? checkRange(n, col, 0, 100) : checkRange(n, col)
      return err ? { value: n, error: err } : { value: n }
    }
    case 'bool': {
      const b = parseBool(raw)
      return b === null ? { value: text, error: 'Use Sim ou Não' } : { value: b }
    }
    case 'status': {
      const s = parseStatus(text)
      return s ? { value: s } : { value: text, error: 'Status inválido (Dados entregues, Pendente ou Não entregue)' }
    }
    case 'uf': {
      const uf = text.toUpperCase()
      return /^[A-Z]{2}$/.test(uf) ? { value: uf } : { value: uf, error: 'UF deve ter 2 letras' }
    }
    case 'upper':
    case 'text':
    default: {
      const v = kind === 'upper' ? text.toUpperCase() : text
      if (col.options) {
        const hit = col.options.find((o) => normalize(o) === normalize(v))
        return hit ? { value: hit } : { value: v, error: `Valor inválido. Use: ${col.options.join(', ')}` }
      }
      return { value: v }
    }
  }
}

/**
 * Monta a pré-visualização: converte as células mapeadas, valida e marca chaves repetidas no arquivo.
 * `mapping[i]` = key da coluna para o cabeçalho i (null = ignorar).
 */
export function buildPreview(
  sheet: ParsedSheet,
  mapping: (string | null)[],
  columns: ImportColumn[],
  keyColumns: string[],
): PreviewRow[] {
  const byKey = new Map(columns.map((c) => [c.key, c]))
  const mapped = mapping
    .map((key, idx) => ({ idx, col: key ? byKey.get(key) : undefined }))
    .filter((m): m is { idx: number; col: ImportColumn } => !!m.col)
    .map((m) => ({
      ...m,
      // decide por COLUNA se números de % vieram como fração do Excel (evita 100% → 1)
      opts:
        m.col.parse === 'percent'
          ? { fractionPercent: looksLikeFractionPercent(sheet.rows.map((r) => r.cells[m.idx])) }
          : undefined,
    }))
  const keySet = new Set(keyColumns)

  const out: PreviewRow[] = sheet.rows.map(({ linha, cells }) => {
    const values: Record<string, unknown> = {}
    const errors: Record<string, string> = {}
    for (const { idx, col, opts } of mapped) {
      const r = parseCell(cells[idx], col, keySet.has(col.key), opts)
      if (r.error) errors[col.key] = r.error
      if (!r.omit) values[col.key] = r.value
    }
    return { linha, values, errors, rowErrors: [], duplicate: false, valid: true }
  })

  // chaves repetidas dentro do arquivo
  const mappedKeys = keyColumns.filter((k) => mapped.some((m) => m.col.key === k))
  if (mappedKeys.length === keyColumns.length && keyColumns.length) {
    const groups = new Map<string, PreviewRow[]>()
    for (const row of out) {
      if (keyColumns.some((k) => row.errors[k])) continue
      const id = keyColumns.map((k) => normalize(row.values[k])).join('\u0001')
      const g = groups.get(id)
      if (g) g.push(row)
      else groups.set(id, [row])
    }
    for (const g of groups.values()) {
      if (g.length < 2) continue
      const linhas = g.map((r) => r.linha).join(', ')
      for (const row of g) {
        row.duplicate = true
        row.rowErrors.push(`Chave repetida no arquivo (linhas ${linhas})`)
      }
    }
  }

  for (const row of out) row.valid = !Object.keys(row.errors).length && !row.rowErrors.length
  return out
}

/** Linhas prontas para a API (com `_linha`). */
export function toImportPayload(rows: PreviewRow[]): Record<string, unknown>[] {
  return rows.map((r) => ({ _linha: r.linha, ...r.values }))
}

// ---------------------------------------------------------------------------
// Exportação CSV (Excel pt-BR: BOM UTF-8, separador ";")
// ---------------------------------------------------------------------------

export interface CsvColumn<T> {
  header: string
  value: (row: T) => unknown
}

function csvValue(v: unknown): string {
  if (v === null || v === undefined) return ''
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).replace('.', ',') : ''
  if (v instanceof Date) return isoDate(v)
  const s = String(v)
  // evita que o Excel interprete texto como fórmula
  return /^[=+@]/.test(s) ? ` ${s}` : s
}

function csvCell(s: string): string {
  return /[";\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Gera o conteúdo CSV (com BOM). */
export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const lines = [columns.map((c) => csvCell(c.header)).join(';')]
  for (const row of rows) lines.push(columns.map((c) => csvCell(csvValue(c.value(row)))).join(';'))
  return `﻿${lines.join('\r\n')}\r\n`
}

const safeName = (nome: string) =>
  nome
    .trim()
    .replace(/\.csv$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-') || 'dados'

/** Baixa um Blob como arquivo. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Exporta linhas para CSV (abre direto no Excel em pt-BR). */
export function exportCsv<T>(nome: string, columns: CsvColumn<T>[], rows: T[]) {
  downloadBlob(new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' }), `${safeName(nome)}.csv`)
}

/** Conteúdo do modelo: cabeçalhos = labels + 1 linha de exemplo (se houver). */
export function templateCsv(columns: ImportColumn[]): string {
  const cols: CsvColumn<null>[] = columns.map((c) => ({ header: c.label, value: () => c.example ?? '' }))
  const hasExample = columns.some((c) => c.example)
  return toCsv(cols, hasExample ? [null] : [])
}

/** Baixa o modelo CSV de importação. */
export function downloadTemplate(nome: string, columns: ImportColumn[]) {
  const base = safeName(nome)
  const file = /^modelo/i.test(base) ? base : `modelo-${base}`
  downloadBlob(new Blob([templateCsv(columns)], { type: 'text/csv;charset=utf-8' }), `${file}.csv`)
}

/** Descrição curta do formato aceito (para a lista de colunas). */
export function describeColumn(col: ImportColumn): string {
  if (col.options) return col.options.join(' · ')
  switch (col.parse) {
    case 'int':
      return col.min !== undefined || col.max !== undefined
        ? `Inteiro ${col.min ?? ''}–${col.max ?? ''}`.replace(/–$/, '+')
        : 'Inteiro'
    case 'number':
      return 'Número (ex.: 1.234,5)'
    case 'percent':
      return `Percentual ${col.min ?? 0}–${col.max ?? 100}`
    case 'bool':
      return 'Sim / Não'
    case 'status':
      return 'Dados entregues · Pendente · Não entregue'
    case 'uf':
      return 'UF (2 letras)'
    case 'upper':
      return 'Texto (maiúsculas)'
    default:
      return 'Texto'
  }
}
