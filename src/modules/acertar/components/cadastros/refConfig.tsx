// Configuração dos cadastros de referência (indicadores, processos, prestadoras, municípios e agências):
// campos do formulário, colunas da tabela, colunas de importação e rótulos — usada pela página Cadastros,
// pelo formulário de auditorias (criação rápida) e por qualquer combobox que precise "criar" uma referência.
import { Building, Hash, Landmark, MapPin, Workflow, type LucideIcon } from 'lucide-react'
import type { RefInputMap, RefMap, RefTipo } from '../../lib/api'
import { normalize } from '../../lib/format'
import { Badge, type Column, type FieldOption, type FormField, type ImportColumn } from '../ui'
import { EmUsoBadge } from './EmUsoBadge'

export const UFS: { sigla: string; nome: string }[] = [
  { sigla: 'AC', nome: 'Acre' },
  { sigla: 'AL', nome: 'Alagoas' },
  { sigla: 'AP', nome: 'Amapá' },
  { sigla: 'AM', nome: 'Amazonas' },
  { sigla: 'BA', nome: 'Bahia' },
  { sigla: 'CE', nome: 'Ceará' },
  { sigla: 'DF', nome: 'Distrito Federal' },
  { sigla: 'ES', nome: 'Espírito Santo' },
  { sigla: 'GO', nome: 'Goiás' },
  { sigla: 'MA', nome: 'Maranhão' },
  { sigla: 'MT', nome: 'Mato Grosso' },
  { sigla: 'MS', nome: 'Mato Grosso do Sul' },
  { sigla: 'MG', nome: 'Minas Gerais' },
  { sigla: 'PA', nome: 'Pará' },
  { sigla: 'PB', nome: 'Paraíba' },
  { sigla: 'PR', nome: 'Paraná' },
  { sigla: 'PE', nome: 'Pernambuco' },
  { sigla: 'PI', nome: 'Piauí' },
  { sigla: 'RJ', nome: 'Rio de Janeiro' },
  { sigla: 'RN', nome: 'Rio Grande do Norte' },
  { sigla: 'RS', nome: 'Rio Grande do Sul' },
  { sigla: 'RO', nome: 'Rondônia' },
  { sigla: 'RR', nome: 'Roraima' },
  { sigla: 'SC', nome: 'Santa Catarina' },
  { sigla: 'SP', nome: 'São Paulo' },
  { sigla: 'SE', nome: 'Sergipe' },
  { sigla: 'TO', nome: 'Tocantins' },
]
const UF_OPTIONS: FieldOption[] = UFS.map((u) => ({ value: u.sigla, label: `${u.sigla} — ${u.nome}` }))
const UF_PADRAO = 'DF'

export interface RefConfig<K extends RefTipo> {
  tipo: K
  /** Plural, para abas e títulos ("Indicadores"). */
  label: string
  /** Singular minúsculo ("indicador"). */
  singular: string
  /** Gênero gramatical (concordância: "criado/criada", "Novo/Nova"). */
  feminino: boolean
  icon: LucideIcon
  description: string
  /** O que referencia este cadastro (texto de "em uso"). */
  usoEm: string
  fields: (rows: readonly RefMap[K][], editing: RefMap[K] | null) => FormField[]
  columns: Column<RefMap[K]>[]
  importColumns: ImportColumn[]
  keyColumns: string[]
  /** Valores do formulário → corpo da API. */
  toInput: (v: Record<string, any>) => RefInputMap[K]
  /** Registro → valores iniciais do formulário. */
  initial: (row: RefMap[K]) => Record<string, unknown>
  /** Texto digitado no "Criar …" de um combobox → valores iniciais do formulário. */
  fromText: (text: string) => Record<string, unknown>
  /** Nome curto (toasts e confirmações). */
  nomeDe: (row: RefMap[K]) => string
  /** Opção de combobox/select. */
  option: (row: RefMap[K]) => FieldOption
  /** Filtro adicional da tabela (grupo, UF…). */
  facet?: { label: string; all: string; get: (row: RefMap[K]) => string | null }
}

type RefConfigMap = { [K in RefTipo]: RefConfig<K> }

// ---------------------------------------------------------------------------
// Utilitários
// ---------------------------------------------------------------------------

/** "Novo indicador" / "Nova prestadora". */
export const novoLabel = (c: { feminino: boolean; singular: string }) => `${c.feminino ? 'Nova' : 'Novo'} ${c.singular}`

/** "CAESB - Companhia…" já começa com a sigla → usa só o nome; senão "SIGLA — Nome". */
export function siglaNome(sigla: string, nome: string): string {
  return normalize(nome).startsWith(normalize(sigla)) ? nome : `${sigla} — ${nome}`
}

/** Remove o prefixo "SIGLA - " do nome (exibição em cards). */
export function nomeSemSigla(sigla: string, nome: string): string {
  const n = nome.trim()
  if (!normalize(n).startsWith(normalize(sigla))) return n
  const rest = n.slice(sigla.length).replace(/^\s*[-–—:·|]\s*/, '').trim()
  return rest || n
}

const same = (a: unknown, b: unknown) => normalize(a) === normalize(b)

/** Erro se outro registro (≠ editing) já tiver a mesma chave. */
function unique<T extends { id: number }>(rows: readonly T[], editing: T | null, match: (r: T) => boolean, msg: string) {
  return rows.some((r) => r.id !== editing?.id && match(r)) ? msg : null
}

/** "Brasília/DF", "Brasília - DF", "Brasília (DF)" → { nome, uf }. */
function splitUf(text: string): { nome: string; uf: string | null } {
  const m = /^(.*?)\s*(?:[/\-–(,]\s*)([A-Za-z]{2})\)?\s*$/.exec(text.trim())
  if (m && UFS.some((u) => u.sigla === m[2].toUpperCase())) return { nome: m[1].trim(), uf: m[2].toUpperCase() }
  return { nome: text.trim(), uf: null }
}

/** "CAESB - Companhia…" → sigla + nome; "CAESB" → sigla; "Companhia de…" → nome. */
function splitSigla(text: string): { sigla: string; nome: string } {
  const t = text.trim()
  const m = /^([A-Za-z0-9]{2,12})\s+[-–—]\s+(.+)$/.exec(t)
  if (m) return { sigla: m[1].toUpperCase(), nome: t }
  if (!/\s/.test(t) && t.length <= 12) return { sigla: t.toUpperCase(), nome: '' }
  return { sigla: '', nome: t }
}

const emUsoColumn = <T extends { em_uso: number }>(usoEm: string): Column<T> => ({
  key: 'em_uso',
  header: 'Em uso',
  align: 'center',
  width: '110px',
  searchable: false,
  value: (r) => r.em_uso,
  render: (r) => <EmUsoBadge n={r.em_uso} usoEm={usoEm} />,
})

const siglaCell = (s: string) => <span className="font-mono text-[13px] font-semibold tracking-tight text-fg">{s}</span>
const ufCell = (uf: string) => (
  <span className="inline-flex h-6 min-w-[2.25rem] items-center justify-center rounded-md bg-surface-2 px-1.5 font-mono text-xs font-semibold text-muted ring-1 ring-inset ring-border">
    {uf}
  </span>
)

const UF_FIELD: FormField = { name: 'uf', label: 'UF', type: 'select', required: true, options: UF_OPTIONS, placeholder: 'Selecione a UF' }

const ufImport: ImportColumn = { key: 'uf', label: 'UF', required: true, parse: 'uf', aliases: ['estado', 'sigla uf'], example: 'DF' }

// ---------------------------------------------------------------------------
// Configuração por tipo
// ---------------------------------------------------------------------------

export const REF_CONFIG: RefConfigMap = {
  indicadores: {
    tipo: 'indicadores',
    label: 'Indicadores',
    singular: 'indicador',
    feminino: false,
    icon: Hash,
    description: 'Indicadores avaliados (AC + AE) e usados como “Dado” nas evidências substantivas.',
    usoEm: 'avaliações e evidências',
    fields: (rows, editing) => {
      const grupos = [...new Set(rows.map((r) => r.grupo).filter((g): g is string => !!g))].sort((a, b) =>
        a.localeCompare(b, 'pt-BR'),
      )
      return [
        {
          name: 'sigla',
          label: 'Sigla',
          type: 'text',
          required: true,
          uppercase: true,
          maxLength: 50,
          placeholder: 'Ex.: AG001',
          validate: (v) => unique(rows, editing, (r) => same(r.sigla, v), 'Já existe um indicador com esta sigla'),
        },
        {
          name: 'grupo',
          label: 'Grupo',
          type: 'combobox',
          placeholder: 'Sem grupo',
          options: grupos.map((g) => ({ value: g, label: g })),
          onCreateOption: async (text) => ({ value: text.trim(), label: text.trim() }),
          createLabel: 'Usar o grupo',
          help: 'Ex.: Água, Esgoto, Financeiro.',
        },
        {
          name: 'descricao',
          label: 'Descrição',
          type: 'textarea',
          required: true,
          maxLength: 2000,
          placeholder: 'Ex.: POPULAÇÃO TOTAL ATENDIDA COM ABASTECIMENTO DE ÁGUA',
        },
      ]
    },
    columns: [
      { key: 'sigla', header: 'Sigla', width: '120px', render: (r) => siglaCell(r.sigla) },
      {
        key: 'descricao',
        header: 'Descrição',
        render: (r) => <span className="line-clamp-2 min-w-[14rem] leading-snug">{r.descricao}</span>,
      },
      {
        key: 'grupo',
        header: 'Grupo',
        width: '150px',
        hideBelow: 'sm',
        render: (r) => (r.grupo ? <Badge tone="neutral">{r.grupo}</Badge> : <span className="text-subtle">—</span>),
      },
      emUsoColumn('avaliações e evidências'),
    ],
    importColumns: [
      { key: 'sigla', label: 'Sigla', required: true, parse: 'upper', aliases: ['indicador', 'codigo', 'código', 'cod'], example: 'AG001' },
      {
        key: 'descricao',
        label: 'Descrição',
        required: true,
        aliases: ['descricao', 'nome do indicador', 'nome', 'indicador descrição'],
        example: 'POPULAÇÃO TOTAL ATENDIDA COM ABASTECIMENTO DE ÁGUA',
      },
      { key: 'grupo', label: 'Grupo', aliases: ['categoria', 'grupo do indicador'], example: 'Água' },
    ],
    keyColumns: ['sigla'],
    toInput: (v) => ({ sigla: v.sigla, descricao: v.descricao, grupo: v.grupo ?? null }),
    initial: (r) => ({ sigla: r.sigla, descricao: r.descricao, grupo: r.grupo }),
    fromText: (text) =>
      /^[A-Za-z]{2,4}\d{2,4}$/.test(text.trim()) ? { sigla: text.trim().toUpperCase() } : { descricao: text.trim() },
    nomeDe: (r) => r.sigla,
    option: (r) => ({ value: r.id, label: `${r.sigla} — ${r.descricao}`, hint: r.grupo ?? undefined }),
    facet: { label: 'Grupo', all: 'Todos os grupos', get: (r) => r.grupo },
  },

  processos: {
    tipo: 'processos',
    label: 'Processos',
    singular: 'processo',
    feminino: false,
    icon: Workflow,
    description: 'Processos das solicitações de informação (CT), do radar e do autodiagnóstico.',
    usoEm: 'solicitações e autodiagnóstico',
    fields: (rows, editing) => [
      {
        name: 'nome',
        label: 'Nome',
        type: 'text',
        required: true,
        maxLength: 255,
        colSpan: 2,
        placeholder: 'Ex.: Comercial',
        validate: (v) => unique(rows, editing, (r) => same(r.nome, v), 'Já existe um processo com este nome'),
      },
    ],
    columns: [
      { key: 'nome', header: 'Nome', render: (r) => <span className="font-medium">{r.nome}</span> },
      emUsoColumn('solicitações e autodiagnóstico'),
    ],
    importColumns: [
      { key: 'nome', label: 'Nome', required: true, aliases: ['processo', 'nome do processo'], example: 'Comercial' },
    ],
    keyColumns: ['nome'],
    toInput: (v) => ({ nome: v.nome }),
    initial: (r) => ({ nome: r.nome }),
    fromText: (text) => ({ nome: text.trim() }),
    nomeDe: (r) => r.nome,
    option: (r) => ({ value: r.id, label: r.nome }),
  },

  prestadoras: {
    tipo: 'prestadoras',
    label: 'Prestadoras',
    singular: 'prestadora',
    feminino: true,
    icon: Building,
    description: 'Prestadoras de serviço auditadas.',
    usoEm: 'auditorias',
    fields: (rows, editing) => [
      {
        name: 'sigla',
        label: 'Sigla',
        type: 'text',
        required: true,
        uppercase: true,
        maxLength: 50,
        colSpan: 2,
        placeholder: 'Ex.: CAESB',
        validate: (v) => unique(rows, editing, (r) => same(r.sigla, v), 'Já existe uma prestadora com esta sigla'),
      },
      {
        name: 'nome',
        label: 'Nome',
        type: 'text',
        required: true,
        maxLength: 255,
        colSpan: 2,
        placeholder: 'Ex.: Companhia de Saneamento Ambiental do Distrito Federal',
      },
    ],
    columns: [
      { key: 'sigla', header: 'Sigla', width: '140px', render: (r) => siglaCell(r.sigla) },
      { key: 'nome', header: 'Nome', render: (r) => <span className="line-clamp-2 min-w-[12rem]">{r.nome}</span> },
      emUsoColumn('auditorias'),
    ],
    importColumns: [
      { key: 'sigla', label: 'Sigla', required: true, parse: 'upper', aliases: ['sigla da prestadora'], example: 'CAESB' },
      {
        key: 'nome',
        label: 'Nome',
        required: true,
        aliases: ['prestadora', 'nome da prestadora', 'razao social', 'razão social'],
        example: 'Companhia de Saneamento Ambiental do Distrito Federal',
      },
    ],
    keyColumns: ['sigla'],
    toInput: (v) => ({ sigla: v.sigla, nome: v.nome }),
    initial: (r) => ({ sigla: r.sigla, nome: r.nome }),
    fromText: (text) => splitSigla(text),
    nomeDe: (r) => r.sigla,
    option: (r) => ({ value: r.id, label: siglaNome(r.sigla, r.nome) }),
  },

  municipios: {
    tipo: 'municipios',
    label: 'Municípios',
    singular: 'município',
    feminino: false,
    icon: MapPin,
    description: 'Municípios atendidos pelas prestadoras auditadas.',
    usoEm: 'auditorias',
    fields: () => [
      {
        name: 'nome',
        label: 'Nome',
        type: 'text',
        required: true,
        maxLength: 255,
        placeholder: 'Ex.: Brasília',
      },
      // nome + UF repetidos → 409 da API (mensagem no topo do formulário)
      UF_FIELD,
    ],
    columns: [
      { key: 'nome', header: 'Nome', render: (r) => <span className="font-medium">{r.nome}</span> },
      { key: 'uf', header: 'UF', width: '90px', align: 'center', render: (r) => ufCell(r.uf) },
      emUsoColumn('auditorias'),
    ],
    importColumns: [
      { key: 'nome', label: 'Nome', required: true, aliases: ['município', 'municipio', 'cidade', 'nome do município'], example: 'Brasília' },
      ufImport,
    ],
    keyColumns: ['nome', 'uf'],
    toInput: (v) => ({ nome: v.nome, uf: v.uf }),
    initial: (r) => ({ nome: r.nome, uf: r.uf }),
    fromText: (text) => {
      const { nome, uf } = splitUf(text)
      return { nome, uf: uf ?? UF_PADRAO }
    },
    nomeDe: (r) => `${r.nome}/${r.uf}`,
    option: (r) => ({ value: r.id, label: `${r.nome}/${r.uf}` }),
    facet: { label: 'UF', all: 'Todas as UFs', get: (r) => r.uf },
  },

  agencias: {
    tipo: 'agencias',
    label: 'Agências',
    singular: 'agência',
    feminino: true,
    icon: Landmark,
    description: 'Agências reguladoras responsáveis pelas auditorias.',
    usoEm: 'auditorias',
    fields: () => [
      {
        name: 'sigla',
        label: 'Sigla',
        type: 'text',
        required: true,
        uppercase: true,
        maxLength: 50,
        placeholder: 'Ex.: ADASA',
      },
      // sigla + UF repetidas → 409 da API (mensagem no topo do formulário)
      UF_FIELD,
      {
        name: 'nome',
        label: 'Nome',
        type: 'text',
        required: true,
        maxLength: 255,
        colSpan: 2,
        placeholder: 'Ex.: ADASA - DF',
      },
    ],
    columns: [
      { key: 'sigla', header: 'Sigla', width: '140px', render: (r) => siglaCell(r.sigla) },
      { key: 'nome', header: 'Nome', render: (r) => <span className="line-clamp-2 min-w-[12rem]">{r.nome}</span> },
      { key: 'uf', header: 'UF', width: '90px', align: 'center', render: (r) => ufCell(r.uf) },
      emUsoColumn('auditorias'),
    ],
    importColumns: [
      { key: 'sigla', label: 'Sigla', required: true, parse: 'upper', aliases: ['sigla da agência', 'sigla da agencia'], example: 'ADASA' },
      {
        key: 'nome',
        label: 'Nome',
        required: true,
        aliases: ['agência', 'agencia', 'agência reguladora', 'agencia reguladora', 'nome da agência'],
        example: 'ADASA - DF',
      },
      ufImport,
    ],
    keyColumns: ['sigla', 'uf'],
    toInput: (v) => ({ sigla: v.sigla, nome: v.nome, uf: v.uf }),
    initial: (r) => ({ sigla: r.sigla, nome: r.nome, uf: r.uf }),
    fromText: (text) => {
      const { nome, uf } = splitUf(text)
      return { ...splitSigla(nome), uf: uf ?? UF_PADRAO }
    },
    nomeDe: (r) => `${r.sigla}/${r.uf}`,
    option: (r) => ({ value: r.id, label: siglaNome(r.sigla, r.nome), hint: r.uf }),
    facet: { label: 'UF', all: 'Todas as UFs', get: (r) => r.uf },
  },
}
