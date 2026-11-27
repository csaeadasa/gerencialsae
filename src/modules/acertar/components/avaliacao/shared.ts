// Regras e configurações da página Avaliação AC + AE (faixas, filtros de nota, importação, resumo).
// As faixas e a escala de notas seguem o Guia de Auditoria e Certificação (lib/metodologia.ts).
import type { Avaliacao, AvaliacaoInput, Indicador } from '../../lib/api'
import { nivelConfianca } from '../../lib/metodologia'
import type { FieldOption, ImportColumn, Tone } from '../ui'

// ---------------------------------------------------------------------------
// Faixas de confiança (Guia, Figura 11) — mesma regra de cor na tabela, nos KPIs e no resumo
// ---------------------------------------------------------------------------

export type FaixaKey = 'alta' | 'media' | 'baixa' | 'sem'

export const FAIXAS: { key: FaixaKey; label: string; range: string; tone: Tone }[] = [
  { key: 'alta', label: 'Alta (3)', range: 'maior que 75%', tone: 'success' },
  { key: 'media', label: 'Média (2)', range: '50% a 75%', tone: 'primary' },
  { key: 'baixa', label: 'Baixa (1)', range: 'abaixo de 50%', tone: 'warning' },
  { key: 'sem', label: 'Sem percentual', range: 'não calculado', tone: 'neutral' },
]

export function faixaConfianca(p: number | null | undefined): FaixaKey {
  const n = nivelConfianca(p)
  return n === 3 ? 'alta' : n === 2 ? 'media' : n === 1 ? 'baixa' : 'sem'
}

export const faixaTone = (p: number | null | undefined): Tone =>
  FAIXAS.find((f) => f.key === faixaConfianca(p))?.tone ?? 'neutral'

/** Tom da nota de certificação (mesma regra do NotaBadge): 6–7 sucesso, 4–5 info, 1–3 atenção. */
export function notaTone(n: number | null | undefined): Tone {
  if (n === null || n === undefined) return 'neutral'
  return n >= 6 ? 'success' : n >= 4 ? 'info' : 'warning'
}

// ---------------------------------------------------------------------------
// Filtro por nota (Guia, Figuras 16 e 17: 1 a 7; NC = não certificada)
// ---------------------------------------------------------------------------

export type NotaFiltro = 'todas' | 'alta' | 'media' | 'baixa' | 'sem'

export const NOTA_FILTROS: { value: NotaFiltro; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'alta', label: '6–7' },
  { value: 'media', label: '4–5' },
  { value: 'baixa', label: '1–3' },
  { value: 'sem', label: 'NC' },
]

export function notaBucket(n: number | null | undefined): Exclude<NotaFiltro, 'todas'> {
  if (n === null || n === undefined) return 'sem'
  if (n >= 6) return 'alta'
  if (n >= 4) return 'media'
  return 'baixa'
}

export const matchNota = (n: number | null | undefined, f: NotaFiltro) => f === 'todas' || notaBucket(n) === f

/** Valor do filtro de grupo para indicadores sem grupo. */
export const SEM_GRUPO = '__sem_grupo__'

export const matchGrupo = (g: string | null, f: string) => !f || (f === SEM_GRUPO ? !g : g === f)

// ---------------------------------------------------------------------------
// Resumo (KPIs e gráficos) calculado a partir da lista
// ---------------------------------------------------------------------------

export interface AvaliacaoStats {
  total: number
  mediaPercentual: number | null
  mediaNota: number | null
  mediaAc: number | null
  mediaAe: number | null
  /** Sem nota = NC (não certificada). */
  semNota: number
  /** Nota 7 (níveis máximos de confiança e exatidão). */
  notaMaxima: number
  /** Índice = nota (1–7); o índice 0 não é usado. */
  porNota: number[]
  porFaixa: Record<FaixaKey, number>
  grupos: number
  /** Confiança pendente ou parcial (há controles em auditoria). */
  confiancaPendente: number
  /** Exatidão pendente (ainda sem testes). */
  exatidaoPendente: number
}

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

function media(vals: (number | null | undefined)[]): number | null {
  const ok = vals.filter(isNum)
  return ok.length ? Math.round((ok.reduce((s, v) => s + v, 0) / ok.length) * 10) / 10 : null
}

export function resumir(rows: Avaliacao[]): AvaliacaoStats {
  const porNota = Array.from({ length: 8 }, () => 0)
  const porFaixa: Record<FaixaKey, number> = { alta: 0, media: 0, baixa: 0, sem: 0 }
  for (const r of rows) {
    if (isNum(r.nota) && r.nota >= 1 && r.nota <= 7) porNota[r.nota]++
    porFaixa[faixaConfianca(r.percentual)]++
  }
  return {
    total: rows.length,
    mediaPercentual: media(rows.map((r) => r.percentual)),
    mediaNota: media(rows.map((r) => r.nota)),
    mediaAc: media(rows.map((r) => r.ac)),
    mediaAe: media(rows.map((r) => r.ae)),
    semNota: rows.filter((r) => !isNum(r.nota)).length,
    notaMaxima: rows.filter((r) => r.nota === 7).length,
    porNota,
    porFaixa,
    grupos: new Set(rows.map((r) => r.grupo).filter(Boolean)).size,
    confiancaPendente: rows.filter((r) => r.situacao_confianca === 'PENDENTE' || r.situacao_confianca === 'PARCIAL').length,
    exatidaoPendente: rows.filter((r) => r.situacao_exatidao === 'PENDENTE').length,
  }
}

// ---------------------------------------------------------------------------
// Formulário (só os valores INFORMADOS; AC, AE efetiva e nota são calculados)
// ---------------------------------------------------------------------------

/** AE informada: "—" (vazio) + 1 a 3 (Guia, Figura 12). */
export const NIVEL_OPTIONS: FieldOption[] = [
  { value: '', label: '—' },
  { value: 1, label: '1 · Baixa' },
  { value: 2, label: '2 · Média' },
  { value: 3, label: '3 · Alta' },
]

const nivel = (v: unknown): number | null => (v === '' || v === null || v === undefined ? null : Number(v))

/** Valores convertidos do FormModal → corpo da API. */
export function toAvaliacaoInput(v: Record<string, unknown>): AvaliacaoInput {
  return {
    indicador_id: Number(v.indicador_id),
    percentual: (v.percentual as number | null) ?? null,
    ae: nivel(v.ae),
  }
}

/** Linha existente → corpo da API (usado para desfazer exclusões). */
export const rowToInput = (r: Avaliacao): AvaliacaoInput => ({
  indicador_id: r.indicador_id,
  percentual: r.percentual_informado,
  ac: r.ac_informado,
  ae: r.ae_informado,
})

export const indicadorLabel = (i: Pick<Indicador, 'sigla' | 'descricao'>) => `${i.sigla} — ${i.descricao}`

/** Mantém a lista ordenada por sigla (mesma ordem da API). */
export function upsertSorted(list: Avaliacao[] | null, row: Avaliacao): Avaliacao[] {
  const next = (list ?? []).filter((r) => r.id !== row.id)
  next.push(row)
  return next.sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { numeric: true }))
}

// ---------------------------------------------------------------------------
// Importação (vocabulário padronizado — ver PAGES.md)
// ---------------------------------------------------------------------------

export const IMPORT_COLUMNS: ImportColumn[] = [
  {
    key: 'sigla',
    label: 'Sigla',
    required: true,
    aliases: ['indicador', 'informação', 'informacao', 'codigo', 'código', 'ref', 'ref.'],
    parse: 'upper',
    example: 'AG001',
    help: 'Sigla da informação do SNIS/SINISA',
  },
  {
    key: 'descricao',
    label: 'Descrição',
    aliases: ['descricao', 'nome do indicador', 'nome da informação'],
    example: 'POPULAÇÃO TOTAL ATENDIDA COM ABASTECIMENTO DE ÁGUA',
    help: 'Necessária só para cadastrar uma informação nova',
  },
  {
    key: 'percentual',
    label: 'Percentual de confiança',
    aliases: ['percentual', '% confiança', '% de confiança', 'confiança', 'pct'],
    parse: 'percent',
    min: 0,
    max: 100,
    example: '83',
    help: 'Usado só enquanto nenhum controle vinculado estiver classificado',
  },
  {
    key: 'ae',
    label: 'AE',
    aliases: ['avaliação de exatidão', 'exatidão'],
    parse: 'int',
    min: 1,
    max: 3,
    example: '3',
    help: 'Usada só enquanto não houver testes de exatidão registrados',
  },
  {
    key: 'ac',
    label: 'AC',
    aliases: ['avaliação de confiança'],
    parse: 'int',
    min: 1,
    max: 3,
    example: '',
    help: 'Legado: só para linhas sem percentual (com percentual, o AC é calculado)',
  },
]
