// Seed idempotente do módulo Acertar. Usa upserts (ON CONFLICT) — pode rodar várias vezes.
// Auditoria 2020: indicadores, avaliações, solicitações, atributos e catálogo de CTs vêm das exportações
// CSV da plataforma original (data/auditoria-2020). Evidências e autodiagnóstico foram transcritos
// LITERALMENTE dos prints ("…" = texto cortado na borda do print).
// Tabelas sempre qualificadas com o schema: o pooler do Neon (PgBouncer) não mantém `SET search_path`.
//
// Diferente do projeto Acertar original, este seed NÃO cria usuários com senha: no Gerencial SAE o
// acesso é pela sessão do próprio sistema (os usuários do módulo são registrados sob demanda).
import type { PoolClient } from "pg";
import { ACERTAR_SCHEMA } from "../db.js";
import { lerPasta, gravar } from "./importar-auditoria.js";
import { metodologiaPadrao } from "../../../src/modules/acertar/lib/metodologia.js";

const S = ACERTAR_SCHEMA;

const PROCESSOS = [
  "Financeira", "Monitoramento do Consumo de Energia", "Contábil", "Operacional",
  "Manutenção do Cadastro de Redes", "Recursos Humanos", "Ativos e Investimentos",
  "Suprimentos / Compras", "Manutenção da Rede de Esgoto",
  "Monitoramento dos Índices de Atendimento", "Controle da Qualidade da Água",
  "Tributário / Fiscal", "Comercial",
];

// valores medidos nas barras do print do Dash Autodiagnóstico
const AUTODIAG: Record<string, number> = {
  Financeira: 1, "Monitoramento do Consumo de Energia": 6, "Contábil": 13,
  Operacional: 34, "Manutenção do Cadastro de Redes": 8, "Recursos Humanos": 15,
  "Ativos e Investimentos": 19, "Suprimentos / Compras": 17,
  "Manutenção da Rede de Esgoto": 5, "Monitoramento dos Índices de Atendimento": 5,
  "Controle da Qualidade da Água": 7, "Tributário / Fiscal": 4, "Comercial": 29,
};

const EVIDENCIAS: [ts: string, dado: string, evidencia: string, observacao: string, status: string][] = [
  ["TS01", "FN002",
    "Memória de cálculo do prestador contendo todas as métricas necessárias para apuração do dado FN002, utilizado no período auditado, incluindo os documentos de suporte extraídos dos sistemas e necessários para a consolidação, entre eles: balancete de composição, balancete gerencial, etc. Caso exista parecer de auditoria externa independente, encaminhá-lo.",
    "Especificação da Fonte de Dados: Movimento contábil (Conta 31.0100.0000.0000.000) em 31/12, menos movimento contabil de água exportada (Conta 31.0105.0000.0000.000) em 31/12",
    "Dados entregues"],
  ["TS02", "AG011",
    "Memória de cálculo do prestador contendo todas as métricas necessárias para apuração do dado AG011, utilizado no período auditado, incluindo os documentos de suporte extraídos dos sistemas e necessários para a consolidação, entre eles: histogramas de faturamento, estrutura tarifária vigente no período de auditoria, balancete gerencial, base de faturamento do serviço de abastecimento de água do período auditado detalhado por ligação/ economia, etc.",
    "Conforme disposto no Guia de Auditoria, o TS02 \"somente deverá ser realizado se o prestador NÃO possuir um parecer emitido por auditor independente\". Desta forma, encaminhamos os relatórios emitidos por auditor independente sobre as demonstrações contábeis da Companhia.",
    "Dados entregues"],
  ["TS03", "AG011",
    "Encaminhar a listagem das contas faturadas, em formato de tabela, contendo o seu detalhamento (número da fatura, referência, volume consumido de água, volume faturado e valores discriminados) no período auditado.",
    "Conforme disposto no Guia de Auditoria, o TS03 \"somente deverá ser realizado se o prestador NÃO possuir um parecer emitido por auditor independente\". Desta forma, encaminhamos os relatórios emitidos por auditor independente sobre as demonstrações…",
    "Dados entregues"],
];

const AUDITORIAS: [iniciadaEm: string, ano: number, status: string][] = [
  ["18/08/2023", 2020, "Em execução"],
  ["04/01/2024", 2021, "Em execução"],
  ["04/01/2024", 2022, "Em execução"],
  ["22/12/2025", 2023, "Em execução"],
];

function brDateToISO(d: string): string {
  const [dd, mm, yyyy] = d.split("/");
  return `${yyyy}-${mm}-${dd}`;
}

const TABELAS_RESUMO = [
  "auditoria", "avaliacao", "solicitacao_informacao", "evidencia_substantiva", "autodiagnostico",
  "atributo_ct", "controle_teste", "processo", "indicador",
];

/**
 * Popula referências (ADASA, Brasília, CAESB, processos), as auditorias 2020–2023 e os dados completos
 * da auditoria 2020. `c` é um cliente dedicado; `pastaCsv2020` é a pasta com as 4 exportações CSV.
 * Retorna a contagem de linhas por tabela.
 */
export async function seedAcertar(c: PoolClient, pastaCsv2020: string): Promise<Record<string, number>> {
  // ---- referência ----
  const agencia = (
    await c.query(
      `INSERT INTO ${S}.agencia_reguladora (sigla, nome, uf) VALUES ('ADASA','ADASA - DF','DF')
       ON CONFLICT (sigla, uf) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`,
    )
  ).rows[0].id;
  const municipio = (
    await c.query(
      `INSERT INTO ${S}.municipio (nome, uf) VALUES ('Brasília','DF')
       ON CONFLICT (nome, uf) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`,
    )
  ).rows[0].id;
  const prestadora = (
    await c.query(
      `INSERT INTO ${S}.prestadora (sigla, nome)
       VALUES ('CAESB','CAESB - Companhia de Saneamento Ambiental do Distrito Federal')
       ON CONFLICT (sigla) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`,
    )
  ).rows[0].id;

  const procMap: Record<string, number> = {};
  for (const nome of PROCESSOS) {
    const r = await c.query(
      `INSERT INTO ${S}.processo (nome) VALUES ($1)
       ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome RETURNING id`,
      [nome],
    );
    procMap[nome] = r.rows[0].id;
  }

  // ---- auditorias ----
  const audMap: Record<number, number> = {};
  for (const [dataBr, ano, status] of AUDITORIAS) {
    const r = await c.query(
      `INSERT INTO ${S}.auditoria (agencia_id, municipio_id, prestadora_id, ano, status, iniciada_em, metodologia)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (agencia_id, municipio_id, prestadora_id, ano)
       DO UPDATE SET status = EXCLUDED.status, iniciada_em = EXCLUDED.iniciada_em RETURNING id`,
      [agencia, municipio, prestadora, ano, status, brDateToISO(dataBr), metodologiaPadrao(ano)],
    );
    audMap[ano] = r.rows[0].id;
  }
  const aud2020 = audMap[2020];

  // ---- auditoria 2020: exportações CSV da plataforma original ----
  await c.query("BEGIN");
  try {
    const importado = await gravar(c, lerPasta(pastaCsv2020));
    if (importado.auditoria_id !== aud2020) throw new Error("CSVs de 2020 apontam para outra auditoria");
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw e;
  }

  const indMap: Record<string, number> = Object.fromEntries(
    (await c.query(`SELECT sigla, id FROM ${S}.indicador`)).rows.map((r: any) => [r.sigla, r.id]),
  );

  // ---- evidências (TS) ----
  for (const [ts, dado, evid, obs, status] of EVIDENCIAS) {
    await c.query(
      `INSERT INTO ${S}.evidencia_substantiva (auditoria_id, indicador_id, ts, evidencia, observacao, status)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (auditoria_id, ts)
       DO UPDATE SET evidencia = EXCLUDED.evidencia, observacao = EXCLUDED.observacao,
                     status = EXCLUDED.status`,
      [aud2020, indMap[dado] ?? null, ts, evid, obs, status],
    );
  }

  // ---- autodiagnóstico ----
  for (const [nome, qtd] of Object.entries(AUTODIAG)) {
    await c.query(
      `INSERT INTO ${S}.autodiagnostico (auditoria_id, processo_id, quantidade)
       VALUES ($1,$2,$3)
       ON CONFLICT (auditoria_id, processo_id) DO UPDATE SET quantidade = EXCLUDED.quantidade`,
      [aud2020, procMap[nome], qtd],
    );
  }

  // resumo
  const counts: Record<string, number> = {};
  for (const t of TABELAS_RESUMO) {
    counts[t] = (await c.query(`SELECT count(*)::int AS n FROM ${S}.${t}`)).rows[0].n;
  }
  return counts;
}
