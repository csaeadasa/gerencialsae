// Importa as exportações CSV da plataforma original para uma auditoria:
//   avaliacao_confianca_exatidao_*.csv       → indicadores + avaliações (AC/AE/nota)
//   auditoria_solicitacao_de_informacao_*.csv → solicitações (várias por CT, na ordem do arquivo)
//   impressao_dashboard_atributo_*.csv        → atributos de cada CT (Atendido / Parcialmente / …)
//   dash_ct_detalhado_*.csv                   → catálogo dos CTs (tipo, objetivo, dados vinculados, riscos)
//
//   npm run acertar:importar:auditoria -- server/acertar/seed/data/auditoria-2020 --simular   # só confere e mostra o resumo
//   npm run acertar:importar:auditoria -- server/acertar/seed/data/auditoria-2020             # grava no banco
//
// A auditoria é identificada pelas colunas dos próprios arquivos (agência, município, prestadora, ano)
// e precisa existir. Idempotente: upsert por chave (sigla / CT+ordem / CT+nº do atributo), nada é apagado.
// (A linha de comando fica em scripts/acertar/importar-auditoria.ts; aqui só a leitura e a gravação.)
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ACERTAR_SCHEMA } from '../db.js'
import { codigo, normalize, statusAtributo, statusEntrega, bool } from '../lib/validate.js'
import { recalcularAuditoria, recalcularTodas } from '../lib/recalculo.js'
import { ctsAuditorIndependente } from '../../../src/modules/acertar/lib/metodologia.js'

const S = ACERTAR_SCHEMA

const ARQUIVOS = {
  avaliacoes: /avaliacao_confianca|avaliacoes/i,
  solicitacoes: /solicitacao_de_informacao|solicitacoes/i,
  atributos: /dashboard_atributo|atributos/i,
  controles: /ct_detalhado|ct-detalhado/i,
}

const GRUPO_POR_PREFIXO = { AG: 'Água', ES: 'Esgoto', FN: 'Financeiro', QD: 'Qualidade' }

// ---------- leitura ----------

// Parte dos textos vem com UTF-8 decodificado como Windows-1252 e regravado ("ELÃ‰TRICA", "QUÃ\u008dMICOS").
// Cada par "Ã/Â + caractere" volta aos dois bytes originais e é decodificado de novo.
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'
const byteCp1252 = (ch) => {
  const i = CP1252.indexOf(ch)
  if (i >= 0) return 0x80 + i
  const n = ch.charCodeAt(0)
  return n >= 0xa0 && n <= 0xbf ? n : null
}
export function corrigirMojibake(s) {
  return s
    .replace(/([ÂÃ])([\s\S])/g, (par, lead, ch) => {
      const b = byteCp1252(ch)
      return b === null ? par : Buffer.from([lead.charCodeAt(0), b]).toString('utf8')
    })
    .replace(/[\u0080-\u009f]/g, '') // controles soltos que sobram na origem ("MUNICÍ\u008dPIO")
}

/** CSV com ";" — campos entre aspas podem ter ";", quebras de linha e aspas dobradas. */
export function lerCsv(texto) {
  const linhas = []
  let linha = []
  let campo = ''
  let aspas = false
  const t = texto.replace(/^﻿/, '')
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (aspas) {
      if (ch === '"' && t[i + 1] === '"') {
        campo += '"'
        i++
      } else if (ch === '"') aspas = false
      else campo += ch
    } else if (ch === '"' && campo === '') aspas = true
    else if (ch === ';') {
      linha.push(campo)
      campo = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && t[i + 1] === '\n') i++
      linha.push(campo)
      if (linha.some((c) => c.trim() !== '')) linhas.push(linha)
      linha = []
      campo = ''
    } else campo += ch
  }
  linha.push(campo)
  if (linha.some((c) => c.trim() !== '')) linhas.push(linha)
  return linhas.map((l) => l.map((c) => corrigirMojibake(c.replace(/\r\n?/g, '\n'))))
}

/** Linhas → objetos pelo cabeçalho (normalizado); a coluna vazia do ";" final é descartada. */
function objetos(linhas) {
  const [cab, ...resto] = linhas
  const nomes = cab.map((c) => normalize(c))
  return resto.map((l) => Object.fromEntries(nomes.map((n, i) => [n, l[i] ?? '']).filter(([n]) => n)))
}

const limpo = (s) => {
  const t = String(s ?? '').replace(/[ \t]+\n/g, '\n').trim()
  return t === '' ? null : t
}
const numOuNull = (s) => {
  const t = String(s ?? '').trim().replace('%', '').replace(',', '.')
  return t === '' || t === '-' || t === 'undefined' || t === 'null' ? null : Number(t)
}
const lista = (s) => String(s ?? '').split(',').map((x) => codigo(x)).filter(Boolean)

export function lerPasta(pasta) {
  const nomes = readdirSync(pasta).filter((f) => f.toLowerCase().endsWith('.csv'))
  const ler = (tipo) => {
    const achados = nomes.filter((f) => ARQUIVOS[tipo].test(f)).sort()
    if (achados.length > 1) throw new Error(`Mais de um arquivo de ${tipo} em ${pasta}: ${achados.join(', ')}`)
    return achados.length ? lerCsv(readFileSync(join(pasta, achados[0]), 'utf8')) : null
  }

  const out = { auditoria: null, indicadores: [], avaliacoes: [], solicitacoes: [], atributos: [], controles: [] }
  const definirAuditoria = (agencia, municipio, prestadora, ano, origem) => {
    const a = { agencia: agencia.trim(), municipio: municipio.trim(), prestadora: prestadora.trim(), ano: Number(ano) }
    if (!out.auditoria) out.auditoria = a
    else if (JSON.stringify(out.auditoria) !== JSON.stringify(a)) {
      throw new Error(`Arquivo de ${origem} é de outra auditoria: ${JSON.stringify(a)}`)
    }
  }

  const av = ler('avaliacoes')
  if (av) {
    // 1ª linha: "Avaliação de confiança e exatidão;<agência>;<município>;<prestadora>;<ano>"
    const [, agencia, municipio, prestadora, ano] = av[0]
    definirAuditoria(agencia, municipio, prestadora, ano, 'avaliações')
    for (const r of objetos(av.slice(1))) {
      const sigla = codigo(r.sigla)
      if (!sigla) continue
      out.indicadores.push({ sigla, descricao: r.descricao.trim().replace(/\s+/g, ' '), grupo: GRUPO_POR_PREFIXO[sigla.slice(0, 2)] ?? null })
      out.avaliacoes.push({
        sigla,
        percentual: numOuNull(r['percentual de confianca']),
        ac: numOuNull(r['ac ( avaliacao de confianca )']),
        ae: numOuNull(r['ae ( avaliacao de exatidao )']),
        nota: numOuNull(r['nota final de certificacao']),
      })
    }
  }

  const so = ler('solicitacoes')
  if (so) {
    const porCt = new Map()
    for (const r of objetos(so)) {
      definirAuditoria(r['agencia reguladora'], r.municipio, r.prestadora, r.ano, 'solicitações')
      const ct = codigo(r['teste de controle'])
      const ordem = (porCt.get(ct) ?? 0) + 1
      porCt.set(ct, ordem)
      out.solicitacoes.push({
        ct,
        ordem,
        processo: limpo(r.processo),
        solicitacao: limpo(r['solicitacao de informacao']),
        inexistente: bool(r['inexistente?'], 'Inexistente?'),
        observacao: limpo(r.observacao),
        status: statusEntrega(r.status) ?? 'Pendente',
      })
    }
  }

  const at = ler('atributos')
  if (at) {
    for (const r of objetos(at)) {
      definirAuditoria(r['agencia reguladora'], r.municipio, r.prestadora, r.ano, 'atributos')
      const m = /^\s*atributo\s*(\d+)\s*:\s*([\s\S]*)$/i.exec(r.atributo)
      if (!m) throw new Error(`Atributo sem número em ${r.ct}: "${r.atributo}"`)
      out.atributos.push({
        ct: codigo(r.ct),
        numero: Number(m[1]),
        processo: limpo(r.processo),
        descricao: m[2].trim().replace(/\s+/g, ' '),
        status: statusAtributo(r.status),
      })
    }
  }

  const ct = ler('controles')
  if (ct) {
    for (const r of objetos(ct)) {
      const riscos = limpo(r['quantitativo - fatores de risco'])
      out.controles.push({
        ct: codigo(r['teste controle']),
        tipo: limpo(r['caracterizacao - tipo de ct'])?.toUpperCase() ?? null,
        objetivo: limpo(r['caracterizacao - obejtivo'])?.replace(/[\s/]+$/, '').replace(/\s+/g, ' ') ?? null,
        processo: limpo(r['caracterizacao - processo']),
        dados_vinculados: lista(r['quantitativo - dados vinculados']),
        fatores_risco: riscos ? riscos.split(/,\s*(?=F\d+\s*-)/).map((x) => x.trim().replace(/\s+/g, ' ')) : [],
        // totais da plataforma original — só para conferência com o que é derivado aqui
        conferencia: {
          atributos: numOuNull(r['quantitativo - atributos']),
          solicitacoes: numOuNull(r['quantitativo - solicitacao de informacoes']),
          status: [
            ['Implementado', r['status - implementado']],
            ['Parcialmente implementado', r['status - parcialmente implementado']],
            ['Não implementado', r['status - nao implementado']],
            ['Não aplicável', r['status - nao aplicaveis']],
            ['Em auditoria', r['status - em auditoria']],
          ].find(([, v]) => numOuNull(v) > 0)?.[0] ?? null,
        },
      })
    }
  }
  return out
}

// Mesma regra do GET /controles ("Não se aplica" é neutro).
function statusCt(lista) {
  if (!lista.length) return 'Em auditoria'
  if (lista.every((s) => s === 'Não se aplica')) return 'Não aplicável'
  if (lista.every((s) => s === 'Atendido' || s === 'Não se aplica')) return 'Implementado'
  if (lista.every((s) => s === 'Não Atendido' || s === 'Não se aplica')) return 'Não implementado'
  return 'Parcialmente implementado'
}

/** Diferenças entre os totais do Dash CT detalhado e o que foi importado. */
export function conferir(dados) {
  const avisos = []
  const contar = (arr) => arr.reduce((m, x) => m.set(x.ct, [...(m.get(x.ct) ?? []), x]), new Map())
  const atr = contar(dados.atributos)
  const sol = contar(dados.solicitacoes)
  for (const c of dados.controles) {
    const a = atr.get(c.ct) ?? []
    const s = sol.get(c.ct) ?? []
    const st = statusCt(a.map((x) => x.status))
    if (c.conferencia.atributos !== null && c.conferencia.atributos !== a.length) {
      avisos.push(`${c.ct}: ${c.conferencia.atributos} atributo(s) no dash, ${a.length} importado(s)`)
    }
    if (c.conferencia.solicitacoes !== null && c.conferencia.solicitacoes !== s.length) {
      avisos.push(`${c.ct}: ${c.conferencia.solicitacoes} solicitação(ões) no dash, ${s.length} importada(s)`)
    }
    if (c.conferencia.status && c.conferencia.status !== st) {
      avisos.push(`${c.ct}: status "${c.conferencia.status}" no dash, derivado "${st}"`)
    }
  }
  return avisos
}

// ---------- gravação ----------

/** Grava tudo numa transação já aberta em `c`. Retorna o resumo por tabela. */
export async function gravar(c, dados) {
  const { auditoria: a } = dados
  if (!a) throw new Error('Nenhum arquivo identifica a auditoria (agência/município/prestadora/ano)')
  const aud = await c.query(
    `SELECT au.id FROM ${S}.auditoria au
       JOIN ${S}.agencia_reguladora ar ON ar.id = au.agencia_id
       JOIN ${S}.municipio m ON m.id = au.municipio_id
       JOIN ${S}.prestadora p ON p.id = au.prestadora_id
      WHERE au.ano = $1
        AND (lower(ar.nome) = lower($2) OR lower(ar.sigla || ' - ' || ar.uf) = lower($2))
        AND lower(m.nome) = lower($3)
        AND (lower(p.nome) = lower($4) OR lower(p.sigla) = lower(split_part($4, ' - ', 1)))`,
    [a.ano, a.agencia, a.municipio, a.prestadora],
  )
  if (aud.rowCount !== 1) {
    throw new Error(`Auditoria não encontrada (cadastre-a antes): ${a.agencia} / ${a.municipio} / ${a.prestadora} / ${a.ano}`)
  }
  const auditoriaId = aud.rows[0].id
  const resumo: Record<string, any> = { auditoria_id: auditoriaId }

  // processos (criados pelo nome se faltarem)
  const procs = new Map(
    (await c.query(`SELECT id, nome FROM ${S}.processo`)).rows.map((r) => [normalize(r.nome), r.id]),
  )
  const nomesProc = [...dados.solicitacoes, ...dados.atributos, ...dados.controles].map((x) => x.processo).filter(Boolean)
  for (const nome of new Set(nomesProc)) {
    if (procs.has(normalize(nome))) continue
    const r = await c.query(
      `INSERT INTO ${S}.processo (nome) VALUES ($1) ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`,
      [nome],
    )
    procs.set(normalize(nome), r.rows[0].id)
  }
  const procId = (nome) => (nome ? procs.get(normalize(nome)) : null) ?? null

  // indicadores + avaliações
  if (dados.indicadores.length) {
    await c.query(
      `INSERT INTO ${S}.indicador (sigla, descricao, grupo)
       SELECT * FROM unnest($1::text[], $2::text[], $3::text[])
       ON CONFLICT (sigla) DO UPDATE SET descricao = EXCLUDED.descricao,
                                         grupo = coalesce(${S}.indicador.grupo, EXCLUDED.grupo)`,
      [dados.indicadores.map((i) => i.sigla), dados.indicadores.map((i) => i.descricao), dados.indicadores.map((i) => i.grupo)],
    )
    // valores da plataforma entram como INFORMADOS; percentual efetivo, AC, AE e nota são recalculados
    // pela metodologia do Guia no fim da importação (a nota final do CSV é só conferência)
    const nivelOuNull = (v) => (v === 1 || v === 2 || v === 3 ? v : null)
    const r = await c.query(
      `INSERT INTO ${S}.avaliacao (auditoria_id, indicador_id, percentual_informado, ac_informado, ae_informado)
       SELECT $1, i.id, v.pct, v.ac, v.ae
         FROM unnest($2::text[], $3::numeric[], $4::int[], $5::int[]) AS v(sigla, pct, ac, ae)
         JOIN ${S}.indicador i ON i.sigla = v.sigla
       ON CONFLICT (auditoria_id, indicador_id)
       DO UPDATE SET percentual_informado = EXCLUDED.percentual_informado,
                     ac_informado = EXCLUDED.ac_informado, ae_informado = EXCLUDED.ae_informado`,
      [
        auditoriaId,
        dados.avaliacoes.map((x) => x.sigla),
        dados.avaliacoes.map((x) => x.percentual),
        dados.avaliacoes.map((x) => nivelOuNull(x.ac)),
        dados.avaliacoes.map((x) => nivelOuNull(x.ae)),
      ],
    )
    resumo.indicadores = dados.indicadores.length
    resumo.avaliacoes = r.rowCount
  }

  // solicitações: chave (CT, ordem) — a 1ª de cada CT atualiza a que já existia (e mantém os anexos)
  if (dados.solicitacoes.length) {
    const r = await c.query(
      `INSERT INTO ${S}.solicitacao_informacao
              (auditoria_id, ct, ordem, processo_id, solicitacao, inexistente, observacao, status)
       SELECT $1, * FROM unnest($2::text[], $3::int[], $4::int[], $5::text[], $6::boolean[], $7::text[], $8::text[])
       ON CONFLICT (auditoria_id, ct, ordem)
       DO UPDATE SET processo_id = EXCLUDED.processo_id, solicitacao = EXCLUDED.solicitacao,
                     inexistente = EXCLUDED.inexistente, observacao = EXCLUDED.observacao,
                     status = EXCLUDED.status, atualizado_em = now()`,
      [
        auditoriaId,
        dados.solicitacoes.map((s) => s.ct),
        dados.solicitacoes.map((s) => s.ordem),
        dados.solicitacoes.map((s) => procId(s.processo)),
        dados.solicitacoes.map((s) => s.solicitacao),
        dados.solicitacoes.map((s) => s.inexistente),
        dados.solicitacoes.map((s) => s.observacao),
        dados.solicitacoes.map((s) => s.status),
      ],
    )
    resumo.solicitacoes = r.rowCount
  }

  if (dados.atributos.length) {
    const r = await c.query(
      `INSERT INTO ${S}.atributo_ct (auditoria_id, ct, numero, processo_id, descricao, status)
       SELECT $1, * FROM unnest($2::text[], $3::int[], $4::int[], $5::text[], $6::text[])
       ON CONFLICT (auditoria_id, ct, numero)
       DO UPDATE SET processo_id = EXCLUDED.processo_id, descricao = EXCLUDED.descricao,
                     status = EXCLUDED.status, atualizado_em = now()`,
      [
        auditoriaId,
        dados.atributos.map((x) => x.ct),
        dados.atributos.map((x) => x.numero),
        dados.atributos.map((x) => procId(x.processo)),
        dados.atributos.map((x) => x.descricao),
        dados.atributos.map((x) => x.status),
      ],
    )
    resumo.atributos = r.rowCount
  }

  // catálogo: o processo vem do próprio dash ou, se vazio, dos atributos/solicitações do CT
  if (dados.controles.length) {
    const procDoCt = new Map()
    for (const x of [...dados.solicitacoes, ...dados.atributos]) if (x.processo) procDoCt.set(x.ct, x.processo)
    const r = await c.query(
      `INSERT INTO ${S}.controle_teste (versao, ct, tipo, objetivo, processo_id, dados_vinculados, fatores_risco, auditor_independente)
       SELECT 'ANTERIOR', v.ct, v.tipo, v.objetivo, v.processo_id,
              ARRAY(SELECT jsonb_array_elements_text(v.dados)), ARRAY(SELECT jsonb_array_elements_text(v.riscos)),
              v.ct = ANY($7::text[])
         FROM unnest($1::text[], $2::text[], $3::text[], $4::int[], $5::jsonb[], $6::jsonb[])
              AS v(ct, tipo, objetivo, processo_id, dados, riscos)
       ON CONFLICT (versao, ct)
       DO UPDATE SET tipo = EXCLUDED.tipo, objetivo = EXCLUDED.objetivo,
                     processo_id = coalesce(EXCLUDED.processo_id, ${S}.controle_teste.processo_id),
                     dados_vinculados = EXCLUDED.dados_vinculados, fatores_risco = EXCLUDED.fatores_risco,
                     auditor_independente = EXCLUDED.auditor_independente`,
      [
        dados.controles.map((x) => x.ct),
        dados.controles.map((x) => x.tipo),
        dados.controles.map((x) => x.objetivo),
        dados.controles.map((x) => procId(x.processo ?? procDoCt.get(x.ct))),
        dados.controles.map((x) => JSON.stringify(x.dados_vinculados)),
        dados.controles.map((x) => JSON.stringify(x.fatores_risco)),
        ctsAuditorIndependente('ANTERIOR'),
      ],
    )
    resumo.controles = r.rowCount
  }

  // as exportações da plataforma Acertar usam a numeração anterior dos CTs (120 CTs)
  if (dados.atributos.length || dados.controles.length) {
    await c.query(`UPDATE ${S}.auditoria SET versao_guia = 'ANTERIOR' WHERE id = $1`, [auditoriaId])
  }

  // certificação pela metodologia do Guia (o catálogo de CTs muda os vínculos de todas as auditorias)
  if (dados.controles.length) await recalcularTodas(c)
  else await recalcularAuditoria(c, auditoriaId)
  return resumo
}
