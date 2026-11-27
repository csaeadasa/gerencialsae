// Recalcula a certificação das informações de uma auditoria pela metodologia do Guia (Etapas 3 a 5).
//
// Fonte única das regras: src/modules/acertar/lib/metodologia.ts (o mesmo módulo usado pelas telas).
// As colunas percentual_confianca, ac, ae e nota_final da avaliação são SEMPRE calculadas aqui, a partir de:
//   - classificação de cada controle vinculado à informação (controle_classificacao; sem classificação
//     explícita vale o resultado dos atributos do CT);
//   - testes substantivos de exatidão (teste_exatidao);
//   - valores informados/importados (percentual_informado, ac_informado, ae_informado), usados só quando não
//     há controles classificados ou testes registrados;
//   - metodologia e faixas de exatidão da auditoria.
// Deve ser chamado depois de qualquer alteração nesses dados (as rotas fazem isso).
import { T, type Db } from "../db.js";
import {
  avaliarInformacao,
  desvioPercentual,
  type Metodologia,
  type NivelImplementacao,
  type ResultadoTeste,
} from "../../../src/modules/acertar/lib/metodologia.js";

/** Versão do catálogo de CTs da auditoria $1 (numeração do Guia 2023 ou a anterior, da plataforma). */
export const SQL_VERSAO_AUDITORIA = `(SELECT versao_guia FROM ${T.auditoria} WHERE id = $1)`;

/**
 * Nível efetivo de cada CT do catálogo (na versão da auditoria): classificação explícita do auditor ou, sem
 * ela, o resultado dos atributos ("Não se aplica" é neutro; todos N/A → NA). NULL = CT ainda em auditoria.
 */
export const SQL_NIVEL_CT = `
  WITH attr AS (
    SELECT ct,
           CASE WHEN bool_and(status = 'Não se aplica') THEN 'NA'
                WHEN bool_and(status IN ('Atendido', 'Não se aplica')) THEN 'IM'
                WHEN bool_and(status IN ('Não Atendido', 'Não se aplica')) THEN 'NI'
                ELSE 'PI' END AS nivel
      FROM ${T.atributo_ct} WHERE auditoria_id = $1 GROUP BY ct)
  SELECT cat.ct, cat.dados_vinculados, coalesce(cc.nivel, attr.nivel) AS nivel
    FROM ${T.controle_teste} cat
    LEFT JOIN ${T.controle_classificacao} cc ON cc.auditoria_id = $1 AND cc.ct = cat.ct
    LEFT JOIN attr ON attr.ct = cat.ct
   WHERE cat.versao = ${SQL_VERSAO_AUDITORIA}`;

const num = (v: unknown): number | null => (v === null || v === undefined ? null : Number(v));

/** Desvio de um teste: calculado pelos valores declarado × apurado ou, sem eles, o % informado. */
export function desvioDoTeste(t: { valor_declarado: unknown; valor_apurado: unknown; desvio_informado: unknown }): number | null {
  return desvioPercentual(num(t.valor_declarado), num(t.valor_apurado)) ?? num(t.desvio_informado);
}

export async function recalcularAuditoria(db: Db, auditoriaId: number): Promise<void> {
  const aud = (
    await db.query(
      `SELECT metodologia, exatidao_alto_max::float8 AS alto, exatidao_medio_max::float8 AS medio
         FROM ${T.auditoria} WHERE id = $1`,
      [auditoriaId],
    )
  ).rows[0];
  if (!aud) return;
  // (a versão do catálogo é lida dentro de SQL_NIVEL_CT)

  // consultas em sequência: `db` pode ser um cliente de transação
  const cts = (await db.query(SQL_NIVEL_CT, [auditoriaId])).rows;
  const avs = (
    await db.query(
      `SELECT av.id, av.indicador_id, i.sigla, i.equivalentes, av.percentual_informado::float8 AS percentual_informado,
              av.ac_informado, av.ae_informado
         FROM ${T.avaliacao} av JOIN ${T.indicador} i ON i.id = av.indicador_id
        WHERE av.auditoria_id = $1`,
      [auditoriaId],
    )
  ).rows;
  if (!avs.length) return;
  const tss = (
    await db.query(
      `SELECT indicador_id, executado, valor_declarado, valor_apurado, desvio_informado
         FROM ${T.teste_exatidao} WHERE auditoria_id = $1 ORDER BY indicador_id, ordem, id`,
      [auditoriaId],
    )
  ).rows;

  // CTs por sigla; uma informação do SINISA usa também os CTs das informações do SNIS equivalentes (De-Para)
  const nivelDoCt = new Map<string, NivelImplementacao | null>();
  const ctsPorSigla = new Map<string, Set<string>>();
  for (const c of cts) {
    nivelDoCt.set(c.ct, (c.nivel ?? null) as NivelImplementacao | null);
    for (const sigla of (c.dados_vinculados ?? []) as string[]) {
      if (!ctsPorSigla.has(sigla)) ctsPorSigla.set(sigla, new Set());
      ctsPorSigla.get(sigla)!.add(c.ct);
    }
  }
  const controlesDe = (sigla: string, equivalentes: string[] | null): (NivelImplementacao | null)[] => {
    const set = new Set<string>();
    for (const s of [sigla, ...(equivalentes ?? [])]) for (const ct of ctsPorSigla.get(s) ?? []) set.add(ct);
    return [...set].map((ct) => nivelDoCt.get(ct) ?? null);
  };
  const testesPorIndicador = new Map<number, ResultadoTeste[]>();
  for (const t of tss) {
    const lista = testesPorIndicador.get(t.indicador_id) ?? [];
    lista.push({ executado: t.executado, desvio: t.executado ? desvioDoTeste(t) : null });
    testesPorIndicador.set(t.indicador_id, lista);
  }

  const metodologia = aud.metodologia as Metodologia;
  const faixas = { altoMax: aud.alto, medioMax: aud.medio };
  const linhas = avs.map((a) => {
    const r = avaliarInformacao({
      controles: controlesDe(a.sigla, a.equivalentes),
      percentualInformado: a.percentual_informado,
      acInformado: a.ac_informado,
      testes: testesPorIndicador.get(a.indicador_id) ?? [],
      aeInformado: a.ae_informado,
      metodologia,
      faixas,
    });
    return {
      id: a.id,
      pct: r.percentual === null ? null : Math.round(r.percentual * 100) / 100,
      ac: r.ac,
      ae: r.ae,
      nota: r.nota,
      desvio: r.desvio === null ? null : Math.round(r.desvio * 10000) / 10000,
      sc: r.situacaoConfianca,
      se: r.situacaoExatidao,
      total: r.controles.total,
      avaliados: r.controles.avaliados,
      pendentes: r.controles.pendentes,
      na: r.controles.naoAplicaveis,
    };
  });

  const col = <K extends keyof (typeof linhas)[number]>(k: K) => linhas.map((l) => l[k]);
  await db.query(
    `UPDATE ${T.avaliacao} AS av
        SET percentual_confianca = v.pct, ac = v.ac, ae = v.ae, nota_final = v.nota, desvio = v.desvio,
            situacao_confianca = v.sc, situacao_exatidao = v.se,
            controles_total = v.total, controles_avaliados = v.avaliados,
            controles_pendentes = v.pendentes, controles_na = v.na, recalculado_em = now()
       FROM unnest($1::int[], $2::numeric[], $3::smallint[], $4::smallint[], $5::smallint[], $6::numeric[],
                   $7::text[], $8::text[], $9::smallint[], $10::smallint[], $11::smallint[], $12::smallint[])
            AS v(id, pct, ac, ae, nota, desvio, sc, se, total, avaliados, pendentes, na)
      WHERE av.id = v.id`,
    [
      col("id"), col("pct"), col("ac"), col("ae"), col("nota"), col("desvio"),
      col("sc"), col("se"), col("total"), col("avaliados"), col("pendentes"), col("na"),
    ],
  );
}

/** Recalcula todas as auditorias (usado pela migration e por mudanças no catálogo). */
export async function recalcularTodas(db: Db): Promise<number> {
  const ids = (await db.query(`SELECT id FROM ${T.auditoria} ORDER BY id`)).rows.map((r) => r.id as number);
  for (const id of ids) await recalcularAuditoria(db, id);
  return ids.length;
}

/** Recalcula as auditorias que avaliam o indicador (ex.: depois de mudar a sigla no cadastro). */
export async function recalcularPorIndicador(db: Db, indicadorId: number): Promise<void> {
  const ids = (
    await db.query(`SELECT DISTINCT auditoria_id FROM ${T.avaliacao} WHERE indicador_id = $1`, [indicadorId])
  ).rows.map((r) => r.auditoria_id as number);
  for (const id of ids) await recalcularAuditoria(db, id);
}
