// Importa as pastas de documentos (Pagina01 … Pagina06) para o acervo do módulo Acertar.
//   npm run acertar:importar -- "C:\…\Nova pasta (2)"             (grava no banco)
//   npm run acertar:importar -- "C:\…\Nova pasta (2)" --simular   (só analisa e mostra o resumo)
//
// Banco: o mesmo do módulo (ACERTAR_DATABASE_URL ou DATABASE_URL, lidos do .env).
//
// Sem duplicatas: cada CONTEÚDO vira um único documento. Cópias com os mesmos bytes, planilhas
// salvas de novo com as mesmas células, PDFs com o mesmo texto e arquivos dentro de .zip que já
// existem soltos viram apenas "origens" do mesmo documento. Rodar de novo não duplica nada
// (chave: documento.hash_conteudo, documento_origem.caminho, serie_valor (codigo, dimensao, ano, mes)).
import 'dotenv/config'
import AdmZip from 'adm-zip'
import * as XLSX from 'xlsx'
import { getDocumentProxy, extractText } from 'unpdf'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { basename, extname, join, relative, sep } from 'node:path'
import { ACERTAR_SCHEMA, closeAcertarPool, getAcertarPool } from '../../server/acertar/db.js'

const S = ACERTAR_SCHEMA

const args = process.argv.slice(2)
const SIMULAR = args.includes('--simular')
const RAIZ = args.find((a) => !a.startsWith('--'))
if (!RAIZ) {
  console.error('Uso: npm run acertar:importar -- "<pasta com Pagina01…Pagina06>" [--simular]')
  process.exit(1)
}

const PARTE_BYTES = 4 * 1024 * 1024 // envio do conteúdo em partes (parâmetros menores para o pooler)
const LINHAS_POR_BLOCO = 200

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

// ---------------------------------------------------------------------------
// Leitura das pastas (inclusive dentro de .zip)
// ---------------------------------------------------------------------------

const MIME = {
  pdf: 'application/pdf',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  zip: 'application/zip',
}

// CP850 (zip criado pelo Windows sem a flag UTF-8): bytes 0x80–0xFF
const CP850 =
  'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0'
const utf8Estrito = new TextDecoder('utf-8', { fatal: true })
function nomeNoZip(entry) {
  const raw = entry.rawEntryName
  if (entry.header.flags & 0x800) return raw.toString('utf8')
  try {
    return utf8Estrito.decode(raw)
  } catch {
    return Array.from(raw, (b) => (b < 0x80 ? String.fromCharCode(b) : CP850[b - 0x80])).join('')
  }
}

function listarArquivos(dir) {
  const out = []
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome)
    if (statSync(p).isDirectory()) out.push(...listarArquivos(p))
    else out.push(p)
  }
  return out
}

/** Itens = arquivos soltos + arquivos dentro de .zip. `ler()` devolve os bytes sob demanda. */
function coletarItens(raiz) {
  const pastas = readdirSync(raiz)
    .filter((n) => /^pagina\s*\d+$/i.test(n) && statSync(join(raiz, n)).isDirectory())
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }))
  if (!pastas.length) throw new Error(`Nenhuma pasta "PaginaNN" em ${raiz}`)
  const itens = []
  const zips = []
  for (const pasta of pastas) {
    for (const abs of listarArquivos(join(raiz, pasta)).sort()) {
      const caminho = relative(raiz, abs).split(sep).join('/')
      const ext = extname(abs).slice(1).toLowerCase()
      if (ext === 'zip') {
        const zip = new AdmZip(abs)
        let n = 0
        for (const e of zip.getEntries()) {
          if (e.isDirectory) continue
          const interno = nomeNoZip(e)
          if (extname(interno).toLowerCase() === '.zip') continue
          n++
          itens.push({
            pasta,
            caminho: `${caminho}/${interno}`,
            zip: basename(abs),
            nome: basename(interno),
            ext: extname(interno).slice(1).toLowerCase(),
            ler: () => e.getData(),
          })
        }
        zips.push({ caminho, arquivos: n })
        continue
      }
      itens.push({ pasta, caminho, zip: null, nome: basename(abs), ext, ler: () => readFileSync(abs) })
    }
  }
  return { pastas, itens, zips }
}

// ---------------------------------------------------------------------------
// Conteúdo lógico: planilhas (células) e PDFs (texto)
// ---------------------------------------------------------------------------

const ehPlanilha = (ext) => ext === 'xls' || ext === 'xlsx'
const dois = (n) => String(n).padStart(2, '0')

function celula(c) {
  if (!c || c.v === undefined || c.v === null) return null
  if (c.t === 'n') return Number.isFinite(c.v) ? c.v : null
  if (c.t === 'b') return c.v
  if (c.t === 'e') return c.w ?? null
  if (c.t === 'd') {
    const d = c.v instanceof Date ? c.v : new Date(c.v)
    // ano < 1910 = duração/hora (ex.: "57:42:00"): mantém o texto formatado
    if (Number.isNaN(d.getTime()) || d.getUTCFullYear() < 1910) return c.w ?? null
    const data = `${dois(d.getUTCDate())}/${dois(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`
    const hm = d.getUTCHours() * 60 + d.getUTCMinutes()
    return hm ? `${data} ${dois(d.getUTCHours())}:${dois(d.getUTCMinutes())}` : data
  }
  const s = String(c.v).trimEnd()
  return s === '' ? null : s
}

/** [{ nome, colunas, linhas: [[n, [células…]], …] }] — linhas vazias omitidas, n = linha da planilha (1…). */
function lerPlanilha(buf) {
  const wb = XLSX.read(buf, { cellDates: true, dense: true })
  return wb.SheetNames.map((nome) => {
    const linhas = []
    let colunas = 0
    ;(wb.Sheets[nome]['!data'] ?? []).forEach((row, i) => {
      if (!row) return
      const cel = Array.from(row, celula)
      while (cel.length && cel[cel.length - 1] === null) cel.pop()
      if (!cel.length) return
      colunas = Math.max(colunas, cel.length)
      linhas.push([i + 1, cel])
    })
    return { nome: nome.trim(), colunas, linhas }
  })
}

async function lerPdf(buf) {
  const pdf = await getDocumentProxy(new Uint8Array(buf))
  const { totalPages, text } = await extractText(pdf, { mergePages: false })
  const texto = text
    .map((t) => t.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim())
    .join('\n\f\n')
    .replace(/\u0000/g, '')
  return { paginas: totalPages, texto }
}

const normalizarTexto = (t) => t.replace(/\s+/g, ' ').trim()

// ---------------------------------------------------------------------------
// Classificação (pelo nome do arquivo)
// ---------------------------------------------------------------------------

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesDe = (s) => {
  const i = MESES.indexOf(String(s ?? '').trim().slice(0, 3).toLowerCase())
  return i >= 0 ? i + 1 : null
}

// [regex no nome, categoria, processo, indicadores]
const REGRAS = [
  [/distribuidor/i, 'Qualidade da água — relatório mensal do distribuidor', 'Controle da Qualidade da Água'],
  [/^34c25be3/i, 'Comunicado de interrupção no abastecimento', 'Operacional'],
  [/^balancetes \d{4}/i, 'Balancete contábil mensal', 'Contábil'],
  [/^balancete (ac|anal)/i, 'Balancete do Consórcio Águas Lindas', 'Contábil'],
  [/demonstra[çc][õo]es financeiras|auditores/i, 'Demonstrações contábeis e relatório da auditoria independente', 'Contábil'],
  [/relat[óo]rio acertar/i, 'Relatório Acertar — avaliação de exatidão', null],
  [/monitoramento consumo/i, 'Monitoramento do consumo de energia elétrica', 'Monitoramento do Consumo de Energia'],
  [/extravasamento/i, 'Extravasamentos de esgoto (ordens de serviço)', 'Manutenção da Rede de Esgoto'],
  [/^arrecada/i, 'Arrecadação mensal', 'Financeira'],
  [/^ativos \d{4}/i, 'Ativos — posição mensal', 'Ativos e Investimentos'],
  [/capitaliz/i, 'Despesas capitalizáveis', 'Ativos e Investimentos'],
  [/m[ée]tricas acertar/i, 'Métricas financeiras (FN) e dívida bancária', 'Financeira', ['FN014', 'FN015', 'FN016', 'FN017', 'FN019', 'FN021', 'FN022', 'FN027', 'FN028', 'FN037']],
  [/^rdes/i, 'Análise de despesas por conta (RDES)', 'Contábil'],
  [/resposta de an[áa]lise/i, 'Análise do SNIS e respostas do prestador', null],
  [/folha de pagamento|^ts ?16/i, 'De-para da folha de pagamento', 'Recursos Humanos'],
  [/^investimentos/i, 'Investimentos mensais', 'Ativos e Investimentos'],
  [/despacho ccoi|lan[çc]amento|l[çc]to|^saa |^ses |planilha apura/i, 'Lançamentos e apurações de ativos', 'Ativos e Investimentos'],
  [/^liga[çc][õo]es/i, 'Ligações de água e esgoto por região administrativa', 'Comercial', ['AG002', 'AG003', 'AG004', 'AG013', 'AG014', 'AG021', 'AG022', 'ES002', 'ES003', 'ES008', 'ES009']],
  [/popula[çc][õo]es projetadas/i, 'Projeção populacional (IBGE)', 'Monitoramento dos Índices de Atendimento', [], { semAnos: true }],
  [/popula|pdad/i, 'População', 'Monitoramento dos Índices de Atendimento', ['AG001', 'ES001']],
  [/^lifai [áa]gua/i, 'Faturamento de água por faixa de consumo (LIFAI)', 'Comercial', ['AG011']],
  [/^lifai esgoto/i, 'Faturamento de esgoto por faixa de consumo (LIFAI)', 'Comercial', ['ES007']],
  [/^20\d\d-\d\d\.pdf$/i, 'Relatório operacional mensal — produção de água', 'Operacional', ['AG006']],
  [/^ag002/i, 'Base do indicador SNIS', 'Comercial'],
  [/^ag011/i, 'Base do indicador SNIS', 'Comercial'],
  [/^es006/i, 'Base do indicador SNIS', 'Operacional'],
  [/^es007/i, 'Base do indicador SNIS', 'Comercial'],
  [/coleta de dados/i, 'Coleta de dados (EP) — métricas SNIS', null, ['AG012']],
  [/^relatoriotipoagua/i, 'Extensão da rede de água por região administrativa', 'Manutenção do Cadastro de Redes', ['AG005']],
  [/^relatoriotipoesgoto/i, 'Extensão da rede de esgoto por região administrativa', 'Manutenção do Cadastro de Redes', ['ES004']],
  [/rgis/i, 'Tela do sistema RGIS (cadastro de redes)', 'Manutenção do Cadastro de Redes', ['AG005', 'ES004']],
  [/^ts ?83/i, 'Memória de cálculo do AG010', 'Comercial', ['AG010']],
  [/^ts ?87|documenta[çc][ãa]o suporte/i, 'Volumes de serviço (AG024) — documentação de suporte', 'Operacional', ['AG024']],
  [/tad reduzida/i, 'Nota técnica — tarifa de disponibilidade (TAD) reduzida', 'Comercial'],
  [/volumeaguaexportada/i, 'Volume de água exportado', 'Comercial', ['AG019']],
]

/** Anos citados no nome: "2020", "2020 a 2022", "2020 - 2023", "_202012", "2020-01". */
function anosDoNome(nome) {
  const anos = new Set()
  const faixa = nome.match(/\b(20[1-3]\d)\s*(?:a|-)\s*(20[1-3]\d)\b/)
  if (faixa) for (let a = +faixa[1]; a <= +faixa[2]; a++) anos.add(a)
  for (const m of nome.matchAll(/(?:^|[^\d])(20[1-3]\d)(?:\d\d)?(?!\d)/g)) anos.add(+m[1])
  return [...anos].sort()
}

/**
 * Ano de PDFs sem ano no nome: data do lançamento / competência / período de referência.
 * A data de emissão do relatório (ex.: "Data: 11/01/2024") só entra como último recurso.
 */
function anosDoTexto(texto) {
  const t = texto.slice(0, 8000)
  const padroes = [
    /lan[çc]amento cont[áa]bil:\s*\d\d\/\d\d\/(20\d\d)/gi,
    /per[íi]odo de lan[çc]amento:\s*\d\d\/\d\d\/(20\d\d)/gi,
    /compet[êe]ncia:\s*\d\d\/(20\d\d)/gi,
    /saldo em\s*\d\d\/\d\d\/(20\d\d)/gi,
    /\b\d\d\/\d\d\/(20\d\d)\s*-\s*\d\d\/\d\d\/(20\d\d)/g,
    /m[êe]s\/ano:\s*(?:[a-z]{3}\/(\d\d)\b|\d\d\/(20\d\d))/gi,
    /trimestre\/(20\d\d)/gi,
    /\b(?:AG|ES)\d{3}\s*-\s*(20\d\d)\b/g,
    /\bano:?\s+(20\d\d)\b/gi,
    /\b(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[-/](\d\d)\b/gi,
    /(?<!\d\/)\b(?:0[1-9]|1[0-2])\/(20[12]\d)\b/g, // mês/ano de referência (não dd/mm/aaaa)
    /data\.*:\s*\d\d\/\d\d\/(20\d\d)/gi,
    /data\s+\d\d\.\d\d\.(20\d\d)/gi,
    /\b\d\d\.\d\d\.(20\d\d)\b/g,
  ]
  for (const re of padroes) {
    const anos = new Set()
    for (const m of t.matchAll(re)) {
      for (const g of m.slice(1)) if (g) anos.add(g.length === 2 ? 2000 + +g : +g)
    }
    const validos = [...anos].filter((a) => a >= 2010 && a <= 2030)
    if (validos.length) return validos.sort()
  }
  // último recurso: o ano mais citado em datas dd/mm/aaaa ou mm/aaaa
  const cont = new Map()
  for (const m of t.matchAll(/\b(?:\d\d\/)?\d\d\/(20[12]\d)\b/g)) cont.set(+m[1], (cont.get(+m[1]) ?? 0) + 1)
  const top = [...cont].sort((a, b) => b[1] - a[1])[0]
  return top ? [top[0]] : []
}

function mesDoNome(nome) {
  let m = nome.match(/^(\d{2})\s*[-_ ]+_?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i)
  if (m) return +m[1]
  m = nome.match(/\b(\d{2})-20\d\d\b/) || nome.match(/^20\d\d-(\d{2})\./)
  return m ? +m[1] : null
}

function classificar(nome) {
  const regra = REGRAS.find(([re]) => re.test(nome))
  const [, categoria, processo, indicadores = [], { semAnos = false } = {}] = regra ?? [null, 'Outros documentos', null]
  const codigos = [...nome.matchAll(/\b((?:AG|ES|FN|IN|BL)\d{3})\b/gi)].map((m) => m[1].toUpperCase())
  return {
    categoria,
    processo,
    semAnos,
    anos: semAnos ? [] : anosDoNome(nome),
    mes: mesDoNome(nome),
    indicadores: [...new Set([...codigos, ...indicadores])].sort(),
  }
}

/**
 * Nome mais "limpo" entre as cópias: arquivo solto, sem "(1)", sem " 1" no fim, com acentos.
 * `limpar = false` mantém o "(1)" (usado quando outro documento, de conteúdo diferente, já tem o nome limpo).
 */
function nomeCanonico(itens, limpar = true) {
  const parenN = /\s*\(\d+\)(?=\.[^.]+$)/
  const espacoN = /\s\d(?=\.[^.]+$)/
  const acentos = (s) => (s.match(/[^\x00-\x7f]/g) ?? []).length
  const nomes = [...itens].sort(
    (a, b) =>
      Number(!!a.zip) - Number(!!b.zip) ||
      Number(parenN.test(a.nome)) - Number(parenN.test(b.nome)) ||
      Number(espacoN.test(a.nome)) - Number(espacoN.test(b.nome)) ||
      acentos(b.nome) - acentos(a.nome) ||
      a.nome.length - b.nome.length ||
      a.nome.localeCompare(b.nome),
  )
  return (limpar ? nomes[0].nome.replace(parenN, '') : nomes[0].nome).replace(/\s+/g, ' ').trim()
}

// ---------------------------------------------------------------------------
// Séries extraídas das planilhas
// ---------------------------------------------------------------------------

const SERIES = [
  // codigo, nome, grupo, unidade, agregacao
  ['AG001', 'População total atendida com abastecimento de água', 'Água', 'hab', 'ultimo'],
  ['IN055', 'Índice de atendimento total de água', 'Água', '%', 'ultimo'],
  ['AG002', 'Ligações ativas de água', 'Água', 'ligações', 'ultimo'],
  ['AG003', 'Economias ativas de água', 'Água', 'economias', 'ultimo'],
  ['AG004', 'Ligações ativas de água micromedidas', 'Água', 'ligações', 'ultimo'],
  ['AG013', 'Economias residenciais ativas de água', 'Água', 'economias', 'ultimo'],
  ['AG014', 'Economias ativas de água micromedidas', 'Água', 'economias', 'ultimo'],
  ['AG021', 'Ligações totais de água', 'Água', 'ligações', 'ultimo'],
  ['AG022', 'Economias residenciais ativas de água micromedidas', 'Água', 'economias', 'ultimo'],
  ['AG005', 'Extensão da rede de água', 'Água', 'km', 'ultimo'],
  ['AG011', 'Volume de água faturado', 'Água', '1.000 m³', 'soma'],
  ['AG012', 'Volume de água macromedido', 'Água', '1.000 m³', 'soma'],
  ['ES001', 'População total atendida com esgotamento sanitário', 'Esgoto', 'hab', 'ultimo'],
  ['IN056', 'Índice de atendimento total de esgoto', 'Esgoto', '%', 'ultimo'],
  ['ES002', 'Ligações ativas de esgoto', 'Esgoto', 'ligações', 'ultimo'],
  ['ES003', 'Economias ativas de esgoto', 'Esgoto', 'economias', 'ultimo'],
  ['ES008', 'Economias residenciais ativas de esgoto', 'Esgoto', 'economias', 'ultimo'],
  ['ES009', 'Ligações totais de esgoto', 'Esgoto', 'ligações', 'ultimo'],
  ['ES004', 'Extensão da rede de esgoto', 'Esgoto', 'km', 'ultimo'],
  ['ES006', 'Volume de esgoto tratado', 'Esgoto', '1.000 m³', 'soma'],
  ['ES007', 'Volume de esgoto faturado', 'Esgoto', '1.000 m³', 'soma'],
  ['EXTRAV', 'Extravasamentos de esgoto', 'Esgoto', 'ocorrências', 'soma'],
  ['FAT_AGUA_VALOR', 'Valor faturado de água', 'Faturamento', 'R$', 'soma'],
  ['FAT_AGUA_VOLUME', 'Volume faturado de água (LIFAI)', 'Faturamento', '1.000 m³', 'soma'],
  ['FAT_AGUA_LIGACOES', 'Ligações faturadas de água', 'Faturamento', 'ligações', 'ultimo'],
  ['FAT_AGUA_ECONOMIAS', 'Economias faturadas de água', 'Faturamento', 'economias', 'ultimo'],
  ['FAT_ESGOTO_VALOR', 'Valor faturado de esgoto', 'Faturamento', 'R$', 'soma'],
  ['FAT_ESGOTO_VOLUME', 'Volume faturado de esgoto (LIFAI)', 'Faturamento', '1.000 m³', 'soma'],
  ['FAT_ESGOTO_LIGACOES', 'Ligações faturadas de esgoto', 'Faturamento', 'ligações', 'ultimo'],
  ['FAT_ESGOTO_ECONOMIAS', 'Economias faturadas de esgoto', 'Faturamento', 'economias', 'ultimo'],
  ['ARRECADACAO', 'Arrecadação total', 'Financeiro', 'R$', 'soma'],
  ['INVESTIMENTOS', 'Investimentos totais', 'Financeiro', 'R$', 'soma'],
  ['FN017', 'Despesas totais com os serviços (DTS)', 'Financeiro', 'R$', 'soma'],
  ['FN015', 'Despesas de exploração (DEX)', 'Financeiro', 'R$', 'soma'],
  ['FN014', 'Despesa com serviços de terceiros', 'Financeiro', 'R$', 'soma'],
  ['FN016', 'Despesas com juros e encargos do serviço da dívida', 'Financeiro', 'R$', 'soma'],
  ['FN019', 'Despesas com depreciação, amortização e provisão para devedores duvidosos', 'Financeiro', 'R$', 'soma'],
  ['FN021', 'Despesas fiscais ou tributárias computadas na DEX', 'Financeiro', 'R$', 'soma'],
  ['FN022', 'Despesas fiscais ou tributárias não computadas na DEX', 'Financeiro', 'R$', 'soma'],
  ['FN027', 'Outras despesas de exploração', 'Financeiro', 'R$', 'soma'],
  ['FN028', 'Outras despesas com os serviços', 'Financeiro', 'R$', 'soma'],
  ['FN037', 'Despesas totais com o serviço da dívida', 'Financeiro', 'R$', 'soma'],
  ['POP_TOTAL', 'População total residente (SNIS G12a)', 'População', 'hab', 'ultimo'],
  ['POP_DF_IBGE', 'População projetada do Distrito Federal (IBGE)', 'População', 'hab', 'ultimo'],
]
const SERIE_CODIGOS = new Set(SERIES.map((s) => s[0]))

/** Número de célula: aceita número ou texto no formato brasileiro ("1.234,56"). */
function numero(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  if (typeof v !== 'string') return null
  const s = v.trim().replace(/^R\$\s*/, '')
  if (!/^-?[\d.]+(,\d+)?$/.test(s)) return null
  const n = Number(s.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(n) ? n : null
}
const dataBR = (v) => {
  const m = typeof v === 'string' && v.match(/^(\d\d)\/(\d\d)\/(\d{4})/)
  return m ? { ano: +m[3], mes: +m[2] } : null
}
const rotulo = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
/** Ano em célula numérica ou de texto ("2022"). */
const anoDe = (v) => {
  const n = typeof v === 'number' ? v : /^\s*\d{4}\s*$/.test(String(v ?? '')) ? Number(v) : NaN
  return Number.isInteger(n) && n > 1990 && n < 2100 ? n : null
}
const aba = (sheets, re) => sheets.find((s) => re.test(s.nome))
const linhas = (sheet) => (sheet ? sheet.linhas.map(([, c]) => c) : [])

/** Extratores: (nome canônico, abas) → [{ codigo, dimensao, ano, mes, valor }]. */
const EXTRATORES = [
  // AG002 / AG011 / ES007 — "Mês | Valor" mensal
  [/^(ag002|ag011|es007)\b/i, (nome, abas) => {
    const codigo = nome.slice(0, 5).toUpperCase()
    const out = []
    for (const c of linhas(abas[0])) {
      const d = dataBR(c[0])
      const v = numero(c[1])
      if (d && v !== null) out.push({ codigo, ano: d.ano, mes: d.mes, valor: v })
    }
    return out
  }],
  // ES006 — tabela dinâmica "Resumo Mensal": linha do ano (total) seguida das ETEs; m³ → 1.000 m³
  [/^es006\b/i, (_n, abas) => {
    const out = []
    let ano = null
    for (const c of linhas(aba(abas, /resumo mensal/i))) {
      const r = rotulo(c[0])
      const linhaAno = anoDe(c[0])
      if (linhaAno) ano = linhaAno
      else if (/^total geral/i.test(r)) break
      else if (!ano || !/^ete\b/i.test(r)) continue
      for (let m = 1; m <= 12; m++) {
        const v = numero(c[m])
        if (v !== null) out.push({ codigo: 'ES006', dimensao: linhaAno ? '' : r, ano, mes: m, valor: v / 1000 })
      }
    }
    return out
  }],
  // Coleta de dados (EP) — métricas com colunas "Jan/15" … "Dez/22"
  [/coleta de dados/i, (_n, abas) => {
    const rows = linhas(abas[0])
    const cab = rows[0] ?? []
    const out = []
    for (const c of rows.slice(1)) {
      const codigo = rotulo(c[0]).match(/^([A-Z]{2}\d{3})\b/)?.[1]
      if (!codigo || !SERIE_CODIGOS.has(codigo)) continue
      cab.forEach((h, j) => {
        const m = rotulo(h).match(/^([a-zç]{3})\/(\d\d)$/i)
        const v = numero(c[j])
        if (m && mesDe(m[1]) && v !== null) out.push({ codigo, ano: 2000 + +m[2], mes: mesDe(m[1]), valor: v })
      })
    }
    return out
  }],
  // LIFAI Água/Esgoto MM-AAAA — subtotais por categoria e "Total Geral"
  [/^lifai (água|agua|esgoto) (\d\d)-(\d{4})/i, (nome, abas) => {
    const m = nome.match(/^lifai (água|agua|esgoto) (\d\d)-(\d{4})/i)
    const tipo = /esgoto/i.test(m[1]) ? 'ESGOTO' : 'AGUA'
    const mes = +m[2]
    const ano = +m[3]
    const rows = linhas(abas[0])
    const cab = rows.find((c) => /^categoria$/i.test(rotulo(c[0])))
    if (!cab) return []
    const col = (re) => cab.findIndex((h) => re.test(rotulo(h)))
    const cols = {
      LIGACOES: [col(/^liga[çc][õo]es$/i), 1],
      ECONOMIAS: [col(/^unidade de consumo$/i), 1],
      VOLUME: [col(/^volume faturado$/i), 1 / 1000],
      VALOR: [col(/^valor faturado( de [áa]gua| de esgoto)?$/i), 1],
    }
    const out = []
    for (const c of rows) {
      const r = rotulo(c[0])
      const faixa = rotulo(c[1])
      // subtotal: faixa vazia ou "-" (formato de 2022)
      if (!r || (faixa && faixa !== '-') || /^categoria$/i.test(r) || /^relat[óo]rio/i.test(r)) continue
      const dimensao = /^total geral$/i.test(r) ? '' : r
      for (const [k, [j, fator]] of Object.entries(cols)) {
        const v = j >= 0 ? numero(c[j]) : null
        if (v !== null) out.push({ codigo: `FAT_${tipo}_${k}`, dimensao, ano, mes, valor: v * fator })
      }
    }
    return out
  }],
  // Memória de cálculo da população SNIS — anos no cabeçalho
  [/mem[óo]ria de c[áa]lculo popula/i, (_n, abas) => {
    const out = []
    for (const sheet of abas) {
      const rows = linhas(sheet)
      const cab = rows.find((c) => c.slice(1).some((v) => anoDe(v)))
      if (!cab) continue
      const agua = /[áa]gua/i.test(sheet.nome)
      for (const c of rows) {
        const r = rotulo(c[0])
        const codigo = /^g12a\b/i.test(r) ? 'POP_TOTAL'
          : /^ag001\b/i.test(r) ? 'AG001'
          : /^es001\b/i.test(r) ? 'ES001'
          : /^percentual/i.test(r) ? (agua ? 'IN055' : 'IN056')
          : null
        if (!codigo) continue
        cab.forEach((h, j) => {
          const ano = anoDe(h)
          const v = numero(c[j])
          if (ano && j > 0 && v !== null) out.push({ codigo, ano, mes: 0, valor: v })
        })
      }
    }
    return out
  }],
  // Populações projetadas (IBGE) — coluna "Distrito Federal", mensal
  [/popula[çc][õo]es projetadas/i, (_n, abas) => {
    const rows = linhas(abas[0])
    const cab = rows.find((c) => c.some((h) => /^distrito federal$/i.test(rotulo(h))))
    if (!cab) return []
    const j = cab.findIndex((h) => /^distrito federal$/i.test(rotulo(h)))
    const out = []
    for (const c of rows) {
      const d = dataBR(c[0])
      const v = numero(c[j])
      if (d && v !== null) out.push({ codigo: 'POP_DF_IBGE', ano: d.ano, mes: d.mes, valor: Math.round(v) })
    }
    return out
  }],
  // Arrecadação AAAA — 1ª aba: "Arrecadação Total" e as parcelas logo abaixo (até a 1ª linha vazia)
  [/^arrecada[çc][ãa]o (\d{4})/i, (nome, abas) => {
    const ano = +nome.match(/(\d{4})/)[1]
    const rows = abas[0]?.linhas ?? []
    const i0 = rows.findIndex(([, c]) => /^arrecada[çc][ãa]o total$/i.test(rotulo(c[0])))
    const out = []
    for (let i = Math.max(i0, 0); i0 >= 0 && i < rows.length; i++) {
      const [n, c] = rows[i]
      const r = rotulo(c[0])
      if (!r || (i > i0 && n !== rows[i - 1][0] + 1)) break
      for (let m = 1; m <= 12; m++) {
        const v = numero(c[m])
        if (v !== null) out.push({ codigo: 'ARRECADACAO', dimensao: i === i0 ? '' : r, ano, mes: m, valor: v })
      }
    }
    return out
  }],
  // Investimentos 2020 a 2022 — uma aba por ano: total e grupos 1.x
  [/^investimentos/i, (_n, abas) => {
    const out = []
    for (const sheet of abas) {
      const ano = Number(sheet.nome)
      if (!(ano > 2000)) continue
      for (const c of linhas(sheet)) {
        const r = rotulo(c[0])
        let dimensao = null
        if (/^1\s*-\s*investimentos totais/i.test(r)) dimensao = ''
        else {
          const g = r.match(/^1\.(\d)\s*-\s*(.+)$/)
          if (g) dimensao = g[2].trim()
        }
        if (dimensao === null) continue
        for (let m = 1; m <= 12; m++) {
          const v = numero(c[m])
          if (v !== null) out.push({ codigo: 'INVESTIMENTOS', dimensao, ano, mes: m, valor: v })
        }
      }
    }
    return out
  }],
  // Métricas Acertar (FN) — aba "FN 028" resume FN017/015/016/019/022 e o resultado (FN028);
  // FN014/021/027/037: última linha de totais (sem rótulo) da aba.
  [/m[ée]tricas acertar/i, (_n, abas) => {
    const out = []
    const anosCab = (rows) => {
      const cab = rows.find((c) => [1, 2, 3].every((j) => anoDe(c[j])))
      return cab ? [1, 2, 3].map((j) => anoDe(cab[j])) : null
    }
    const push = (codigo, anos, c) =>
      anos.forEach((ano, i) => {
        const v = numero(c[i + 1])
        if (v !== null) out.push({ codigo, ano, mes: 0, valor: Math.abs(v) })
      })
    const resumo = linhas(aba(abas, /^fn ?028$/i))
    const anos = anosCab(resumo)
    if (anos) {
      const MAPA = [[/fn ?017/i, 'FN017'], [/fn ?015/i, 'FN015'], [/fn ?016/i, 'FN016'], [/deprecia/i, 'FN019'], [/fn ?022/i, 'FN022']]
      let ultimo = null
      for (const c of resumo) {
        const r = rotulo(c[0])
        const hit = MAPA.find(([re]) => re.test(r))
        if (hit) push(hit[1], anos, c)
        else if (!r && [1, 2, 3].every((j) => typeof c[j] === 'number') && !anoDe(c[1])) ultimo = c
      }
      if (ultimo) push('FN028', anos, ultimo)
    }
    for (const codigo of ['FN014', 'FN021', 'FN027', 'FN037']) {
      const rows = linhas(aba(abas, new RegExp(`^fn ?${codigo.slice(2)}$`, 'i')))
      const anosAba = anosCab(rows)
      if (!anosAba) continue
      // linhas de total sem rótulo; ignora o cabeçalho e as linhas de conferência (diferença ≈ 0)
      const totais = rows.filter((c) => !rotulo(c[0]) && [1, 2, 3].every((j) => typeof c[j] === 'number') &&
        !anoDe(c[1]) && [1, 2, 3].some((j) => Math.abs(c[j]) > 1))
      if (totais.length) push(codigo, anosAba, totais[totais.length - 1])
    }
    return out
  }],
  // Extensão de rede por RA (relatorioTipoAgua/Esgoto_AAAAMM) — m → km
  [/^relatoriotipo(agua|esgoto)_(\d{4})\d\d/i, (nome, abas) => {
    const m = nome.match(/^relatoriotipo(agua|esgoto)_(\d{4})/i)
    const codigo = /agua/i.test(m[1]) ? 'AG005' : 'ES004'
    const ano = +m[2]
    const rows = linhas(abas[0])
    const out = []
    let soma = 0
    let total = null
    for (const c of rows.slice(1)) {
      const r = rotulo(c[0])
      const v = numero(c[c.length - 1])
      if (!r || v === null) continue
      if (/^total/i.test(r)) total = v
      else {
        soma += v
        out.push({ codigo, dimensao: r, ano, mes: 0, valor: v / 1000 })
      }
    }
    out.push({ codigo, dimensao: '', ano, mes: 0, valor: (total ?? soma) / 1000 })
    return out
  }],
  // Ligações AAAA — bloco final com os códigos SNIS (AG002 … ES009) quando existe
  [/^liga[çc][õo]es (\d{4})/i, (nome, abas) => {
    const ano = +nome.match(/(\d{4})/)[1]
    const out = []
    for (const c of linhas(abas[0])) {
      c.forEach((v, j) => {
        const codigo = rotulo(v)
        const n = numero(c[j + 1])
        if (/^(AG|ES)\d{3}$/.test(codigo) && SERIE_CODIGOS.has(codigo) && n !== null) {
          out.push({ codigo, ano, mes: 0, valor: n })
        }
      })
    }
    return out
  }],
  // Extravasamentos — base de ordens de serviço: total mensal e total anual por RA
  [/extravasamento/i, (_n, abas) => {
    const base = aba(abas, /base de dados/i)
    const rows = linhas(base)
    const cab = rows[0] ?? []
    const jAno = cab.findIndex((h) => /^ano$/i.test(rotulo(h)))
    const jMes = cab.findIndex((h) => /^m[êe]s$/i.test(rotulo(h)))
    const jRa = cab.findIndex((h) => /^regiaoadmin/i.test(rotulo(h)))
    if (jAno < 0 || jMes < 0) return []
    const porMes = new Map()
    const porRa = new Map()
    for (const c of rows.slice(1)) {
      const ano = numero(c[jAno])
      const mes = mesDe(c[jMes])
      if (!ano || !mes) continue
      const km = `${ano}|${mes}`
      porMes.set(km, (porMes.get(km) ?? 0) + 1)
      const ra = jRa >= 0 ? rotulo(c[jRa]) : ''
      if (ra) porRa.set(`${ano}|${ra}`, (porRa.get(`${ano}|${ra}`) ?? 0) + 1)
    }
    const out = []
    for (const [k, v] of porMes) {
      const [ano, mes] = k.split('|').map(Number)
      out.push({ codigo: 'EXTRAV', ano, mes, valor: v })
    }
    for (const [k, v] of porRa) {
      const [ano, ra] = k.split('|')
      out.push({ codigo: 'EXTRAV', dimensao: ra, ano: +ano, mes: 0, valor: v })
    }
    return out
  }],
]

function extrairSeries(nome, abas) {
  const ext = EXTRATORES.find(([re]) => re.test(nome))
  if (!ext) return []
  return ext[1](nome, abas)
    .filter((v) => SERIE_CODIGOS.has(v.codigo) && Number.isFinite(v.valor) && v.ano >= 1990 && v.ano <= 2100)
    .map((v) => ({ dimensao: '', ...v }))
}

// ---------------------------------------------------------------------------
// Análise: agrupa as cópias pelo conteúdo
// ---------------------------------------------------------------------------

async function analisar(itens) {
  const porSha = new Map() // sha256 dos bytes → { chave, tamanho }
  const grupos = new Map() // hash_conteudo → { itens, rep, tipo, pdf }
  const silenciar = console.warn
  for (const [i, it] of itens.entries()) {
    const buf = it.ler()
    it.sha256 = sha256(buf)
    it.tamanho = buf.length
    let chave = porSha.get(it.sha256)
    if (!chave) {
      let pdf = null
      if (ehPlanilha(it.ext)) {
        chave = `planilha:${sha256(JSON.stringify(lerPlanilha(buf).map((s) => [s.nome, s.linhas])))}`
      } else if (it.ext === 'pdf') {
        console.warn = () => {} // pdf.js avisa sobre fontes; irrelevante aqui
        try {
          pdf = await lerPdf(buf)
        } finally {
          console.warn = silenciar
        }
        const norm = normalizarTexto(pdf.texto)
        chave = norm.length >= 200 ? `pdf:${sha256(norm)}` : `bytes:${it.sha256}`
      } else {
        chave = `bytes:${it.sha256}`
      }
      porSha.set(it.sha256, chave)
      if (!grupos.has(chave)) grupos.set(chave, { chave, itens: [], pdf })
    }
    grupos.get(chave).itens.push(it)
    if ((i + 1) % 50 === 0) console.log(`  … ${i + 1}/${itens.length} arquivos lidos`)
  }
  const usos = new Map()
  for (const g of grupos.values()) {
    g.nome = nomeCanonico(g.itens)
    usos.set(g.nome.toLowerCase(), (usos.get(g.nome.toLowerCase()) ?? 0) + 1)
  }
  for (const g of grupos.values()) {
    if (usos.get(g.nome.toLowerCase()) > 1) g.nome = nomeCanonico(g.itens, false)
    g.rep = g.itens.find((it) => !it.zip) ?? g.itens[0]
    g.ext = extname(g.nome).slice(1).toLowerCase() || g.rep.ext
    g.meta = classificar(g.nome)
    if (!g.meta.anos.length && !g.meta.semAnos && g.pdf) g.meta.anos = anosDoTexto(g.pdf.texto)
  }
  return [...grupos.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }))
}

// ---------------------------------------------------------------------------
// Gravação
// ---------------------------------------------------------------------------

async function tx(c, fn) {
  await c.query('BEGIN')
  try {
    const r = await fn()
    await c.query('COMMIT')
    return r
  } catch (e) {
    await c.query('ROLLBACK')
    throw e
  }
}

async function gravarDocumento(c, g, processos) {
  const buf = g.rep.ler()
  const meta = g.meta
  const processoId = meta.processo ? (processos.get(meta.processo) ?? null) : null
  const campos = [g.nome, g.ext, MIME[g.ext] ?? 'application/octet-stream', meta.categoria, processoId, meta.anos, meta.mes, meta.indicadores]

  const existe = await c.query(`SELECT id FROM ${S}.documento WHERE hash_conteudo = $1`, [g.chave])
  if (existe.rowCount) {
    const id = existe.rows[0].id
    await c.query(
      `UPDATE ${S}.documento SET nome = $2, extensao = $3, mime_type = $4, categoria = $5, processo_id = $6,
              anos = $7, mes = $8, indicadores = $9 WHERE id = $1`,
      [id, ...campos],
    )
    return { id, novo: false, armazenado: 0 }
  }

  const gz = gzipSync(buf, { level: 9 })
  const usarGz = gz.length < buf.length * 0.9
  const dados = usarGz ? gz : buf
  return tx(c, async () => {
    // as partes vão para uma tabela temporária e o conteúdo entra de uma vez: concatenar com UPDATE
    // deixaria uma versão morta do valor inteiro a cada parte (o banco dobraria de tamanho)
    await c.query('CREATE TEMP TABLE _partes (n int PRIMARY KEY, dados bytea NOT NULL) ON COMMIT DROP')
    for (let off = 0, n = 0; off < dados.length; off += PARTE_BYTES, n++) {
      await c.query('INSERT INTO _partes (n, dados) VALUES ($1, $2)', [n, dados.subarray(off, off + PARTE_BYTES)])
    }
    const id = (
      await c.query(
        `INSERT INTO ${S}.documento
           (hash_conteudo, sha256, nome, extensao, mime_type, categoria, processo_id, anos, mes, indicadores,
            paginas, tamanho_bytes, compressao, texto, conteudo)
         SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14, string_agg(dados, ''::bytea ORDER BY n) FROM _partes
         RETURNING id`,
        [g.chave, g.rep.sha256, ...campos, g.pdf?.paginas ?? null, buf.length, usarGz ? 'gzip' : null, g.pdf?.texto || null],
      )
    ).rows[0].id
    if (ehPlanilha(g.ext)) await gravarAbas(c, id, g.abas ?? lerPlanilha(buf))
    return { id, novo: true, armazenado: dados.length }
  })
}

async function gravarAbas(c, documentoId, abas) {
  for (const [ordem, s] of abas.entries()) {
    const abaId = (
      await c.query(
        `INSERT INTO ${S}.planilha_aba (documento_id, ordem, nome, linhas, colunas) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
        [documentoId, ordem, s.nome, s.linhas.length, s.colunas],
      )
    ).rows[0].id
    const blocos = []
    for (let i = 0; i < s.linhas.length; i += LINHAS_POR_BLOCO) blocos.push(JSON.stringify(s.linhas.slice(i, i + LINHAS_POR_BLOCO)))
    for (let i = 0; i < blocos.length; i += 25) {
      const lote = blocos.slice(i, i + 25)
      await c.query(
        `INSERT INTO ${S}.planilha_bloco (aba_id, bloco, linhas)
         SELECT $1, t.b, t.l::jsonb FROM unnest($2::int[], $3::text[]) AS t(b, l)`,
        [abaId, lote.map((_, k) => i + k), lote],
      )
    }
  }
}

async function gravarOrigens(c, documentoId, itens) {
  await c.query(
    `INSERT INTO ${S}.documento_origem (documento_id, pasta, caminho, zip, sha256, tamanho_bytes)
     SELECT $1, t.pasta, t.caminho, t.zip, t.sha, t.tam
       FROM unnest($2::text[], $3::text[], $4::text[], $5::text[], $6::bigint[]) AS t(pasta, caminho, zip, sha, tam)
     ON CONFLICT (caminho) DO UPDATE SET documento_id = EXCLUDED.documento_id, pasta = EXCLUDED.pasta,
       zip = EXCLUDED.zip, sha256 = EXCLUDED.sha256, tamanho_bytes = EXCLUDED.tamanho_bytes`,
    [documentoId, itens.map((i) => i.pasta), itens.map((i) => i.caminho), itens.map((i) => i.zip), itens.map((i) => i.sha256), itens.map((i) => i.tamanho)],
  )
}

async function gravarSeries(c, valores) {
  await c.query(
    `INSERT INTO ${S}.serie (codigo, nome, grupo, unidade, agregacao, ordem)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::smallint[])
     ON CONFLICT (codigo) DO UPDATE SET nome = EXCLUDED.nome, grupo = EXCLUDED.grupo, unidade = EXCLUDED.unidade,
       agregacao = EXCLUDED.agregacao, ordem = EXCLUDED.ordem`,
    [0, 1, 2, 3, 4].map((k) => SERIES.map((s) => s[k])).concat([SERIES.map((_, i) => i)]),
  )
  for (let i = 0; i < valores.length; i += 2000) {
    const lote = valores.slice(i, i + 2000)
    await c.query(
      `INSERT INTO ${S}.serie_valor (codigo, dimensao, ano, mes, valor, documento_id)
       SELECT * FROM unnest($1::text[], $2::text[], $3::smallint[], $4::smallint[], $5::numeric[], $6::int[])
       ON CONFLICT (codigo, dimensao, ano, mes) DO UPDATE SET valor = EXCLUDED.valor, documento_id = EXCLUDED.documento_id`,
      [lote.map((v) => v.codigo), lote.map((v) => v.dimensao), lote.map((v) => v.ano), lote.map((v) => v.mes),
        lote.map((v) => v.valor), lote.map((v) => v.documento_id ?? null)],
    )
  }
}

/** Mesma chave vinda de dois documentos (ex.: AG002 mensal e o bloco SNIS de Ligações): fica a primeira. */
function semRepetidas(valores) {
  const vistos = new Set()
  return valores.filter((v) => {
    const k = `${v.codigo}|${v.dimensao}|${v.ano}|${v.mes}`
    if (vistos.has(k)) return false
    vistos.add(k)
    return true
  })
}

// ---------------------------------------------------------------------------

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`

async function main() {
  console.log(`📂 Lendo ${RAIZ}`)
  const { pastas, itens, zips } = coletarItens(RAIZ)
  console.log(`   ${pastas.join(', ')} — ${itens.length} arquivos (${zips.length} .zip abertos)`)
  const grupos = await analisar(itens)

  // séries: planilhas com extrator (anos do documento = anos dos dados, se o nome não diz)
  const valores = []
  for (const g of grupos) {
    if (!ehPlanilha(g.ext) || !EXTRATORES.some(([re]) => re.test(g.nome))) continue
    g.abas = lerPlanilha(g.rep.ler())
    g.series = extrairSeries(g.nome, g.abas)
    valores.push(...g.series.map((v) => ({ ...v, grupo: g })))
    if (!g.meta.anos.length && !g.meta.semAnos) {
      g.meta.anos = [...new Set(g.series.map((v) => v.ano))].filter((a) => a >= 2015 && a <= 2030).sort()
    }
  }

  const soltos = itens.filter((i) => !i.zip).length
  const bytesOrig = itens.filter((i) => !i.zip).reduce((s, i) => s + i.tamanho, 0)
  const bytesUnicos = grupos.reduce((s, g) => s + g.rep.tamanho, 0)
  console.log('\n📊 Análise')
  console.log(`   arquivos soltos: ${soltos} (${mb(bytesOrig)}) · dentro de .zip: ${itens.length - soltos}`)
  console.log(`   documentos únicos: ${grupos.length} (${mb(bytesUnicos)}) · cópias descartadas: ${itens.length - grupos.length}`)
  console.log(`   séries: ${new Set(valores.map((v) => v.codigo)).size} códigos, ${valores.length} valores`)
  for (const z of zips) console.log(`   zip ${z.caminho}: ${z.arquivos} arquivo(s)`)

  if (SIMULAR) {
    console.log('\n📄 Documentos')
    for (const g of grupos) {
      const s = g.series?.length ? ` · ${g.series.length} valores` : ''
      console.log(`   [${g.itens.length}x] ${g.nome} — ${g.meta.categoria} · ${g.meta.processo ?? '—'} · ${g.meta.anos.join('/') || 's/ ano'}${g.meta.mes ? ` mês ${g.meta.mes}` : ''} · ${g.meta.indicadores.join(',') || '—'}${s}`)
    }
    const porCodigo = new Map()
    for (const v of semRepetidas(valores)) {
      if (v.dimensao) continue
      const k = v.codigo
      if (!porCodigo.has(k)) porCodigo.set(k, new Map())
      const anos = porCodigo.get(k)
      const ag = SERIES.find((s) => s[0] === k)[4]
      const cur = anos.get(v.ano) ?? { mes0: null, soma: 0, ultimo: [0, 0] }
      if (v.mes === 0) cur.mes0 = v.valor
      else {
        cur.soma += v.valor
        if (v.mes >= cur.ultimo[0]) cur.ultimo = [v.mes, v.valor]
      }
      cur.ag = ag
      anos.set(v.ano, cur)
    }
    console.log('\n📈 Séries (valor anual, anos 2020–2022)')
    for (const [k, anos] of porCodigo) {
      const txt = [2020, 2021, 2022].map((a) => {
        const x = anos.get(a)
        if (!x) return `${a}: —`
        const v = x.mes0 ?? (x.ag === 'soma' ? x.soma : x.ultimo[1])
        return `${a}: ${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`
      })
      console.log(`   ${k.padEnd(20)} ${txt.join('   ')}`)
    }
    console.log('\n(simulação — nada foi gravado)')
    return
  }

  const c = await getAcertarPool().connect()
  try {
    const processos = new Map((await c.query(`SELECT id, nome FROM ${S}.processo`)).rows.map((r) => [r.nome, r.id]))
    let novos = 0
    let armazenado = 0
    console.log('\n💾 Gravando')
    for (const [i, g] of grupos.entries()) {
      const r = await gravarDocumento(c, g, processos)
      await gravarOrigens(c, r.id, g.itens)
      g.id = r.id
      if (r.novo) {
        novos++
        armazenado += r.armazenado
        console.log(`   + ${g.nome} (${mb(g.rep.tamanho)}${r.armazenado < g.rep.tamanho ? ` → ${mb(r.armazenado)}` : ''})`)
      }
      if ((i + 1) % 25 === 0) console.log(`   … ${i + 1}/${grupos.length}`)
    }
    const unicos = semRepetidas(valores.map((v) => ({ ...v, documento_id: v.grupo.id })))
    await gravarSeries(c, unicos)

    const tot = (await c.query(
      `SELECT (SELECT count(*) FROM ${S}.documento)::int AS documentos,
              (SELECT count(*) FROM ${S}.documento_origem)::int AS origens,
              (SELECT count(*) FROM ${S}.planilha_aba)::int AS abas,
              (SELECT count(*) FROM ${S}.serie_valor)::int AS valores,
              pg_size_pretty(pg_database_size(current_database())) AS banco`,
    )).rows[0]
    console.log(`\n✅ ${novos} documento(s) novo(s) (${mb(armazenado)} gravados), ${grupos.length - novos} já existiam.`)
    console.table(tot)
  } finally {
    c.release()
  }
}

main()
  .catch((e) => {
    console.error('✗ Importação falhou:', e)
    process.exitCode = 1
  })
  .finally(() => closeAcertarPool())
