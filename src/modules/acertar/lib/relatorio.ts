// Relatório de Certificação das Informações (Guia, "Encerramento" e Anexo VI; formato dos relatórios de
// certificação da ADASA). Gera um documento HTML completo — o mesmo conteúdo serve para a prévia na tela, a
// impressão (PDF) e o arquivo para o Word.
import type { Auditoria, Avaliacao, ControleTeste } from './api'
import {
  DESCRICAO_NOTA,
  DESCRICAO_NOTA_TRANSICAO,
  FAIXAS_CONFIANCA,
  FAIXAS_EXATIDAO_PADRAO,
  VERSOES_GUIA,
  faixasExatidaoTexto,
  rotuloNivelF,
} from './metodologia'

const esc = (s: unknown) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const pct = (n: number | null) => (n === null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`)
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export interface DadosRelatorio {
  auditoria: Auditoria
  avaliacoes: Avaliacao[]
  controles: ControleTeste[]
}

export interface Pendencias {
  confianca: Avaliacao[]
  exatidao: Avaliacao[]
  semNota: Avaliacao[]
}

/** O que impede o relatório de ser final (confiança/exatidão pendentes, informações sem certificação). */
export function pendencias({ auditoria, avaliacoes }: DadosRelatorio): Pendencias {
  return {
    confianca: avaliacoes.filter((a) => a.situacao_confianca === 'PENDENTE' || a.situacao_confianca === 'PARCIAL'),
    exatidao: auditoria.metodologia === 'SNIS' ? avaliacoes.filter((a) => a.situacao_exatidao === 'PENDENTE') : [],
    semNota: avaliacoes.filter((a) => a.nota === null && a.situacao_confianca !== 'NAO_APLICAVEL'),
  }
}

export function tituloRelatorio(a: Auditoria): string {
  return `Relatório de Certificação das Informações do ${a.metodologia === 'TRANSICAO_SINISA' ? 'SNIS/SINISA' : 'SNIS'}`
}

/** Documento HTML completo do relatório. */
export function relatorioHtml({ auditoria: a, avaliacoes, controles }: DadosRelatorio): string {
  const transicao = a.metodologia === 'TRANSICAO_SINISA'
  const sistema = transicao ? 'SNIS/SINISA' : 'SNIS'
  const titulo = tituloRelatorio(a)
  const data = a.relatorio_em_iso ? new Date(`${a.relatorio_em_iso}T12:00:00`) : new Date()
  const local = `${a.municipio}-${a.uf}, ${MESES[data.getMonth()]} de ${data.getFullYear()}`
  const lista = [...avaliacoes].sort((x, y) => x.sigla.localeCompare(y.sigla, 'pt-BR', { numeric: true }))
  const certificadas = lista.filter((x) => x.situacao_confianca !== 'NAO_APLICAVEL')
  const naoAplicaveis = lista.filter((x) => x.situacao_confianca === 'NAO_APLICAVEL')
  const pend = pendencias({ auditoria: a, avaliacoes, controles })
  const preliminar = pend.confianca.length + pend.exatidao.length + pend.semNota.length > 0

  const congelados = controles.filter((c) => c.classificacao?.fonte === 'CONGELADO')
  const anosCongelados = [...new Set(congelados.map((c) => c.classificacao?.origem_ano).filter(Boolean))]
  const pelaAuditoriaIndependente = controles.filter((c) => c.classificacao?.fonte === 'AUDITOR_INDEPENDENTE')
  const pelaAuditoriaInterna = controles.filter((c) => c.classificacao?.fonte === 'AUDITORIA_INTERNA')
  const faixasAlteradas =
    a.exatidao_alto_max !== FAIXAS_EXATIDAO_PADRAO.altoMax || a.exatidao_medio_max !== FAIXAS_EXATIDAO_PADRAO.medioMax
  const contagem = (n: string) => controles.filter((c) => (c.nivel ?? 'EM') === n).length
  const versao = VERSOES_GUIA.find((v) => v.value === a.versao_guia)

  const linhas = (rows: string[][]) => rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')
  const tabela = (cab: string[], rows: string[][], legenda: string, classe = '') =>
    `<table class="${classe}"><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${linhas(rows)}</tbody></table><p class="legenda">${legenda}</p>`

  let n = 0
  const sec = (t: string) => `<h2>${++n}. ${t}</h2>`
  let tab = 0
  const leg = (t: string) => `Tabela ${++tab} – ${t}`

  const procedimentos: string[] = []
  if (a.df_auditadas) {
    procedimentos.push(
      `O prestador possui demonstrações financeiras auditadas por auditor independente, com parecer ${a.parecer_com_ressalvas ? '<strong>com ressalvas</strong>' : 'sem ressalvas'}. ` +
        (pelaAuditoriaIndependente.length
          ? `${pelaAuditoriaIndependente.length} controles foram classificados pelo resultado do trabalho do auditor independente${a.parecer_com_ressalvas ? ' (os impactados pelas ressalvas como Não Implementados)' : ''}, conforme o Guia (Etapa 3).`
          : 'O parecer não foi utilizado na classificação dos controles; as justificativas técnicas constam das observações.'),
    )
  }
  if (a.usa_auditoria_interna || pelaAuditoriaInterna.length) {
    procedimentos.push(
      `Os trabalhos da auditoria interna do prestador foram utilizados como insumo na classificação de ${pelaAuditoriaInterna.length || 'alguns'} controles (NBC TA 610), sem eximir a agência da responsabilidade pela opinião expressa neste relatório.`,
    )
  }
  if (congelados.length) {
    procedimentos.push(
      `Aplicação periódica dos testes de controle: o resultado de confiança de ${congelados.length} controles foi congelado a partir da auditoria de ${anosCongelados.join(', ')}, após confirmação de que não houve alterações significativas nos processos e sistemas de informação do prestador.`,
    )
  }
  if (faixasAlteradas && !transicao) {
    procedimentos.push(
      `Foram adotadas faixas de exatidão próprias da agência: alta até ${pct(a.exatidao_alto_max)}, média até ${pct(a.exatidao_medio_max)} e baixa acima de ${pct(a.exatidao_medio_max)} de desvio (o Guia admite até 10% para o nível mais baixo).`,
    )
  }
  if (a.observacoes) procedimentos.push(esc(a.observacoes).replace(/\n/g, '<br>'))

  const descricoes = transicao
    ? ([1, 2, 3] as const).map((k) => `<li><strong>${k}</strong> — ${esc(DESCRICAO_NOTA_TRANSICAO[k])}</li>`).join('')
    : (['NC', 1, 2, 3, 4, 5, 6, 7] as const).map((k) => `<li><strong>${k}</strong> — ${esc(DESCRICAO_NOTA[k])}</li>`).join('')

  const nomeInfo = (x: Avaliacao) =>
    `${esc(x.descricao)}${x.equivalentes.length ? ` <span class="sub">(SNIS: ${esc(x.equivalentes.join(', '))})</span>` : ''}`

  const corpo = `
<header class="capa">
  <p class="marca">Acertar</p>
  <h1>${esc(titulo)}</h1>
  <p>${esc(a.agencia)}</p>
  <p><strong>${esc(a.prestadora)}</strong> – ${esc(a.municipio)}/${esc(a.uf)}</p>
  <p>Ano de referência: <strong>${a.ano}</strong></p>
  <p class="local">${esc(local)}</p>
  ${preliminar ? '<p class="aviso">VERSÃO PRELIMINAR — há informações com avaliação pendente.</p>' : ''}
</header>

${sec('Introdução')}
<p>O Projeto Acertar foi instituído pela Portaria nº 719, de 12 de dezembro de 2018, do Ministério das Cidades, para
estabelecer a metodologia de auditoria e certificação das informações do Sistema Nacional de Informações sobre
Saneamento (SNIS), em parceria com a Associação Brasileira de Agências Reguladoras (ABAR). Este relatório apresenta a
certificação das informações declaradas por <strong>${esc(a.prestadora_sigla)}</strong> referentes a ${a.ano}, conforme o
<em>Guia de Auditoria e Certificação das Informações do SNIS</em> (versão de outubro de 2023).</p>
${
  transicao
    ? `<p><strong>Metodologia de transição SNIS → SINISA.</strong> Em 2024 o Sistema Nacional de Informações em Saneamento
Básico (SINISA) substituiu o SNIS. Conforme a Nota Informativa SNSA nº 1, de 11 de julho de 2025, e a planilha De-Para
SINISA × SNIS, foram executados os testes de controle do Guia relacionados às informações do SNIS com equivalência
direta no SINISA. A exatidão das informações não é avaliada nos anos de referência de 2023 a 2025: as certificações
deste ciclo variam apenas conforme a avaliação de confiança (notas 1, 2 ou 3).</p>`
    : ''
}
<p>A metodologia é composta por cinco etapas: mapeamento de processos, identificação de riscos e controles, avaliação
de confiança, avaliação de exatidão e certificação das informações. O <strong>nível de confiança</strong> indica o grau
de segurança de que o prestador é capaz de gerar informações confiáveis; o <strong>nível de exatidão</strong> determina
o quanto os números informados refletem com precisão os eventos ocorridos.</p>

${sec('Critérios de avaliação')}
<p><strong>Avaliação de confiança</strong> (Guia, Figuras 10 e 11): cada controle vinculado à informação é classificado
como Implementado (IM, peso 100%), Parcialmente Implementado (PI, 50%), Não Implementado (NI, 0%) ou Não Aplicável
(fora do cálculo). O percentual de confiança é a média ponderada dos controles e é convertido em níveis:</p>
<ul>${FAIXAS_CONFIANCA.map((f) => `<li><strong>${f.nivel}</strong> (${f.label.toLowerCase()}): ${f.range}</li>`).join('')}</ul>
${
  transicao
    ? ''
    : `<p><strong>Avaliação de exatidão</strong> (Guia, Figura 12): desvio entre o valor declarado e o apurado nos testes substantivos:</p>
<ul>${faixasExatidaoTexto({ altoMax: a.exatidao_alto_max, medioMax: a.exatidao_medio_max })
        .map((f) => `<li><strong>${f.nivel}</strong> (${f.label.toLowerCase()}): ${esc(f.range)}</li>`)
        .join('')}</ul>
<p>Informações com confiança baixa não têm a exatidão avaliada.</p>`
}
<p><strong>Certificação</strong> (Guia, Figuras 16 e 17${transicao ? '; Nota Informativa SNSA nº 1/2025' : ''}):</p>
<ul class="desc">${descricoes}</ul>

${sec('Escopo dos trabalhos')}
<p>Catálogo de testes de controle: ${esc(versao?.label ?? a.versao_guia)}. Foram avaliados ${controles.length} controles
(${contagem('IM')} implementados, ${contagem('PI')} parcialmente implementados, ${contagem('NI')} não implementados,
${contagem('NA')} não aplicáveis${contagem('EM') ? `, ${contagem('EM')} em auditoria` : ''}).</p>
${tabela(['Ref.', 'Informação'], lista.map((x) => [`<span class="cod">${esc(x.sigla)}</span>`, nomeInfo(x)]), leg('Relação de informações auditadas'))}

${sec('Auditoria')}
${
  a.equipe.length
    ? tabela(['Nome', 'Função'], a.equipe.map((p) => [esc(p.nome), esc(p.funcao)]), leg('Equipe de auditoria'))
    : '<p class="sub">Equipe de auditoria não informada.</p>'
}
${procedimentos.length ? `<h3>Procedimentos e considerações</h3><ul>${procedimentos.map((p) => `<li>${p}</li>`).join('')}</ul>` : ''}

${sec(`Certificação (avaliação) de confiança`)}
<p>Tendo em vista a avaliação dos controles internos do prestador, as informações fornecidas ao ${sistema} foram
classificadas de acordo com os seus níveis de confiança:</p>
${tabela(
  ['Ref.', 'Informação', '% de confiança', 'Confiança'],
  certificadas.map((x) => [`<span class="cod">${esc(x.sigla)}</span>`, nomeInfo(x), pct(x.percentual), x.ac === null ? '—' : String(x.ac)]),
  leg('Certificação (avaliação) de confiança'),
  'num',
)}
${
  transicao
    ? ''
    : `${sec('Certificação (avaliação) de exatidão')}
${tabela(
  ['Ref.', 'Informação', 'Desvio', 'Exatidão'],
  certificadas.map((x) => [
    `<span class="cod">${esc(x.sigla)}</span>`,
    nomeInfo(x),
    x.desvio === null ? '—' : pct(x.desvio),
    x.ae === null ? (x.ac === 1 ? 'Não avaliada' : '—') : `${x.ae} (${rotuloNivelF(x.ae).toLowerCase()})`,
  ]),
  leg('Certificação (avaliação) de exatidão'),
  'num',
)}`
}

${sec(`Certificação final – ${a.ano}`)}
<p>De posse das classificações de ${transicao ? 'confiança' : 'confiança e exatidão'} de cada informação, as certificações
finais foram atribuídas a partir da metodologia descrita:</p>
${tabela(
  ['Ref.', 'Informação', 'Certificação'],
  certificadas.map((x) => [`<span class="cod">${esc(x.sigla)}</span>`, nomeInfo(x), x.nota === null ? 'NC' : `<strong>${x.nota}</strong>`]),
  leg(`Certificação final das informações do ${sistema} – ${a.ano}`),
  'num',
)}
${
  naoAplicaveis.length
    ? `<p>Informações não declaradas pelo prestador (todos os controles vinculados não aplicáveis) e, portanto, não
certificadas: ${naoAplicaveis.map((x) => `<span class="cod">${esc(x.sigla)}</span>`).join(', ')}.</p>`
    : ''
}
<p class="assinatura">${esc(local)}</p>
${a.equipe.map((p) => `<p class="assina"><span>${esc(p.nome)}</span><br>${esc(p.funcao)}</p>`).join('')}
`

  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)} – ${esc(a.prestadora_sigla)} ${a.ano}</title>
<style>
  @page { size: A4; margin: 2cm 1.8cm; }
  body { font-family: Calibri, "Segoe UI", Arial, sans-serif; font-size: 11pt; color: #1f2937; line-height: 1.45; margin: 0; padding: 24px; background: #fff; }
  .capa { text-align: center; padding: 48px 0 32px; border-bottom: 3px solid #1a3e8a; margin-bottom: 24px; }
  .capa .marca { font-size: 13pt; letter-spacing: .3em; text-transform: uppercase; color: #1a3e8a; font-weight: 700; }
  .capa h1 { font-size: 20pt; color: #0f172a; margin: 12px 0 18px; }
  .capa p { margin: 4px 0; }
  .capa .local { margin-top: 18px; color: #475569; }
  .aviso { display: inline-block; margin-top: 16px !important; padding: 6px 12px; border: 1px solid #b45309; color: #92400e; background: #fffbeb; font-weight: 700; }
  h2 { font-size: 13pt; color: #1a3e8a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 28px 0 10px; page-break-after: avoid; }
  h3 { font-size: 11.5pt; margin: 16px 0 6px; }
  p { margin: 6px 0; text-align: justify; }
  ul { margin: 6px 0 6px 20px; padding: 0; }
  li { margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin: 10px 0 2px; font-size: 10pt; page-break-inside: auto; }
  tr { page-break-inside: avoid; }
  th { background: #1a3e8a; color: #fff; text-align: left; padding: 5px 7px; font-weight: 600; }
  td { border-bottom: 1px solid #e2e8f0; padding: 4px 7px; vertical-align: top; }
  table.num td:nth-child(n+3), table.num th:nth-child(n+3) { text-align: center; white-space: nowrap; }
  .legenda { font-size: 9pt; color: #475569; text-align: center; margin: 2px 0 14px; }
  .cod { font-family: Consolas, "Courier New", monospace; font-weight: 600; white-space: nowrap; }
  .sub { color: #64748b; font-size: 9.5pt; }
  .assinatura { margin-top: 36px; text-align: right; }
  .assina { margin-top: 42px; text-align: center; }
  .assina span { display: inline-block; min-width: 260px; border-top: 1px solid #334155; padding-top: 4px; font-weight: 600; }
  @media print { body { padding: 0; } .capa { page-break-after: always; border: 0; padding-top: 30%; } }
</style></head>
<body>${corpo}</body></html>`
}
