// Testes de controle (CT) da auditoria — Avaliação de Confiança (Guia, Etapa 3).
//
// Cada CT do catálogo vinculado às informações da auditoria recebe um nível de implementação (IM/PI/NI/NA):
//  - classificação explícita do auditor (controle_classificacao), com a fonte (teste da agência, parecer do
//    auditor independente, auditoria interna ou resultado congelado) e o papel de trabalho (amostra,
//    procedimentos, conclusão);
//  - sem classificação explícita, vale o resultado dos atributos (todos atendidos → IM; nenhum → NI; misto → PI;
//    "Não se aplica" é neutro).
// Toda alteração recalcula a certificação das informações da auditoria.
import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound, badRequest } from "../lib/http.js";
import { atualizar, exigirAuditoria, listarDaAuditoria } from "../lib/sql.js";
import {
  idParam, lerCorpo, statusAtributo, text, int, bool, optId, codigo, isPlainObject, FieldError, type Campos,
} from "../lib/validate.js";
import { recalcularAuditoria, SQL_NIVEL_CT, SQL_VERSAO_AUDITORIA } from "../lib/recalculo.js";
import {
  AMOSTRA_CONTROLE, FONTES_CLASSIFICACAO, NIVEIS_IMPLEMENTACAO, congelamentoValido, ANOS_VALIDADE_CONGELAMENTO,
} from "../../../src/modules/acertar/lib/metodologia.js";

const router = Router();

const STATUS_POR_NIVEL = `CASE x.nivel WHEN 'IM' THEN 'Implementado' WHEN 'PI' THEN 'Parcialmente implementado'
                                        WHEN 'NI' THEN 'Não implementado' WHEN 'NA' THEN 'Não aplicável'
                                        ELSE 'Em auditoria' END`;

/**
 * CTs da auditoria (formato `ControleTeste` do contrato): os que têm atributos, solicitações ou classificação
 * na auditoria e os do catálogo vinculados a alguma informação avaliada.
 */
const SELECT = `
  WITH niv AS (${SQL_NIVEL_CT}),
  siglas AS (
    -- siglas avaliadas + equivalentes do SNIS (informações do SINISA)
    SELECT unnest(array_append(i.equivalentes, i.sigla)) AS sigla
      FROM ${T.avaliacao} av JOIN ${T.indicador} i ON i.id = av.indicador_id WHERE av.auditoria_id = $1
  ),
  cts AS (
    SELECT ct FROM ${T.atributo_ct} WHERE auditoria_id = $1
    UNION SELECT ct FROM ${T.solicitacao_informacao} WHERE auditoria_id = $1
    UNION SELECT ct FROM ${T.controle_classificacao} WHERE auditoria_id = $1
    UNION SELECT cat.ct FROM ${T.controle_teste} cat
           WHERE cat.versao = ${SQL_VERSAO_AUDITORIA} AND cat.dados_vinculados && ARRAY(SELECT sigla FROM siglas)
  ),
  x AS (
    SELECT c.ct, coalesce(cc.nivel, niv.nivel, at.nivel_atributos) AS nivel, at.nivel_atributos
      FROM cts c
      LEFT JOIN niv ON niv.ct = c.ct
      LEFT JOIN ${T.controle_classificacao} cc ON cc.auditoria_id = $1 AND cc.ct = c.ct
      LEFT JOIN LATERAL (
        SELECT CASE WHEN count(*) = 0 THEN NULL
                    WHEN bool_and(status = 'Não se aplica') THEN 'NA'
                    WHEN bool_and(status IN ('Atendido', 'Não se aplica')) THEN 'IM'
                    WHEN bool_and(status IN ('Não Atendido', 'Não se aplica')) THEN 'NI'
                    ELSE 'PI' END AS nivel_atributos
          FROM ${T.atributo_ct} WHERE auditoria_id = $1 AND ct = c.ct) at ON true
  )
  SELECT x.ct, cat.tipo, cat.objetivo,
         coalesce(cat.dados_vinculados, '{}') AS dados_vinculados,
         coalesce(cat.fatores_risco, '{}') AS fatores_risco,
         coalesce(cat.auditor_independente, false) AS auditor_independente,
         cat.atividade, cat.criterios, cat.atributos AS atributos_catalogo,
         (cat.ct IS NOT NULL) AS no_catalogo,
         pr.id AS processo_id, pr.nome AS processo,
         so.total AS solicitacoes,
         ${STATUS_POR_NIVEL} AS status,
         x.nivel, x.nivel_atributos,
         CASE WHEN cc.nivel IS NOT NULL THEN 'classificacao' WHEN x.nivel_atributos IS NOT NULL THEN 'atributos' END AS origem,
         CASE WHEN cc.id IS NULL THEN NULL ELSE json_build_object(
           'nivel', cc.nivel, 'fonte', cc.fonte, 'origem_auditoria_id', cc.origem_auditoria_id,
           'origem_ano', ao.ano, 'periodicidade', cc.periodicidade, 'populacao', cc.populacao,
           'amostra', cc.amostra, 'segunda_amostra', cc.segunda_amostra, 'desvios', cc.desvios,
           'procedimentos', cc.procedimentos, 'conclusao', cc.conclusao,
           'atualizado_em', to_char(cc.atualizado_em, 'DD/MM/YYYY HH24:MI')) END AS classificacao,
         at.atributos
    FROM x
    LEFT JOIN ${T.controle_teste} cat ON cat.ct = x.ct AND cat.versao = ${SQL_VERSAO_AUDITORIA}
    LEFT JOIN ${T.controle_classificacao} cc ON cc.auditoria_id = $1 AND cc.ct = x.ct
    LEFT JOIN ${T.auditoria} ao ON ao.id = cc.origem_auditoria_id
    CROSS JOIN LATERAL (
      SELECT min(processo_id) AS processo_id,
             coalesce(json_agg(json_build_object(
               'id', id, 'numero', numero, 'descricao', descricao, 'status', status,
               'atualizado_em', to_char(atualizado_em, 'DD/MM/YYYY HH24:MI'))
               ORDER BY numero) FILTER (WHERE id IS NOT NULL), '[]'::json) AS atributos
        FROM ${T.atributo_ct} WHERE auditoria_id = $1 AND ct = x.ct) at
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS total, min(processo_id) AS processo_id
        FROM ${T.solicitacao_informacao} WHERE auditoria_id = $1 AND ct = x.ct) so
    LEFT JOIN ${T.processo} pr ON pr.id = coalesce(at.processo_id, cat.processo_id, so.processo_id)
   ORDER BY x.ct`;

router.get("/auditorias/:id/controles", wrap(async (req, res) => {
  res.json(await listarDaAuditoria(pool, SELECT, idParam(req)));
}));

async function buscarControle(db: Db, auditoriaId: number, ct: string) {
  const r = await db.query(`SELECT * FROM (${SELECT}) z WHERE z.ct = $2`, [auditoriaId, ct]);
  return r.rows[0] ?? null;
}

// ---------- atributos ----------

const CAMPOS_ATRIBUTO: Campos = { status: { label: "Status", parse: (v) => statusAtributo(v), required: true } };

router.put("/atributos/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS_ATRIBUTO);
  const row = await tx(async (c) => {
    if (!(await atualizar(c, T.atributo_ct, id, dados, ["atualizado_em = now()"]))) {
      throw notFound("Atributo não encontrado");
    }
    const r = await c.query(
      `SELECT id, auditoria_id, numero, descricao, status, to_char(atualizado_em, 'DD/MM/YYYY HH24:MI') AS atualizado_em
         FROM ${T.atributo_ct} WHERE id = $1`,
      [id],
    );
    await recalcularAuditoria(c, r.rows[0].auditoria_id);
    const { auditoria_id: _a, ...atributo } = r.rows[0];
    return atributo;
  });
  res.json(row);
}));

// ---------- classificação do controle (papel de trabalho) ----------

const NIVEIS = NIVEIS_IMPLEMENTACAO.map((n) => n.value) as string[];
const FONTES = FONTES_CLASSIFICACAO.map((f) => f.value) as string[];
const PERIODICIDADES = AMOSTRA_CONTROLE.map((a) => a.periodicidade);

const escolha = (lista: string[], label: string) => (v: unknown) => {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim();
  if (!lista.includes(s)) throw new FieldError(`${label} inválido: use ${lista.join(", ")}`);
  return s;
};

const CAMPOS_CLASSIFICACAO: Campos = {
  nivel: { label: "Nível de implementação", parse: escolha(NIVEIS, "Nível de implementação") },
  fonte: { label: "Fonte", parse: escolha(FONTES, "Fonte"), notNull: true, default: "TESTE" },
  origem_auditoria_id: { label: "Auditoria de origem", parse: (v) => optId(v, "Auditoria de origem") },
  periodicidade: { label: "Periodicidade", parse: escolha(PERIODICIDADES, "Periodicidade") },
  populacao: { label: "População", parse: (v) => int(v, "População", 0) },
  amostra: { label: "Amostra", parse: (v) => int(v, "Amostra", 0) },
  segunda_amostra: { label: "Segunda amostra", parse: (v) => bool(v, "Segunda amostra"), notNull: true, default: false },
  desvios: { label: "Desvios na amostra", parse: (v) => int(v, "Desvios na amostra", 0) },
  procedimentos: { label: "Procedimentos executados", parse: (v) => text(v, "Procedimentos executados", { max: 20000 }) },
  conclusao: { label: "Conclusão", parse: (v) => text(v, "Conclusão", { max: 20000 }) },
};

const ctParam = (v: unknown): string => {
  const ct = codigo(v);
  if (!/^CT\d{2,4}$/.test(ct)) throw badRequest("Código de CT inválido (ex.: CT001)");
  return ct;
};

/** Cria ou atualiza a classificação do CT na auditoria (PUT parcial). */
router.put("/auditorias/:id/controles/:ct", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const ct = ctParam(req.params.ct);
  const dados = lerCorpo(req.body, CAMPOS_CLASSIFICACAO, { parcial: true });
  if (dados.fonte === "CONGELADO" && !dados.origem_auditoria_id) {
    throw badRequest("Informe a auditoria de origem do resultado congelado");
  }
  if (dados.fonte && dados.fonte !== "CONGELADO") dados.origem_auditoria_id = null;
  const row = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const cols = Object.keys(dados);
    await c.query(
      `INSERT INTO ${T.controle_classificacao} (auditoria_id, ct${cols.map((x) => `, ${x}`).join("")})
       VALUES ($1, $2${cols.map((_, i) => `, $${i + 3}`).join("")})
       ON CONFLICT (auditoria_id, ct) DO UPDATE SET
         ${[...cols.map((x) => `${x} = EXCLUDED.${x}`), "atualizado_em = now()"].join(", ")}`,
      [auditoriaId, ct, ...cols.map((x) => dados[x])],
    );
    await recalcularAuditoria(c, auditoriaId);
    return buscarControle(c, auditoriaId, ct);
  });
  res.json(row);
}));

/** Remove a classificação explícita: o CT volta a valer pelo resultado dos atributos. */
router.delete("/auditorias/:id/controles/:ct", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const ct = ctParam(req.params.ct);
  const row = await tx(async (c) => {
    await c.query(`DELETE FROM ${T.controle_classificacao} WHERE auditoria_id = $1 AND ct = $2`, [auditoriaId, ct]);
    await recalcularAuditoria(c, auditoriaId);
    return buscarControle(c, auditoriaId, ct);
  });
  res.json(row);
}));

/**
 * Parecer do auditor independente sobre as demonstrações financeiras (Guia, Etapa 3): os CTs elegíveis passam a
 * IM (sem ressalvas). Com ressalvas, os CTs informados em `impactados` (processos/informações afetados na opinião
 * do auditor) ficam NI e os demais elegíveis IM. Também marca a auditoria como "DF auditadas".
 */
router.post("/auditorias/:id/controles/auditor-independente", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  if (!isPlainObject(req.body)) throw badRequest("Corpo da requisição inválido (esperado um objeto JSON)");
  const ressalvas = req.body.com_ressalvas === true;
  const impactados: string[] = Array.isArray(req.body.impactados) ? req.body.impactados.map((x: unknown) => ctParam(x)) : [];
  if (ressalvas && !impactados.length) {
    throw badRequest("Com ressalvas, informe os CTs dos processos/informações impactados (ficam NI)");
  }
  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    // elegíveis pela lista do Guia, na numeração do catálogo da auditoria
    const elegiveis: string[] = (
      await c.query(
        `SELECT ct FROM ${T.controle_teste} WHERE versao = ${SQL_VERSAO_AUDITORIA} AND auditor_independente ORDER BY ct`,
        [auditoriaId],
      )
    ).rows.map((r) => r.ct);
    if (!elegiveis.length) throw badRequest("O catálogo desta auditoria não tem controles elegíveis ao parecer do auditor independente");
    const fora = impactados.filter((ct) => !elegiveis.includes(ct));
    if (fora.length) throw badRequest(`CTs não elegíveis ao parecer do auditor independente: ${fora.join(", ")}`);
    const r = await c.query(
      `INSERT INTO ${T.controle_classificacao} (auditoria_id, ct, nivel, fonte, origem_auditoria_id)
       SELECT $1, v.ct, CASE WHEN v.ct = ANY($3::text[]) THEN 'NI' ELSE 'IM' END, 'AUDITOR_INDEPENDENTE', NULL
         FROM unnest($2::text[]) AS v(ct)
       ON CONFLICT (auditoria_id, ct) DO UPDATE
          SET nivel = EXCLUDED.nivel, fonte = EXCLUDED.fonte, origem_auditoria_id = NULL, atualizado_em = now()`,
      [auditoriaId, elegiveis, impactados],
    );
    await c.query(
      `UPDATE ${T.auditoria} SET df_auditadas = true, parecer_com_ressalvas = $2 WHERE id = $1`,
      [auditoriaId, ressalvas],
    );
    await recalcularAuditoria(c, auditoriaId);
    return { classificados: r.rowCount ?? 0, nao_implementados: impactados.length };
  });
  res.json(out);
}));

/**
 * Congelamento (Guia, "Aplicação periódica dos testes de controle"): replica o nível de confiança dos CTs de
 * uma auditoria anterior do MESMO prestador/município/agência, dentro da validade de 3 anos. `cts` restringe
 * aos controles informados (os demais podem ser reavaliados).
 */
router.post("/auditorias/:id/controles/congelar", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  if (!isPlainObject(req.body)) throw badRequest("Corpo da requisição inválido (esperado um objeto JSON)");
  let origemId: number | null;
  try {
    origemId = optId(req.body.origem_auditoria_id, "Auditoria de origem");
  } catch (e) {
    if (e instanceof FieldError) throw badRequest(e.message);
    throw e;
  }
  if (!origemId) throw badRequest("Informe a auditoria de origem");
  if (origemId === auditoriaId) throw badRequest("A auditoria de origem deve ser outra");
  const somente = Array.isArray(req.body.cts) && req.body.cts.length ? req.body.cts.map((x: unknown) => ctParam(x)) : null;

  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const auds = (
      await c.query(
        `SELECT id, ano, agencia_id, municipio_id, prestadora_id, versao_guia FROM ${T.auditoria} WHERE id = ANY($1::int[])`,
        [[auditoriaId, origemId]],
      )
    ).rows;
    const destino = auds.find((a) => a.id === auditoriaId);
    const origem = auds.find((a) => a.id === origemId);
    if (!origem) throw badRequest("Auditoria de origem não encontrada");
    if (origem.agencia_id !== destino.agencia_id || origem.municipio_id !== destino.municipio_id || origem.prestadora_id !== destino.prestadora_id) {
      throw badRequest("O congelamento só vale para o mesmo prestador, município e agência");
    }
    if (origem.versao_guia !== destino.versao_guia) {
      throw badRequest(
        "As auditorias usam numerações de CT diferentes (Guia 2023 × numeração anterior da plataforma): reclassifique os controles",
      );
    }
    if (!congelamentoValido(origem.ano, destino.ano)) {
      throw badRequest(
        `Resultado de ${origem.ano} não pode ser congelado para ${destino.ano}: vale para o próprio ano e os ${ANOS_VALIDADE_CONGELAMENTO - 1} seguintes`,
      );
    }
    const niveis = (await c.query(SQL_NIVEL_CT, [origemId])).rows.filter(
      (x) => x.nivel && (!somente || somente.includes(x.ct)),
    );
    if (!niveis.length) throw badRequest("A auditoria de origem não tem controles classificados para replicar");
    const r = await c.query(
      `INSERT INTO ${T.controle_classificacao} (auditoria_id, ct, nivel, fonte, origem_auditoria_id)
       SELECT $1, v.ct, v.nivel, 'CONGELADO', $2 FROM unnest($3::text[], $4::text[]) AS v(ct, nivel)
       ON CONFLICT (auditoria_id, ct) DO UPDATE
          SET nivel = EXCLUDED.nivel, fonte = 'CONGELADO', origem_auditoria_id = EXCLUDED.origem_auditoria_id,
              atualizado_em = now()`,
      [auditoriaId, origemId, niveis.map((x) => x.ct), niveis.map((x) => x.nivel)],
    );
    await recalcularAuditoria(c, auditoriaId);
    return { congelados: r.rowCount ?? 0, origem_ano: origem.ano };
  });
  res.json(out);
}));

export default router;
