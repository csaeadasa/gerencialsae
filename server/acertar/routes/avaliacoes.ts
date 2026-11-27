// Avaliação de confiança e exatidão por informação do SNIS/SINISA (Guia, Etapas 3 a 5).
//
// O usuário define o ESCOPO (quais informações são certificadas) e, quando não há controles classificados ou
// testes registrados, os valores INFORMADOS (percentual de confiança e AE; AC só no legado sem percentual).
// Percentual efetivo, AC, AE e nota final são sempre calculados (lib/recalculo.ts) — nunca digitados.
import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound } from "../lib/http.js";
import {
  inserir, atualizar, inserirEmLote, atualizarEmLote, exigirAuditoria, listarDaAuditoria,
} from "../lib/sql.js";
import {
  lerImportacao, planejar, lerChave, tentar, resultado, carregarIndicadores,
} from "../lib/importar.js";
import { idParam, lerCorpo, optId, num, int, text, type Campos } from "../lib/validate.js";
import { recalcularAuditoria, SQL_NIVEL_CT, SQL_VERSAO_AUDITORIA, desvioDoTeste } from "../lib/recalculo.js";

const router = Router();

/** SELECT no formato `Avaliacao` do contrato. */
const SELECT = `
  SELECT av.id, av.indicador_id, i.sigla, i.descricao, i.grupo, i.equivalentes,
         av.percentual_confianca::float8 AS percentual,
         av.ac::int AS ac, av.ae::int AS ae, av.nota_final::int AS nota,
         av.desvio::float8 AS desvio,
         av.percentual_informado::float8 AS percentual_informado,
         av.ac_informado::int AS ac_informado, av.ae_informado::int AS ae_informado,
         coalesce(av.situacao_confianca, 'PENDENTE') AS situacao_confianca,
         coalesce(av.situacao_exatidao, 'PENDENTE') AS situacao_exatidao,
         coalesce(av.controles_total, 0)::int AS controles_total,
         coalesce(av.controles_avaliados, 0)::int AS controles_avaliados,
         coalesce(av.controles_pendentes, 0)::int AS controles_pendentes,
         coalesce(av.controles_na, 0)::int AS controles_na,
         (SELECT count(*)::int FROM ${T.teste_exatidao} te
           WHERE te.auditoria_id = av.auditoria_id AND te.indicador_id = av.indicador_id) AS testes
    FROM ${T.avaliacao} av
    JOIN ${T.indicador} i ON i.id = av.indicador_id`;

const buscar = async (db: Db, id: number) => (await db.query(`${SELECT} WHERE av.id = $1`, [id])).rows[0] ?? null;

/** Valores que o usuário pode informar (os calculados ficam nas colunas sem "_informado"). */
const VALORES: Campos = {
  percentual: {
    label: "Percentual de confiança",
    parse: (v) => num(v, "Percentual de confiança", { min: 0, max: 100 }),
    col: "percentual_informado",
  },
  ac: { label: "AC", parse: (v) => int(v, "AC", 1, 3), col: "ac_informado" },
  ae: { label: "AE", parse: (v) => int(v, "AE", 1, 3), col: "ae_informado" },
};
const CAMPOS: Campos = {
  indicador_id: { label: "Informação", parse: (v) => optId(v, "Informação"), required: true },
  ...VALORES,
};
const TIPOS = { percentual_informado: "numeric", ac_informado: "int", ae_informado: "int" };

router.get("/auditorias/:id/avaliacoes", wrap(async (req, res) => {
  res.json(await listarDaAuditoria(pool, `${SELECT} WHERE av.auditoria_id = $1 ORDER BY i.sigla, av.id`, idParam(req)));
}));

router.post("/auditorias/:id/avaliacoes", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS);
  const row = await tx(async (c) => {
    const id = await inserir(c, T.avaliacao, { auditoria_id: auditoriaId, ...dados });
    await recalcularAuditoria(c, auditoriaId);
    return buscar(c, id);
  });
  res.status(201).json(row);
}));

router.put("/avaliacoes/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  const row = await tx(async (c) => {
    if (!(await atualizar(c, T.avaliacao, id, dados))) throw notFound("Avaliação não encontrada");
    const aud = (await c.query(`SELECT auditoria_id FROM ${T.avaliacao} WHERE id = $1`, [id])).rows[0];
    await recalcularAuditoria(c, aud.auditoria_id);
    return buscar(c, id);
  });
  res.json(row);
}));

router.delete("/avaliacoes/:id", wrap(async (req, res) => {
  const id = idParam(req);
  await tx(async (c) => {
    const r = await c.query(`DELETE FROM ${T.avaliacao} WHERE id = $1 RETURNING auditoria_id, indicador_id`, [id]);
    if (!r.rowCount) throw notFound("Avaliação não encontrada");
    // os testes de exatidão pertencem à informação avaliada
    await c.query(`DELETE FROM ${T.teste_exatidao} WHERE auditoria_id = $1 AND indicador_id = $2`, [
      r.rows[0].auditoria_id,
      r.rows[0].indicador_id,
    ]);
  });
  res.status(204).end();
}));

/**
 * Detalhe de uma informação: controles vinculados (nível efetivo e de onde veio) e testes de exatidão —
 * a "memória de cálculo" da certificação.
 */
router.get("/avaliacoes/:id/detalhe", wrap(async (req, res) => {
  const id = idParam(req);
  const av = await buscar(pool, id);
  if (!av) throw notFound("Avaliação não encontrada");
  const { auditoria_id: auditoriaId } = (
    await pool.query(`SELECT auditoria_id FROM ${T.avaliacao} WHERE id = $1`, [id])
  ).rows[0];
  const [ctsR, testesR] = await Promise.all([
    pool.query(
      `WITH niv AS (${SQL_NIVEL_CT})
       SELECT niv.ct, niv.nivel, cat.tipo, cat.objetivo, pr.nome AS processo,
              cc.nivel AS nivel_classificado, cc.fonte,
              (SELECT count(*)::int FROM ${T.atributo_ct} a WHERE a.auditoria_id = $1 AND a.ct = niv.ct) AS atributos,
              ARRAY(SELECT unnest(niv.dados_vinculados) INTERSECT SELECT unnest($2::text[])) AS via
         FROM niv
         JOIN ${T.controle_teste} cat ON cat.ct = niv.ct AND cat.versao = ${SQL_VERSAO_AUDITORIA}
         LEFT JOIN ${T.processo} pr ON pr.id = cat.processo_id
         LEFT JOIN ${T.controle_classificacao} cc ON cc.auditoria_id = $1 AND cc.ct = niv.ct
        WHERE niv.dados_vinculados && $2::text[]
        ORDER BY niv.ct`,
      [auditoriaId, [av.sigla, ...(av.equivalentes ?? [])]],
    ),
    pool.query(
      `SELECT * FROM ${T.teste_exatidao} WHERE auditoria_id = $1 AND indicador_id = $2 ORDER BY ordem, id`,
      [auditoriaId, av.indicador_id],
    ),
  ]);
  res.json({
    avaliacao: av,
    controles: ctsR.rows.map((c) => ({
      ...c,
      origem: c.nivel_classificado ? "classificacao" : c.nivel ? "atributos" : null,
    })),
    testes: testesR.rows.map((t) => ({ ...t, desvio: desvioDoTeste(t) })),
  });
}));

// Chave: sigla da informação. Informação inexistente é criada se vier `descricao`.
// AC e nota final da planilha são ignorados: o sistema calcula pela metodologia.
router.post("/auditorias/:id/avaliacoes/import", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const { rows, modo } = lerImportacao(req.body);
  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const indicadores = await carregarIndicadores(c);
    const atuais = await c.query(`SELECT id, indicador_id FROM ${T.avaliacao} WHERE auditoria_id = $1`, [auditoriaId]);
    const porIndicador = new Map<number, number>(atuais.rows.map((a: any) => [a.indicador_id, a.id]));

    const plano = planejar(rows, modo, {
      chave: (row, erros, linha) => {
        const sigla = lerChave(
          row, "sigla", (v) => text(v, "Sigla", { max: 50, upper: true, oneLine: true }), "Sigla", erros, linha,
        );
        const descricao = tentar((v) => text(v, "Descrição", { max: 2000 }), row.descricao, erros, linha);
        if (!sigla) return null;
        return { chave: sigla, rotulo: `Informação "${sigla}"`, sigla, descricao, indicadorId: indicadores.get(sigla) };
      },
      campos: VALORES,
      existente: (k) => (k.indicadorId === undefined ? undefined : porIndicador.get(k.indicadorId)),
      validarNovo: (k, erros, linha) => {
        if (k.indicadorId !== undefined || k.descricao) return true;
        // descricao === undefined: erro de formato já registrado
        if (k.descricao !== undefined) {
          erros.add(linha, `Informação ${k.sigla} não cadastrada — preencha a descrição para cadastrá-la automaticamente`);
        }
        return false;
      },
    });

    // auto-cadastro das informações novas
    const criar = plano.novos.filter((n) => n.k.indicadorId === undefined);
    if (criar.length) {
      const novos = await c.query(
        `INSERT INTO ${T.indicador} (sigla, descricao)
         SELECT * FROM unnest($1::text[], $2::text[])
         ON CONFLICT (sigla) DO UPDATE SET sigla = EXCLUDED.sigla
         RETURNING id, sigla`,
        [criar.map((n) => n.k.sigla), criar.map((n) => n.k.descricao)],
      );
      const ids = new Map<string, number>(novos.rows.map((r: any) => [r.sigla, r.id]));
      for (const n of criar) n.k.indicadorId = ids.get(n.k.sigla);
    }

    const inseridos = await inserirEmLote(
      c, T.avaliacao, { indicador_id: "int", ...TIPOS },
      plano.novos.map((n) => ({ indicador_id: n.k.indicadorId, ...n.campos })),
      { auditoria_id: auditoriaId },
    );
    const atualizados = await atualizarEmLote(c, T.avaliacao, TIPOS, plano.atualizar);
    await recalcularAuditoria(c, auditoriaId);
    return resultado(inseridos.length, atualizados, plano.ignorados);
  });
  res.json(out);
}));

/** Recalcula a auditoria sob demanda (ex.: depois de mudanças no catálogo). */
router.post("/auditorias/:id/recalcular", wrap(async (req, res) => {
  const id = idParam(req);
  await exigirAuditoria(pool, id);
  await tx((c) => recalcularAuditoria(c, id));
  res.json({ ok: true });
}));

export default router;
