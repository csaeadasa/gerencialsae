// Metodologia Acertar — regras de cálculo do "Guia de Auditoria e Certificação das Informações do SNIS"
// (ABAR / Ministério das Cidades, versão de outubro de 2023) e da metodologia de transição SNIS → SINISA
// (Nota Informativa SNSA nº 1, de 11/07/2025).
//
// Módulo PURO (sem dependências): é usado pela API (server/acertar) e pelas telas do módulo, para que o
// cálculo da confiança, da exatidão, da nota de certificação e das amostras seja sempre o mesmo nos dois
// lados. Cada regra cita a figura/tabela do Guia de onde vem.

// ---------------------------------------------------------------------------
// Escalas
// ---------------------------------------------------------------------------

/** Nível de confiança (AC) ou de exatidão (AE): 1 = baixo, 2 = médio, 3 = alto. */
export type Nivel = 1 | 2 | 3

/** Nota de certificação (Guia, Figuras 16 e 17). NC = não certificada (não passou pela auditoria). */
export type Nota = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** Metodologia aplicada na auditoria. */
export type Metodologia = 'SNIS' | 'TRANSICAO_SINISA'

export const METODOLOGIAS: { value: Metodologia; label: string; descricao: string }[] = [
  {
    value: 'SNIS',
    label: 'Guia completo (confiança + exatidão)',
    descricao: 'Certificação de 1 a 7 pela matriz de confiança × exatidão (Guia, Etapa 5).',
  },
  {
    value: 'TRANSICAO_SINISA',
    label: 'Transição SNIS → SINISA (só confiança)',
    descricao:
      'Anos de referência 2023 a 2025: a exatidão não é avaliada neste ciclo e a certificação final é 1, 2 ou 3 (Nota Informativa SNSA nº 1/2025).',
  },
]

/** Anos de referência auditados pela metodologia de transição SNIS → SINISA (exatidão só a partir de 2026). */
export const ANOS_TRANSICAO_SINISA = [2023, 2024, 2025] as const

/** Metodologia padrão para uma auditoria do ano de referência informado. */
export function metodologiaPadrao(ano: number): Metodologia {
  return (ANOS_TRANSICAO_SINISA as readonly number[]).includes(ano) ? 'TRANSICAO_SINISA' : 'SNIS'
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

// ---------------------------------------------------------------------------
// Etapa 3 — Avaliação de confiança
// ---------------------------------------------------------------------------

/** Escala de implementação de cada controle (Guia, Etapa 3). */
export type NivelImplementacao = 'IM' | 'PI' | 'NI' | 'NA'

export const NIVEIS_IMPLEMENTACAO: { value: NivelImplementacao; label: string; peso: number | null }[] = [
  { value: 'IM', label: 'Implementado', peso: 100 },
  { value: 'PI', label: 'Parcialmente implementado', peso: 50 },
  { value: 'NI', label: 'Não implementado', peso: 0 },
  { value: 'NA', label: 'Não aplicável', peso: null },
]

/** Peso de cada nível no percentual de confiança: NI 0%, PI 50%, IM 100% (N/A fica fora do cálculo). */
export const PESO_IMPLEMENTACAO: Record<Exclude<NivelImplementacao, 'NA'>, number> = { IM: 100, PI: 50, NI: 0 }

export const rotuloImplementacao = (n: NivelImplementacao | null | undefined): string =>
  NIVEIS_IMPLEMENTACAO.find((x) => x.value === n)?.label ?? 'Em auditoria'

export interface ResultadoConfianca {
  /** 0–100 (sem arredondamento), ou null se nenhum controle aplicável foi classificado. */
  percentual: number | null
  /** Controles vinculados à informação. */
  total: number
  /** Classificados como IM, PI ou NI (entram na média). */
  avaliados: number
  /** Classificados como N/A. */
  naoAplicaveis: number
  /** Ainda sem classificação (em auditoria). */
  pendentes: number
}

/**
 * Percentual de confiança de uma informação (Guia, Etapa 3 e Figura 10): média ponderada dos níveis de
 * implementação de TODOS os controles vinculados — NI 0%, PI 50%, IM 100%; N/A não entra.
 * `null` na lista = controle ainda não classificado (pendente).
 */
export function percentualConfianca(niveis: (NivelImplementacao | null | undefined)[]): ResultadoConfianca {
  let soma = 0
  let avaliados = 0
  let naoAplicaveis = 0
  let pendentes = 0
  for (const n of niveis) {
    if (n === 'NA') naoAplicaveis++
    else if (n === 'IM' || n === 'PI' || n === 'NI') {
      soma += PESO_IMPLEMENTACAO[n]
      avaliados++
    } else pendentes++
  }
  return { percentual: avaliados ? soma / avaliados : null, total: niveis.length, avaliados, naoAplicaveis, pendentes }
}

/**
 * Avaliação de confiança (Guia, Figura 11):
 *   maior que 75% → 3 · maior ou igual a 50% e menor ou igual a 75% → 2 · abaixo de 50% → 1.
 */
export function nivelConfianca(percentual: number | null | undefined): Nivel | null {
  if (!isNum(percentual)) return null
  if (percentual > 75) return 3
  if (percentual >= 50) return 2
  return 1
}

export const FAIXAS_CONFIANCA: { nivel: Nivel; label: string; range: string }[] = [
  { nivel: 3, label: 'Alta', range: 'maior que 75%' },
  { nivel: 2, label: 'Média', range: 'de 50% a 75%' },
  { nivel: 1, label: 'Baixa', range: 'abaixo de 50%' },
]

/** Tamanho da amostra dos testes de controle pela periodicidade do controle (Guia, Tabela 10). */
export const AMOSTRA_CONTROLE: { periodicidade: string; casos: string; amostra: number | null; nota?: string }[] = [
  { periodicidade: 'Várias vezes ao dia', casos: 'Acima de 250', amostra: 45 },
  { periodicidade: 'Diário', casos: '250', amostra: 25 },
  { periodicidade: 'Semanal', casos: '52', amostra: 10 },
  { periodicidade: 'Mensal', casos: '12', amostra: 3 },
  { periodicidade: 'Trimestral', casos: '4', amostra: 2 },
  { periodicidade: 'Semestral', casos: '2', amostra: 1 },
  { periodicidade: 'Anual', casos: '1', amostra: 1 },
  { periodicidade: 'Automático', casos: '1', amostra: 1, nota: 'Controles automáticos são testados 1 vez ao ano' },
]

/** Amostra do teste de controle; `segunda` = segunda amostra (o dobro da inicial, Guia, Etapa 3). */
export function amostraControle(periodicidade: string | null | undefined, segunda = false): number | null {
  const linha = AMOSTRA_CONTROLE.find((x) => x.periodicidade === periodicidade)
  if (!linha || linha.amostra === null) return null
  return segunda ? linha.amostra * 2 : linha.amostra
}

/**
 * Controles que podem ser classificados pelo parecer do auditor independente sobre as demonstrações
 * financeiras (Guia, Etapa 3, "Utilização do trabalho do auditor independente"): parecer sem ressalvas → IM;
 * com ressalvas → NI nos processos/informações impactados.
 */
export const CTS_AUDITOR_INDEPENDENTE: readonly string[] = [
  ...faixaCt(1, 8),
  ...faixaCt(11, 34),
  ...faixaCt(36, 71),
  'CT075',
  'CT076',
]

function faixaCt(de: number, ate: number): string[] {
  return Array.from({ length: ate - de + 1 }, (_, i) => `CT${String(de + i).padStart(3, '0')}`)
}

/**
 * Versão do catálogo de controles usada na auditoria.
 *  - '2023': Guia revisado (out/2023), 119 CTs (CT001–CT119);
 *  - 'ANTERIOR': numeração anterior, usada pela plataforma Acertar (120 CTs). O CT032 da plataforma
 *    ("acompanhamento da legislação trabalhista e previdenciária") não existe no Guia 2023 e, a partir dele,
 *    o CTn da plataforma corresponde ao CT(n−1) do Guia.
 */
export type VersaoGuia = '2023' | 'ANTERIOR'

export const VERSOES_GUIA: { value: VersaoGuia; label: string; descricao: string }[] = [
  { value: '2023', label: 'Guia revisado (out/2023) — 119 CTs', descricao: 'Numeração do Anexo VIII do Guia de outubro de 2023.' },
  {
    value: 'ANTERIOR',
    label: 'Numeração anterior (plataforma Acertar) — 120 CTs',
    descricao: 'Auditorias importadas da plataforma Acertar: o CT032 antigo saiu do Guia e os seguintes foram renumerados (CTn → CTn−1).',
  },
]

/** CT da numeração anterior (plataforma) → CT do Guia 2023 (null para o CT032 antigo, que saiu do Guia). */
export function ctAnteriorParaGuia2023(ct: string): string | null {
  const n = Number(ct.replace(/^CT/i, ''))
  if (!Number.isInteger(n) || n < 1) return null
  if (n === 32) return null
  return `CT${String(n > 32 ? n - 1 : n).padStart(3, '0')}`
}

/** CT do Guia 2023 → CT da numeração anterior (plataforma). */
export function ctGuia2023ParaAnterior(ct: string): string | null {
  const n = Number(ct.replace(/^CT/i, ''))
  if (!Number.isInteger(n) || n < 1) return null
  return `CT${String(n >= 32 ? n + 1 : n).padStart(3, '0')}`
}

/** CTs passíveis de classificação pelo parecer do auditor independente, na numeração da versão informada. */
export function ctsAuditorIndependente(versao: VersaoGuia): string[] {
  if (versao === '2023') return [...CTS_AUDITOR_INDEPENDENTE]
  return CTS_AUDITOR_INDEPENDENTE.map((ct) => ctGuia2023ParaAnterior(ct)).filter((x): x is string => !!x)
}

/** Fonte da classificação de um controle. */
export type FonteClassificacao = 'TESTE' | 'AUDITOR_INDEPENDENTE' | 'AUDITORIA_INTERNA' | 'CONGELADO'

export const FONTES_CLASSIFICACAO: { value: FonteClassificacao; label: string; descricao: string }[] = [
  { value: 'TESTE', label: 'Teste da agência', descricao: 'Teste de controle aplicado pela equipe de certificação.' },
  {
    value: 'AUDITOR_INDEPENDENTE',
    label: 'Parecer do auditor independente',
    descricao: 'Controle classificado pelo parecer sobre as demonstrações financeiras (sem ressalvas → IM).',
  },
  {
    value: 'AUDITORIA_INTERNA',
    label: 'Trabalho da auditoria interna',
    descricao: 'Classificação apoiada nos trabalhos da auditoria interna do prestador (NBC TA 610).',
  },
  {
    value: 'CONGELADO',
    label: 'Resultado congelado',
    descricao: 'Resultado de confiança replicado de uma auditoria anterior (válido por até 3 anos).',
  },
]

export const rotuloFonte = (f: FonteClassificacao | null | undefined): string =>
  FONTES_CLASSIFICACAO.find((x) => x.value === f)?.label ?? '—'

/**
 * Congelamento (Guia, "Aplicação periódica dos testes de controle"): o resultado obtido num ano vale para
 * ele e os 2 anos seguintes, desde que não haja alterações significativas nos processos e sistemas.
 */
export const ANOS_VALIDADE_CONGELAMENTO = 3

export function congelamentoValido(anoBase: number, anoDestino: number): boolean {
  return anoDestino >= anoBase && anoDestino - anoBase < ANOS_VALIDADE_CONGELAMENTO
}

// ---------------------------------------------------------------------------
// Etapa 4 — Avaliação de exatidão
// ---------------------------------------------------------------------------

/** Faixas de desvio da exatidão (Guia, Figura 12). A agência pode alterá-las, com até 10% no nível mais baixo. */
export interface FaixasExatidao {
  /** Desvio máximo (%) da exatidão ALTA. Padrão 2. */
  altoMax: number
  /** Desvio máximo (%) da exatidão MÉDIA; acima disso é BAIXA. Padrão 5; no máximo 10. */
  medioMax: number
}

export const FAIXAS_EXATIDAO_PADRAO: FaixasExatidao = { altoMax: 2, medioMax: 5 }

/** Limite do Guia para o início da exatidão baixa. */
export const LIMITE_FAIXA_EXATIDAO = 10

export function validarFaixasExatidao(f: FaixasExatidao): string | null {
  if (!(f.altoMax > 0)) return 'O desvio máximo da exatidão alta deve ser maior que 0%'
  if (!(f.medioMax > f.altoMax)) return 'O desvio máximo da exatidão média deve ser maior que o da alta'
  if (f.medioMax > LIMITE_FAIXA_EXATIDAO) return `O Guia limita a exatidão baixa a desvios acima de até ${LIMITE_FAIXA_EXATIDAO}%`
  return null
}

/**
 * Desvio percentual entre o valor declarado ao SNIS/SINISA e o valor apurado pelo teste substantivo
 * (Guia, Tabela 11), em relação ao valor declarado. Declarado 0: 0% se o apurado também for 0, senão 100%.
 */
export function desvioPercentual(declarado: number | null | undefined, apurado: number | null | undefined): number | null {
  if (!isNum(declarado) || !isNum(apurado)) return null
  if (declarado === 0) return apurado === 0 ? 0 : 100
  return (Math.abs(apurado - declarado) / Math.abs(declarado)) * 100
}

/**
 * Avaliação de exatidão (Guia, Figura 12): desvio entre 0% e 2% → 3 (alta); maior que 2% e até 5% → 2 (média);
 * acima de 5% → 1 (baixa). Com faixas da agência, usa os limites informados.
 */
export function nivelExatidao(desvio: number | null | undefined, faixas: FaixasExatidao = FAIXAS_EXATIDAO_PADRAO): Nivel | null {
  if (!isNum(desvio)) return null
  const d = Math.abs(desvio)
  if (d <= faixas.altoMax) return 3
  if (d <= faixas.medioMax) return 2
  return 1
}

export function faixasExatidaoTexto(f: FaixasExatidao = FAIXAS_EXATIDAO_PADRAO): { nivel: Nivel; label: string; range: string }[] {
  const p = (n: number) => `${String(n).replace('.', ',')}%`
  return [
    { nivel: 3, label: 'Alta', range: `desvio entre 0% e ${p(f.altoMax)}` },
    { nivel: 2, label: 'Média', range: `desvio maior que ${p(f.altoMax)} e até ${p(f.medioMax)}` },
    { nivel: 1, label: 'Baixa', range: `desvio acima de ${p(f.medioMax)}` },
  ]
}

/** Resultado de um teste substantivo, na ordem do fluxo de execução (Guia, Figura 15). */
export interface ResultadoTeste {
  /** false = não foi possível executar o teste (ex.: falta de dados). */
  executado: boolean
  /** Desvio (%) do teste; null = ainda sem resultado. */
  desvio: number | null
}

export interface ResultadoExatidao {
  nivel: Nivel | null
  /** Desvio (%) que definiu o nível, quando houver. */
  desvio: number | null
  motivo: string
}

/**
 * Exatidão de uma informação a partir da sequência de testes substantivos (Guia, Etapa 4):
 *  - nenhum teste pôde ser executado → exatidão baixa ("caso não seja possível executar nenhum dos testes");
 *  - um teste com desvio acima do limite da exatidão média → baixa, sem precisar dos demais;
 *  - senão vale o resultado do ÚLTIMO teste executado da sequência (ex.: o teste de detalhe ou de rateio).
 */
export function exatidaoDosTestes(testes: ResultadoTeste[], faixas: FaixasExatidao = FAIXAS_EXATIDAO_PADRAO): ResultadoExatidao {
  if (!testes.length) return { nivel: null, desvio: null, motivo: 'Nenhum teste substantivo registrado' }
  const executados = testes.filter((t) => t.executado)
  if (!executados.length) {
    return { nivel: 1, desvio: null, motivo: 'Nenhum teste substantivo pôde ser executado (exatidão baixa)' }
  }
  const comResultado = executados.filter((t) => isNum(t.desvio))
  if (!comResultado.length) return { nivel: null, desvio: null, motivo: 'Testes sem resultado de desvio' }
  const acima = comResultado.find((t) => Math.abs(t.desvio as number) > faixas.medioMax)
  if (acima) {
    return { nivel: 1, desvio: acima.desvio, motivo: `Desvio acima de ${String(faixas.medioMax).replace('.', ',')}% em um dos testes` }
  }
  const ultimo = comResultado[comResultado.length - 1]
  return { nivel: nivelExatidao(ultimo.desvio, faixas), desvio: ultimo.desvio, motivo: 'Resultado do último teste da sequência' }
}

/** Percentual de redução aplicado ao benchmark para definir a materialidade (Guia, Figura 13). */
export function percentualReducao(ac: Nivel | null | undefined): number | null {
  if (ac === 3) return 4
  if (ac === 2) return 3
  return null // confiança baixa: a exatidão não é avaliada
}

/** Benchmarks sugeridos para a materialidade, por grupo de informação (Guia, Tabela 12). */
export const BENCHMARKS_MATERIALIDADE: { grupo: string; codigo: string; descricao: string }[] = [
  { grupo: 'Receita, Despesa e Investimento', codigo: 'FN005', descricao: 'Receita operacional total (direta + indireta)' },
  { grupo: 'População', codigo: 'AG001', descricao: 'População total atendida com abastecimento de água' },
  { grupo: 'Extensão de Rede', codigo: 'AG005', descricao: 'Extensão da rede de água' },
  { grupo: 'Volume', codigo: 'AG006', descricao: 'Volume de água produzido' },
  { grupo: 'Consumo', codigo: 'AG028', descricao: 'Consumo total de energia elétrica nos sistemas de água' },
  { grupo: 'Qualidade', codigo: 'QD026', descricao: 'Quantidade de amostras analisadas para aferição de coliformes totais' },
]

/** Tamanho da amostra dos testes substantivos por múltiplo e confiança (Guia, Figura 14). */
export const TABELA_AMOSTRA_SUBSTANTIVA: { multiplo: number; ac3: number; ac2: number }[] = [
  { multiplo: 1, ac3: 1, ac2: 2 },
  { multiplo: 2, ac3: 2, ac2: 3 },
  { multiplo: 3, ac3: 3, ac2: 5 },
  { multiplo: 4, ac3: 3, ac2: 6 },
  { multiplo: 5, ac3: 4, ac2: 8 },
  { multiplo: 6, ac3: 5, ac2: 9 },
  { multiplo: 7, ac3: 5, ac2: 11 },
  { multiplo: 8, ac3: 6, ac2: 12 },
  { multiplo: 9, ac3: 7, ac2: 14 },
  { multiplo: 10, ac3: 7, ac2: 15 },
  { multiplo: 15, ac3: 11, ac2: 23 },
  { multiplo: 20, ac3: 14, ac2: 30 },
  { multiplo: 25, ac3: 18, ac2: 38 },
  { multiplo: 30, ac3: 21, ac2: 45 },
  { multiplo: 40, ac3: 28, ac2: 60 },
  { multiplo: 50, ac3: 35, ac2: 75 },
  { multiplo: 100, ac3: 70, ac2: 75 },
  { multiplo: 200, ac3: 75, ac2: 75 }, // 200x ou mais
]

export interface CalculoAmostra {
  reducao: number
  materialidade: number
  multiplo: number
  multiploTabela: number
  amostra: number
}

/**
 * Amostra dos testes substantivos (Guia, Etapa 4 e Figura 14): materialidade = benchmark × % de redução;
 * múltiplo = população ÷ materialidade; usa-se o múltiplo mais próximo da tabela (empate → o maior) e a
 * coluna da confiança. `segunda` dobra a amostra (ampliação única permitida pelo Guia).
 * Ex. do Guia: benchmark 2.000.000, confiança 2, população 1.000.000 → materialidade 60.000, múltiplo 17 → 15x → 23.
 */
export function amostraSubstantiva(
  benchmark: number | null | undefined,
  populacao: number | null | undefined,
  ac: Nivel | null | undefined,
  segunda = false,
): CalculoAmostra | null {
  const reducao = percentualReducao(ac)
  if (reducao === null || !isNum(benchmark) || !isNum(populacao) || benchmark <= 0 || populacao < 0) return null
  const materialidade = (benchmark * reducao) / 100
  const multiplo = populacao / materialidade
  let escolhido = TABELA_AMOSTRA_SUBSTANTIVA[0]
  if (multiplo >= 200) escolhido = TABELA_AMOSTRA_SUBSTANTIVA[TABELA_AMOSTRA_SUBSTANTIVA.length - 1]
  else {
    for (const linha of TABELA_AMOSTRA_SUBSTANTIVA) {
      const d = Math.abs(linha.multiplo - multiplo)
      const dAtual = Math.abs(escolhido.multiplo - multiplo)
      if (d < dAtual || (d === dAtual && linha.multiplo > escolhido.multiplo)) escolhido = linha
    }
  }
  const base = ac === 3 ? escolhido.ac3 : escolhido.ac2
  return { reducao, materialidade, multiplo, multiploTabela: escolhido.multiplo, amostra: segunda ? base * 2 : base }
}

// ---------------------------------------------------------------------------
// Etapa 5 — Certificação
// ---------------------------------------------------------------------------

/**
 * Nota de certificação pela matriz (Guia, Figura 16):
 *            confiança 1   confiança 2   confiança 3
 *  exatidão 3     —             6             7
 *  exatidão 2     —             4             5
 *  exat. 1/N/A    1             2             3
 * Confiança baixa → sempre 1 (a exatidão não é avaliada). Na transição SNIS → SINISA a exatidão não é
 * avaliada no ciclo, então a nota é a própria confiança (1, 2 ou 3). Sem confiança → null (NC).
 */
export function notaCertificacao(
  ac: Nivel | null | undefined,
  ae: Nivel | null | undefined,
  metodologia: Metodologia = 'SNIS',
): Nota | null {
  if (ac !== 1 && ac !== 2 && ac !== 3) return null
  if (ac === 1) return 1
  if (metodologia === 'TRANSICAO_SINISA' || (ae !== 2 && ae !== 3)) return ac
  if (ac === 2) return ae === 2 ? 4 : 6
  return ae === 2 ? 5 : 7
}

/** Descrição de cada certificação (Guia, Figura 17). */
export const DESCRICAO_NOTA: Record<'NC' | Nota, string> = {
  NC: 'Não certificado — a informação não passou pelo processo de auditoria e certificação',
  1: 'A informação possui baixo nível de confiança e, portanto, não teve exatidão avaliada',
  2: 'A informação possui um médio nível de confiança e teve sua exatidão avaliada como baixa ou a exatidão não foi avaliada',
  3: 'A informação possui um alto nível de confiança e teve sua exatidão avaliada como baixa ou a exatidão não foi avaliada',
  4: 'A informação possui níveis médios de confiança e exatidão',
  5: 'A informação possui um médio nível de exatidão e um alto nível de confiança',
  6: 'A informação possui um alto nível de exatidão e um médio nível de confiança',
  7: 'A informação possui os níveis máximos de confiança e exatidão',
}

/** Descrições do período de transição SNIS → SINISA (notas 1 a 3, exatidão não avaliada no ciclo). */
export const DESCRICAO_NOTA_TRANSICAO: Record<1 | 2 | 3, string> = {
  1: 'A informação possui um baixo nível de confiança e seu nível de exatidão não foi avaliado neste ciclo',
  2: 'A informação possui um médio nível de confiança e seu nível de exatidão não foi avaliado neste ciclo',
  3: 'A informação possui um alto nível de confiança e seu nível de exatidão não foi avaliado neste ciclo',
}

export function descricaoNota(nota: number | null | undefined, metodologia: Metodologia = 'SNIS'): string {
  if (nota !== 1 && nota !== 2 && nota !== 3 && nota !== 4 && nota !== 5 && nota !== 6 && nota !== 7) return DESCRICAO_NOTA.NC
  if (metodologia === 'TRANSICAO_SINISA' && nota <= 3) return DESCRICAO_NOTA_TRANSICAO[nota as 1 | 2 | 3]
  return DESCRICAO_NOTA[nota]
}

/** Rótulo de nível (1 Baixo / 2 Médio / 3 Alto). */
export const rotuloNivel = (n: number | null | undefined): string =>
  n === 3 ? 'Alto' : n === 2 ? 'Médio' : n === 1 ? 'Baixo' : 'Não avaliado'

/** Rótulo da exatidão / confiança no feminino (1 Baixa / 2 Média / 3 Alta). */
export const rotuloNivelF = (n: number | null | undefined): string =>
  n === 3 ? 'Alta' : n === 2 ? 'Média' : n === 1 ? 'Baixa' : 'Não avaliada'

// ---------------------------------------------------------------------------
// Avaliação consolidada de uma informação
// ---------------------------------------------------------------------------

export type SituacaoConfianca = 'CALCULADA' | 'PARCIAL' | 'INFORMADA' | 'NAO_APLICAVEL' | 'PENDENTE'
export type SituacaoExatidao = 'CALCULADA' | 'INFORMADA' | 'NAO_AVALIADA' | 'TRANSICAO' | 'PENDENTE'

export const ROTULO_SITUACAO_CONFIANCA: Record<SituacaoConfianca, string> = {
  CALCULADA: 'Calculada pelos controles',
  PARCIAL: 'Parcial — há controles em auditoria',
  INFORMADA: 'Informada (sem controles classificados)',
  NAO_APLICAVEL: 'Não aplicável — todos os controles N/A',
  PENDENTE: 'Pendente',
}

export const ROTULO_SITUACAO_EXATIDAO: Record<SituacaoExatidao, string> = {
  CALCULADA: 'Calculada pelos testes substantivos',
  INFORMADA: 'Informada',
  NAO_AVALIADA: 'Não avaliada (confiança baixa)',
  TRANSICAO: 'Não avaliada neste ciclo (transição SINISA)',
  PENDENTE: 'Pendente',
}

export interface EntradaAvaliacao {
  /** Classificação dos controles vinculados à informação (null = ainda em auditoria). */
  controles: (NivelImplementacao | null)[]
  /** Percentual informado manualmente/importado (usado só se nenhum controle aplicável estiver classificado). */
  percentualInformado: number | null
  /** AC informado (legado: só quando não há percentual). */
  acInformado: number | null
  /** Testes substantivos da informação, na ordem do fluxo. */
  testes: ResultadoTeste[]
  /** AE informada/importada (usada só se não houver testes registrados). */
  aeInformado: number | null
  metodologia: Metodologia
  faixas: FaixasExatidao
}

export interface ResultadoAvaliacao {
  percentual: number | null
  ac: Nivel | null
  ae: Nivel | null
  nota: Nota | null
  desvio: number | null
  situacaoConfianca: SituacaoConfianca
  situacaoExatidao: SituacaoExatidao
  controles: ResultadoConfianca
}

const comoNivel = (v: number | null | undefined): Nivel | null => (v === 1 || v === 2 || v === 3 ? v : null)

/** Consolida confiança, exatidão e certificação de uma informação conforme o Guia. */
export function avaliarInformacao(e: EntradaAvaliacao): ResultadoAvaliacao {
  const controles = percentualConfianca(e.controles)
  let percentual: number | null
  let situacaoConfianca: SituacaoConfianca
  let ac: Nivel | null

  if (controles.percentual !== null) {
    percentual = controles.percentual
    situacaoConfianca = controles.pendentes ? 'PARCIAL' : 'CALCULADA'
    ac = nivelConfianca(percentual)
  } else if (controles.total > 0 && controles.naoAplicaveis === controles.total) {
    // informação não declarada pelo prestador (todos os controles N/A): não é certificada
    percentual = null
    situacaoConfianca = 'NAO_APLICAVEL'
    ac = null
  } else if (isNum(e.percentualInformado)) {
    percentual = e.percentualInformado
    situacaoConfianca = 'INFORMADA'
    ac = nivelConfianca(percentual)
  } else if (comoNivel(e.acInformado)) {
    percentual = null
    situacaoConfianca = 'INFORMADA'
    ac = comoNivel(e.acInformado)
  } else {
    percentual = null
    situacaoConfianca = 'PENDENTE'
    ac = null
  }

  let ae: Nivel | null = null
  let desvio: number | null = null
  let situacaoExatidao: SituacaoExatidao
  if (e.metodologia === 'TRANSICAO_SINISA') {
    situacaoExatidao = 'TRANSICAO'
  } else if (ac === 1) {
    situacaoExatidao = 'NAO_AVALIADA'
  } else if (e.testes.length) {
    const r = exatidaoDosTestes(e.testes, e.faixas)
    ae = r.nivel
    desvio = r.desvio
    situacaoExatidao = r.nivel === null ? 'PENDENTE' : 'CALCULADA'
  } else if (comoNivel(e.aeInformado)) {
    ae = comoNivel(e.aeInformado)
    situacaoExatidao = 'INFORMADA'
  } else {
    situacaoExatidao = 'PENDENTE'
  }

  return {
    percentual,
    ac,
    ae,
    nota: notaCertificacao(ac, ae, e.metodologia),
    desvio,
    situacaoConfianca,
    situacaoExatidao,
    controles,
  }
}
