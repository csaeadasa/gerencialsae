// Cliente da API Acertar — CONTRATO ÚNICO entre frontend e backend.
// Toda rota usada pelo frontend está aqui; o backend (server/acertar) implementa exatamente estas formas.

// A API do módulo fica em /api/acertar, na mesma origem do Gerencial SAE. A autenticação é a sessão
// do próprio sistema (cookie httpOnly enviado pelo navegador) — não há token nem login do módulo.
import type {
  FonteClassificacao,
  Metodologia,
  NivelImplementacao,
  SituacaoConfianca,
  SituacaoExatidao,
  VersaoGuia,
} from './metodologia'

const BASE = '/api/acertar'
export const API_BASE = BASE

type UnauthorizedHandler = () => void
let onUnauthorized: UnauthorizedHandler | null = null

/** Registra o que fazer quando a sessão do sistema expira (o módulo encerra a sessão no Gerencial SAE). */
export function setUnauthorizedHandler(fn: UnauthorizedHandler | null) {
  onUnauthorized = fn
}

/** Erro de API com status HTTP e corpo (ex.: 422 de importação traz `erros`). */
export class ApiError extends Error {
  status: number
  data: any
  constructor(message: string, status: number, data: any) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

async function req<T>(path: string, opts: RequestInit = {}): Promise<T> {
  const res = await send(path, opts)
  if (res.status === 204) return undefined as T
  return res.json()
}

/** Faz a requisição autenticada e trata erros; devolve a resposta crua (JSON ou binário). */
async function send(path: string, opts: RequestInit = {}): Promise<Response> {
  const headers: Record<string, string> = { ...(opts.headers as Record<string, string>) }
  if (opts.body && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }
  let res: Response
  try {
    res = await fetch(`${BASE}${path}`, { ...opts, headers, credentials: 'same-origin' })
  } catch {
    throw new ApiError('Não foi possível conectar à API. Verifique se o servidor está rodando.', 0, null)
  }
  // sessão do sistema ausente ou expirada: o Gerencial SAE volta para a tela de login
  if (res.status === 401) {
    onUnauthorized?.()
    throw new ApiError('Sessão expirada. Entre novamente no sistema.', 401, null)
  }
  if (!res.ok) {
    let data: any = null
    try {
      data = await res.json()
    } catch {
      /* corpo vazio */
    }
    throw new ApiError(data?.error || `Erro ${res.status}`, res.status, data)
  }
  return res
}

const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
})

// ---------------------------------------------------------------------------
// Domínios
// ---------------------------------------------------------------------------

export const STATUS_ENTREGA = ['Dados entregues', 'Pendente', 'Não entregue', 'Não se aplica'] as const
export type StatusEntrega = (typeof STATUS_ENTREGA)[number]

export const STATUS_AUDITORIA = ['Em execução', 'Concluída', 'Cancelada'] as const
export type StatusAuditoria = (typeof STATUS_AUDITORIA)[number]

/** Usuário da sessão do Gerencial SAE visto pelo módulo (login = e-mail; perfil derivado do papel). */
export interface Usuario {
  login: string
  nome: string
  perfil: string
}

// ---------------------------------------------------------------------------
// Auditorias
// ---------------------------------------------------------------------------

export interface Auditoria {
  id: number
  ano: number
  status: StatusAuditoria
  iniciada_em: string // DD/MM/YYYY
  iniciada_em_iso: string // YYYY-MM-DD
  agencia_id: number
  agencia: string
  agencia_sigla: string
  municipio_id: number
  municipio: string
  uf: string
  prestadora_id: number
  prestadora_sigla: string
  prestadora: string
  total_avaliacoes: number
  total_solicitacoes: number
  solicitacoes_entregues: number
  total_evidencias: number
  evidencias_entregues: number
  /** % de itens "Dados entregues" sobre (solicitações + evidências) aplicáveis (sem "Não se aplica"); 0 se não houver. Inteiro 0-100. */
  progresso: number
  // ---- parâmetros da metodologia (Guia de Auditoria e Certificação, out/2023) ----
  metodologia: Metodologia
  /** Numeração do catálogo de CTs: Guia 2023 ou a anterior (plataforma Acertar). */
  versao_guia: VersaoGuia
  /** Desvio máximo (%) da exatidão alta (padrão 2). */
  exatidao_alto_max: number
  /** Desvio máximo (%) da exatidão média (padrão 5; até 10). */
  exatidao_medio_max: number
  /** Prestador com demonstrações financeiras auditadas por auditor independente. */
  df_auditadas: boolean
  parecer_com_ressalvas: boolean
  /** A agência usou os trabalhos da auditoria interna do prestador na classificação dos controles. */
  usa_auditoria_interna: boolean
  equipe: MembroEquipe[]
  observacoes: string | null
  relatorio_em: string | null // DD/MM/YYYY
  relatorio_em_iso: string | null // YYYY-MM-DD
}

export interface MembroEquipe {
  nome: string
  funcao: string
}

export interface AuditoriaInput {
  agencia_id: number
  municipio_id: number
  prestadora_id: number
  ano: number
  status: StatusAuditoria
  iniciada_em: string // YYYY-MM-DD
  /** Só no POST: copia CTs (solicitações), TSs (evidências) e o escopo de informações desta auditoria. */
  copiar_de?: number | null
  /** Vazio → padrão pelo ano (2023 a 2025: transição SNIS → SINISA). */
  metodologia?: Metodologia
  versao_guia?: VersaoGuia
  exatidao_alto_max?: number
  exatidao_medio_max?: number
  df_auditadas?: boolean
  parecer_com_ressalvas?: boolean
  usa_auditoria_interna?: boolean
  equipe?: MembroEquipe[]
  relatorio_em?: string | null
  observacoes?: string | null
}

export interface Resumo {
  auditoria_id: number
  avaliacoes: {
    total: number
    media_percentual: number | null // 1 casa decimal
    media_nota: number | null // 1 casa decimal
    /** Sem nota = NC (não certificada). */
    sem_nota: number
    /** Confiança pendente ou parcial (há controles em auditoria). */
    confianca_pendente: number
    exatidao_pendente: number
    /** Todos os controles N/A: informação não declarada pelo prestador. */
    nao_aplicaveis: number
    por_nota: { nota: number | null; total: number }[] // ordenado por nota asc, null por último
  }
  solicitacoes: ContagemStatus
  evidencias: ContagemStatus
  anexos: number // total de anexos das solicitações + evidências + da própria auditoria
  autodiagnostico: { total_processos: number; total_quantidade: number }
  progresso: number // igual a Auditoria.progresso
}

export interface ContagemStatus {
  total: number
  entregues: number
  pendentes: number
  nao_entregues: number
  nao_se_aplica: number
  inexistentes: number
}

/** Uma linha por processo cadastrado (inclusive os sem solicitações), ordenado por nome. */
export interface RadarItem {
  processo_id: number
  processo: string
  total: number
  entregue: number
  pendente: number
  nao_entregue: number
  nao_se_aplica: number // solicitações inexistentes ou com status "Não se aplica"
}

// ---------------------------------------------------------------------------
// Itens da auditoria
// ---------------------------------------------------------------------------

/**
 * Certificação de uma informação. percentual, ac, ae e nota são CALCULADOS pelo sistema (Guia, Etapas 3 a 5);
 * os campos "_informado" guardam o que foi digitado/importado (usado só sem controles/testes).
 */
export interface Avaliacao {
  id: number
  indicador_id: number
  sigla: string
  descricao: string
  grupo: string | null
  /** Informação do SINISA: códigos do SNIS equivalentes (De-Para), cujos controles valem para ela. */
  equivalentes: string[]
  percentual: number | null // 0-100 (calculado)
  ac: number | null // 1-3 (calculado)
  ae: number | null // 1-3 (calculado)
  nota: number | null // 1-7; null = NC
  /** Desvio (%) que definiu a exatidão, quando calculada pelos testes. */
  desvio: number | null
  percentual_informado: number | null
  ac_informado: number | null
  ae_informado: number | null
  situacao_confianca: SituacaoConfianca
  situacao_exatidao: SituacaoExatidao
  controles_total: number
  controles_avaliados: number
  controles_pendentes: number
  controles_na: number
  /** Testes de exatidão registrados. */
  testes: number
}
export interface AvaliacaoInput {
  indicador_id: number
  /** Percentual informado (vale só se nenhum controle vinculado estiver classificado). */
  percentual: number | null
  /** AC informado (legado: só sem percentual). */
  ac?: number | null
  /** AE informada (vale só sem testes de exatidão registrados). */
  ae: number | null
}

/** Memória de cálculo de uma informação. */
export interface AvaliacaoDetalhe {
  avaliacao: Avaliacao
  controles: {
    ct: string
    nivel: NivelImplementacao | null
    tipo: string | null
    objetivo: string | null
    processo: string | null
    nivel_classificado: NivelImplementacao | null
    fonte: FonteClassificacao | null
    atributos: number
    origem: 'classificacao' | 'atributos' | null
    /** Por quais siglas o CT se liga à informação (a própria ou as equivalentes do SNIS). */
    via: string[]
  }[]
  testes: TesteExatidao[]
}

/** Teste substantivo do Guia (Anexo IX), sugerido ao registrar a exatidão. */
export interface TesteSubstantivoCatalogo {
  ts: string
  informacoes: string[]
  grupo: string | null
  descricao: string | null
  confianca: string | null
  condicao: string | null
}

/** Teste substantivo de exatidão (Guia, Etapa 4). */
export interface TesteExatidao {
  id: number
  indicador_id: number
  sigla?: string
  informacao?: string
  ordem: number
  ts: string | null
  procedimento: string | null
  executado: boolean
  valor_declarado: number | null
  valor_apurado: number | null
  desvio_informado: number | null
  /** Desvio efetivo (%): pelos valores ou o informado; null se não executado/sem resultado. */
  desvio: number | null
  benchmark: string | null
  benchmark_valor: number | null
  populacao: number | null
  amostra: number | null
  segunda_amostra: boolean
  observacao: string | null
  atualizado_em?: string
  ac?: number | null
}
export interface TesteExatidaoInput {
  indicador_id: number
  ordem: number
  ts: string | null
  procedimento: string | null
  executado: boolean
  valor_declarado: number | null
  valor_apurado: number | null
  desvio_informado: number | null
  benchmark: string | null
  benchmark_valor: number | null
  populacao: number | null
  amostra: number | null
  segunda_amostra: boolean
  observacao: string | null
}

export interface Solicitacao {
  id: number
  ct: string
  ordem: number // posição da solicitação dentro do CT (1, 2, 3…)
  processo_id: number | null
  processo: string | null
  solicitacao: string
  inexistente: boolean
  observacao: string | null
  status: StatusEntrega
  anexos: number
  atualizado_em: string // DD/MM/YYYY HH24:MI
}
export interface SolicitacaoInput {
  ct: string
  processo_id: number | null
  solicitacao: string
  inexistente: boolean
  observacao: string | null
  status: StatusEntrega
}

export interface Evidencia {
  id: number
  ts: string
  indicador_id: number | null
  dado: string | null // sigla do indicador
  dado_descricao: string | null
  evidencia: string
  observacao: string | null
  inexistente: boolean
  status: StatusEntrega
  anexos: number
  atualizado_em: string // DD/MM/YYYY HH24:MI
}
export interface EvidenciaInput {
  ts: string
  indicador_id: number | null
  evidencia: string
  observacao: string | null
  inexistente: boolean
  status: StatusEntrega
}

export const STATUS_ATRIBUTO = ['Atendido', 'Parcialmente Atendido', 'Não Atendido', 'Não se aplica'] as const
export type StatusAtributo = (typeof STATUS_ATRIBUTO)[number]

/** Status do CT, derivado dos atributos ("Não se aplica" é neutro; sem atributos → "Em auditoria"). */
export const STATUS_CT = ['Implementado', 'Parcialmente implementado', 'Não implementado', 'Não aplicável', 'Em auditoria'] as const
export type StatusCT = (typeof STATUS_CT)[number]

export interface AtributoCT {
  id: number
  numero: number // "Atributo 1", "Atributo 2"…
  descricao: string
  status: StatusAtributo
  atualizado_em: string // DD/MM/YYYY HH24:MI
}

/** Papel de trabalho da classificação de um CT (Guia, Etapa 3 e Anexo III). */
export interface ClassificacaoCT {
  /** null = vale o resultado dos atributos. */
  nivel: NivelImplementacao | null
  fonte: FonteClassificacao
  origem_auditoria_id: number | null
  origem_ano: number | null
  periodicidade: string | null
  populacao: number | null
  amostra: number | null
  segunda_amostra: boolean
  desvios: number | null
  procedimentos: string | null
  conclusao: string | null
  atualizado_em: string
}
export type ClassificacaoCTInput = Partial<Omit<ClassificacaoCT, 'origem_ano' | 'atualizado_em'>>

/** Teste de controle da auditoria: catálogo + classificação + atributos + nº de solicitações. Ordenado por ct. */
export interface ControleTeste {
  ct: string
  tipo: 'TOTAL' | 'PARCIAL' | null
  objetivo: string | null // ex.: 'Ocorrência / Integridade'
  dados_vinculados: string[] // siglas das informações
  fatores_risco: string[]
  /** Passível de classificação pelo parecer do auditor independente. */
  auditor_independente: boolean
  atividade: string | null
  criterios: { NI?: string; PI?: string; IM?: string } | null
  atributos_catalogo: { numero: number; titulo: string }[] | null
  no_catalogo: boolean
  processo_id: number | null
  processo: string | null
  solicitacoes: number
  status: StatusCT
  /** Nível efetivo (classificação explícita ou atributos); null = em auditoria. */
  nivel: NivelImplementacao | null
  nivel_atributos: NivelImplementacao | null
  origem: 'classificacao' | 'atributos' | null
  classificacao: ClassificacaoCT | null
  atributos: AtributoCT[]
}

export interface Autodiagnostico {
  id: number
  processo_id: number
  processo: string
  quantidade: number
}
export interface AutodiagnosticoInput {
  processo_id: number
  quantidade: number
}

// ---------------------------------------------------------------------------
// Cadastros de referência
// ---------------------------------------------------------------------------

/** em_uso = quantos registros referenciam este item (exclusão bloqueada se > 0). */
export interface Indicador {
  id: number
  sigla: string
  descricao: string
  grupo: string | null
  em_uso: number
}
export interface Processo {
  id: number
  nome: string
  em_uso: number
}
export interface Prestadora {
  id: number
  sigla: string
  nome: string
  em_uso: number
}
export interface Municipio {
  id: number
  nome: string
  uf: string
  em_uso: number
}
export interface Agencia {
  id: number
  sigla: string
  nome: string
  uf: string
  em_uso: number
}

export interface RefMap {
  indicadores: Indicador
  processos: Processo
  prestadoras: Prestadora
  municipios: Municipio
  agencias: Agencia
}
export interface RefInputMap {
  indicadores: { sigla: string; descricao: string; grupo: string | null }
  processos: { nome: string }
  prestadoras: { sigla: string; nome: string }
  municipios: { nome: string; uf: string }
  agencias: { sigla: string; nome: string; uf: string }
}
export type RefTipo = keyof RefMap
export const REF_TIPOS: RefTipo[] = ['indicadores', 'processos', 'prestadoras', 'municipios', 'agencias']

// ---------------------------------------------------------------------------
// Importação em lote
// ---------------------------------------------------------------------------

/**
 * upsert  → insere chaves novas e ATUALIZA as existentes (só os campos presentes na linha).
 * inserir → insere chaves novas; chaves já existentes são ignoradas (contam em `ignorados`).
 * A importação é tudo-ou-nada: se qualquer linha for inválida, nada é gravado e a API
 * responde 422 com { error, erros: ImportErro[] } (lançado como ApiError, ver `data.erros`).
 */
export type ImportModo = 'upsert' | 'inserir'

export interface ImportErro {
  linha: number // = row._linha quando enviado; senão índice + 1
  mensagem: string
}
export interface ImportResult {
  inseridos: number
  atualizados: number
  ignorados: number
  erros: ImportErro[]
}

/** Toda linha de importação pode trazer `_linha` (nº da linha na planilha) para mensagens de erro. */
interface ImportRowBase {
  _linha?: number
}
/** Chave: sigla. Indicador inexistente é criado se `descricao` vier preenchida; senão é erro. */
export interface AvaliacaoImportRow extends ImportRowBase {
  sigla: string
  descricao?: string | null
  percentual?: number | null
  ac?: number | null
  ae?: number | null
}
/** Chave: ct. Processo inexistente é criado automaticamente pelo nome. `solicitacao` obrigatória para CT novo. */
export interface SolicitacaoImportRow extends ImportRowBase {
  ct: string
  processo?: string | null
  solicitacao?: string
  inexistente?: boolean
  observacao?: string | null
  status?: StatusEntrega
}
/** Chave: ts. `dado` = sigla de indicador JÁ cadastrado (senão é erro). `evidencia` obrigatória para TS novo. */
export interface EvidenciaImportRow extends ImportRowBase {
  ts: string
  dado?: string | null
  evidencia?: string
  observacao?: string | null
  inexistente?: boolean
  status?: StatusEntrega
}
/** Chave: processo (nome). Processo inexistente é criado automaticamente. */
export interface AutodiagnosticoImportRow extends ImportRowBase {
  processo: string
  quantidade: number
}
/** Chaves: indicadores→sigla, processos→nome, prestadoras→sigla, municipios→nome+uf, agencias→sigla+uf. */
export type RefImportRow<K extends RefTipo> = RefInputMap[K] & ImportRowBase

export type EntidadeLote = 'avaliacoes' | 'solicitacoes' | 'evidencias' | 'autodiagnostico'

// ---------------------------------------------------------------------------
// Anexos
// ---------------------------------------------------------------------------

export type AnexoTipo = 'solicitacao' | 'evidencia' | 'auditoria'

export interface Anexo {
  id: number
  nome_original: string
  nome_arquivo: string
  mime_type: string | null
  tamanho_bytes: number | null
  enviado_em: string // DD/MM/YYYY HH24:MI
  url: string // caminho na mesma origem, ex.: /api/acertar/uploads/abc.pdf (exige a sessão do sistema)
}

// ---------------------------------------------------------------------------
// Acervo de documentos e séries (importados das pastas Pagina01…Pagina06 por `npm run acertar:importar`)
// ---------------------------------------------------------------------------

/** Um documento por CONTEÚDO único; `copias` = arquivos encontrados nas pastas com esse conteúdo. */
export interface Documento {
  id: number
  nome: string
  extensao: string // pdf, xls, xlsx, jpg…
  mime_type: string
  categoria: string
  processo_id: number | null
  processo: string | null
  anos: number[]
  mes: number | null // 1-12
  indicadores: string[] // siglas (AG002, FN017…)
  paginas: number | null // PDFs
  tamanho_bytes: number
  tem_texto: boolean
  copias: number // inclui cópias dentro de .zip
  pastas: string[] // Pagina01…
  abas: number // planilhas
  valores: number // valores de séries extraídos deste documento
}

export interface DocumentoOrigem {
  pasta: string
  caminho: string // relativo à pasta importada; dentro de zip: "Pagina01/x.zip/arquivo"
  zip: string | null
  tamanho_bytes: number
}

export interface PlanilhaAba {
  id: number
  ordem: number
  nome: string
  linhas: number // linhas não vazias
  colunas: number
}

export interface DocumentoDetalhe extends Documento {
  armazenado_bytes: number
  compressao: 'gzip' | null
  importado_em: string // DD/MM/YYYY HH24:MI
  texto_inicio: string | null // até 8.000 caracteres (páginas separadas por \f)
  texto_tamanho: number
  partes: number
  origens: DocumentoOrigem[]
  abas_lista: PlanilhaAba[]
  series: { codigo: string; nome: string; unidade: string; valores: number; ano_inicio: number; ano_fim: number }[]
}

export interface AcervoResumo {
  documentos: number
  copias: number // arquivos lidos (soltos + dentro de .zip)
  arquivos_soltos: number
  zips: number
  bytes_unicos: number
  bytes_recebidos: number // soma dos arquivos soltos (com as cópias)
  abas: number
  linhas: number
  valores: number
  paginas: number
  por_pasta: { pasta: string; copias: number; documentos: number }[]
  por_categoria: { categoria: string; documentos: number }[]
  por_processo: { processo_id: number | null; processo: string | null; documentos: number }[]
  por_ano: { ano: number; documentos: number }[]
  por_tipo: { extensao: string; documentos: number; bytes: number }[]
}

/** Um resultado por documento (o mais relevante: nome > texto do PDF > célula de planilha). */
export interface BuscaDocumento {
  documento_id: number
  onde: 'nome' | 'texto' | 'planilha'
  trecho: string
}

export type Celula = string | number | boolean | null

export interface PlanilhaLinhas {
  aba: { id: number; documento_id: number; nome: string; linhas: number; colunas: number }
  total: number // linhas da aba (ou que casam com a busca)
  inicio: number
  linhas: [n: number, celulas: Celula[]][] // n = nº da linha na planilha
}

export interface Serie {
  codigo: string
  nome: string
  grupo: string // Água, Esgoto, Faturamento, Financeiro, População
  unidade: string
  /** Como os meses viram o valor do ano (quando não há valor anual, mes = 0). */
  agregacao: 'soma' | 'ultimo'
  /** Documentos de onde os valores foram extraídos. */
  documentos: { id: number; nome: string }[]
}

/** [codigo, dimensao ('' = total), ano, mes (0 = anual), valor] */
export type SerieValor = [codigo: string, dimensao: string, ano: number, mes: number, valor: number]

export interface SeriesData {
  series: Serie[]
  valores: SerieValor[]
}

// ---------------------------------------------------------------------------
// Rotas
// ---------------------------------------------------------------------------

export const api = {
  health: () => req<{ ok: boolean; db: string }>('/health'),

  // usuário da sessão do Gerencial SAE no formato do Acertar (login = e-mail)
  me: () => req<{ user: Usuario }>('/me'),

  // auditorias
  auditorias: () => req<Auditoria[]>('/auditorias'), // ordenado por ano DESC, id DESC
  auditoria: (id: number) => req<Auditoria>(`/auditorias/${id}`),
  criarAuditoria: (body: AuditoriaInput) => req<Auditoria>('/auditorias', json('POST', body)),
  atualizarAuditoria: (id: number, body: Partial<AuditoriaInput>) =>
    req<Auditoria>(`/auditorias/${id}`, json('PUT', body)),
  /** Remove a auditoria e TUDO dela (avaliações, CTs, TSs, autodiagnóstico, anexos e arquivos). */
  excluirAuditoria: (id: number) => req<void>(`/auditorias/${id}`, { method: 'DELETE' }),
  resumo: (id: number) => req<Resumo>(`/auditorias/${id}/resumo`),
  radar: (id: number) => req<RadarItem[]>(`/auditorias/${id}/radar`),

  // avaliações (AC + AE) — ordenado por sigla
  avaliacoes: (auditoriaId: number) => req<Avaliacao[]>(`/auditorias/${auditoriaId}/avaliacoes`),
  criarAvaliacao: (auditoriaId: number, body: AvaliacaoInput) =>
    req<Avaliacao>(`/auditorias/${auditoriaId}/avaliacoes`, json('POST', body)),
  atualizarAvaliacao: (id: number, body: Partial<AvaliacaoInput>) =>
    req<Avaliacao>(`/avaliacoes/${id}`, json('PUT', body)),
  excluirAvaliacao: (id: number) => req<void>(`/avaliacoes/${id}`, { method: 'DELETE' }),
  importarAvaliacoes: (auditoriaId: number, rows: AvaliacaoImportRow[], modo: ImportModo) =>
    req<ImportResult>(`/auditorias/${auditoriaId}/avaliacoes/import`, json('POST', { rows, modo })),
  /** Memória de cálculo: controles vinculados e testes de exatidão da informação. */
  detalheAvaliacao: (id: number) => req<AvaliacaoDetalhe>(`/avaliacoes/${id}/detalhe`),
  recalcular: (auditoriaId: number) => req<{ ok: boolean }>(`/auditorias/${auditoriaId}/recalcular`, json('POST', {})),

  // testes substantivos de exatidão (Etapa 4) — ordenado por sigla, ordem
  testesExatidao: (auditoriaId: number) => req<TesteExatidao[]>(`/auditorias/${auditoriaId}/testes-exatidao`),
  criarTesteExatidao: (auditoriaId: number, body: TesteExatidaoInput) =>
    req<TesteExatidao>(`/auditorias/${auditoriaId}/testes-exatidao`, json('POST', body)),
  atualizarTesteExatidao: (id: number, body: Partial<TesteExatidaoInput>) =>
    req<TesteExatidao>(`/testes-exatidao/${id}`, json('PUT', body)),
  excluirTesteExatidao: (id: number) => req<void>(`/testes-exatidao/${id}`, { method: 'DELETE' }),
  /** Testes substantivos do Guia (Anexo IX) aplicáveis à informação (ou às equivalentes do SNIS). */
  catalogoTestes: (auditoriaId: number, indicadorId: number) =>
    req<TesteSubstantivoCatalogo[]>(`/auditorias/${auditoriaId}/catalogo-ts/${indicadorId}`),

  // solicitações de informação (CT) — ordenado por ct
  solicitacoes: (auditoriaId: number) =>
    req<Solicitacao[]>(`/auditorias/${auditoriaId}/solicitacoes`),
  criarSolicitacao: (auditoriaId: number, body: SolicitacaoInput) =>
    req<Solicitacao>(`/auditorias/${auditoriaId}/solicitacoes`, json('POST', body)),
  atualizarSolicitacao: (id: number, body: Partial<SolicitacaoInput>) =>
    req<Solicitacao>(`/solicitacoes/${id}`, json('PUT', body)),
  excluirSolicitacao: (id: number) => req<void>(`/solicitacoes/${id}`, { method: 'DELETE' }),
  importarSolicitacoes: (auditoriaId: number, rows: SolicitacaoImportRow[], modo: ImportModo) =>
    req<ImportResult>(`/auditorias/${auditoriaId}/solicitacoes/import`, json('POST', { rows, modo })),

  // evidências substantivas (TS) — ordenado por ts
  evidencias: (auditoriaId: number) => req<Evidencia[]>(`/auditorias/${auditoriaId}/evidencias`),
  criarEvidencia: (auditoriaId: number, body: EvidenciaInput) =>
    req<Evidencia>(`/auditorias/${auditoriaId}/evidencias`, json('POST', body)),
  atualizarEvidencia: (id: number, body: Partial<EvidenciaInput>) =>
    req<Evidencia>(`/evidencias/${id}`, json('PUT', body)),
  excluirEvidencia: (id: number) => req<void>(`/evidencias/${id}`, { method: 'DELETE' }),
  importarEvidencias: (auditoriaId: number, rows: EvidenciaImportRow[], modo: ImportModo) =>
    req<ImportResult>(`/auditorias/${auditoriaId}/evidencias/import`, json('POST', { rows, modo })),

  // autodiagnóstico — ordenado por nome do processo
  autodiagnostico: (auditoriaId: number) =>
    req<Autodiagnostico[]>(`/auditorias/${auditoriaId}/autodiagnostico`),
  /** Upsert por (auditoria, processo): se o processo já tiver linha, atualiza a quantidade. */
  salvarAutodiagnostico: (auditoriaId: number, body: AutodiagnosticoInput) =>
    req<Autodiagnostico>(`/auditorias/${auditoriaId}/autodiagnostico`, json('POST', body)),
  atualizarAutodiagnostico: (id: number, body: Partial<AutodiagnosticoInput>) =>
    req<Autodiagnostico>(`/autodiagnostico/${id}`, json('PUT', body)),
  excluirAutodiagnostico: (id: number) =>
    req<void>(`/autodiagnostico/${id}`, { method: 'DELETE' }),
  importarAutodiagnostico: (auditoriaId: number, rows: AutodiagnosticoImportRow[], modo: ImportModo) =>
    req<ImportResult>(`/auditorias/${auditoriaId}/autodiagnostico/import`, json('POST', { rows, modo })),

  // testes de controle (CT) — catálogo + atributos, ordenado por ct
  controles: (auditoriaId: number) => req<ControleTeste[]>(`/auditorias/${auditoriaId}/controles`),
  atualizarAtributo: (id: number, status: StatusAtributo) =>
    req<AtributoCT>(`/atributos/${id}`, json('PUT', { status })),
  /** Classificação do CT na auditoria (papel de trabalho); recalcula as informações vinculadas. */
  classificarControle: (auditoriaId: number, ct: string, body: ClassificacaoCTInput) =>
    req<ControleTeste>(`/auditorias/${auditoriaId}/controles/${encodeURIComponent(ct)}`, json('PUT', body)),
  /** Remove a classificação explícita: o CT volta a valer pelos atributos. */
  removerClassificacao: (auditoriaId: number, ct: string) =>
    req<ControleTeste>(`/auditorias/${auditoriaId}/controles/${encodeURIComponent(ct)}`, { method: 'DELETE' }),
  /** Parecer do auditor independente: CTs elegíveis → IM; com ressalvas, os impactados → NI. */
  aplicarAuditorIndependente: (auditoriaId: number, comRessalvas: boolean, impactados: string[]) =>
    req<{ classificados: number; nao_implementados: number }>(
      `/auditorias/${auditoriaId}/controles/auditor-independente`,
      json('POST', { com_ressalvas: comRessalvas, impactados }),
    ),
  /** Congelamento: replica a classificação dos CTs de outra auditoria do mesmo prestador (validade de 3 anos). */
  congelarControles: (auditoriaId: number, origemAuditoriaId: number, cts?: string[]) =>
    req<{ congelados: number; origem_ano: number }>(
      `/auditorias/${auditoriaId}/controles/congelar`,
      json('POST', { origem_auditoria_id: origemAuditoriaId, cts }),
    ),

  // operações em lote (seleção múltipla nas tabelas)
  excluirLote: (entidade: EntidadeLote, ids: number[]) =>
    req<{ excluidos: number }>(`/lote/${entidade}/excluir`, json('POST', { ids })),
  statusLote: (entidade: 'solicitacoes' | 'evidencias', ids: number[], status: StatusEntrega) =>
    req<{ atualizados: number }>(`/lote/${entidade}/status`, json('POST', { ids, status })),

  // cadastros de referência — listas ordenadas (indicadores/prestadoras/agências por sigla, demais por nome)
  ref: {
    listar: <K extends RefTipo>(tipo: K) => req<RefMap[K][]>(`/ref/${tipo}`),
    criar: <K extends RefTipo>(tipo: K, body: RefInputMap[K]) =>
      req<RefMap[K]>(`/ref/${tipo}`, json('POST', body)),
    atualizar: <K extends RefTipo>(tipo: K, id: number, body: Partial<RefInputMap[K]>) =>
      req<RefMap[K]>(`/ref/${tipo}/${id}`, json('PUT', body)),
    /** 409 se em uso. */
    excluir: (tipo: RefTipo, id: number) => req<void>(`/ref/${tipo}/${id}`, { method: 'DELETE' }),
    importar: <K extends RefTipo>(tipo: K, rows: RefImportRow<K>[], modo: ImportModo) =>
      req<ImportResult>(`/ref/${tipo}/import`, json('POST', { rows, modo })),
  },

  // anexos (upload manual de arquivos)
  anexos: (tipo: AnexoTipo, id: number) => req<Anexo[]>(`/anexos?tipo=${tipo}&id=${id}`),
  /** Um arquivo por requisição: a Vercel limita o corpo de cada requisição a 4,5 MB. */
  uploadAnexos: async (tipo: AnexoTipo, id: number, files: FileList | File[]) => {
    const enviados: Anexo[] = []
    for (const f of Array.from(files)) {
      const fd = new FormData()
      fd.append('tipo', tipo)
      fd.append('id', String(id))
      fd.append('arquivos', f)
      enviados.push(...(await req<Anexo[]>('/anexos', { method: 'POST', body: fd })))
    }
    return enviados
  },
  /** Remove o anexo (registro e conteúdo). */
  excluirAnexo: (id: number) => req<void>(`/anexos/${id}`, { method: 'DELETE' }),

  // acervo de documentos (somente leitura) — lista ordenada por nome
  acervoResumo: () => req<AcervoResumo>('/acervo/resumo'),
  documentos: () => req<Documento[]>('/documentos'),
  documento: (id: number) => req<DocumentoDetalhe>(`/documentos/${id}`),
  /** Busca no nome, no texto dos PDFs e nas células das planilhas (mínimo 3 caracteres). */
  buscarDocumentos: (q: string) => req<BuscaDocumento[]>(`/documentos/busca?q=${encodeURIComponent(q)}`),
  /** Linhas de uma aba, paginadas (`limite` até 500); com `q`, só as linhas que contêm o texto. */
  planilhaLinhas: (abaId: number, inicio: number, limite: number, q?: string) =>
    req<PlanilhaLinhas>(
      `/planilhas/${abaId}/linhas?inicio=${inicio}&limite=${limite}${q ? `&q=${encodeURIComponent(q)}` : ''}`,
    ),
  /**
   * Conteúdo original do documento. Vem em partes (a Vercel limita cada resposta a 4,5 MB),
   * possivelmente em gzip; aqui as partes são juntadas e descompactadas.
   */
  baixarDocumento: async (id: number, onProgress?: (feitas: number, total: number) => void): Promise<Blob> => {
    const primeira = await send(`/documentos/${id}/arquivo?parte=0`)
    const partes = Number(primeira.headers.get('X-Partes')) || 1
    const gzip = primeira.headers.get('X-Compressao') === 'gzip'
    const tipo = primeira.headers.get('X-Mime-Type') || 'application/octet-stream'
    const buffers = [await primeira.arrayBuffer()]
    onProgress?.(1, partes)
    for (let p = 1; p < partes; p++) {
      buffers.push(await (await send(`/documentos/${id}/arquivo?parte=${p}`)).arrayBuffer())
      onProgress?.(p + 1, partes)
    }
    if (!gzip) return new Blob(buffers, { type: tipo })
    const stream = new Blob(buffers).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Blob([await new Response(stream).arrayBuffer()], { type: tipo })
  },

  // séries extraídas das planilhas (todas de uma vez; ~4 mil valores)
  series: () => req<SeriesData>('/series'),
}

/** URL para abrir/baixar um anexo (a API já devolve o caminho completo na mesma origem). */
export const anexoUrl = (a: Pick<Anexo, 'url'>) => a.url
