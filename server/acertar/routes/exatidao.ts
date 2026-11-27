// Testes substantivos de exatidão (Guia, Etapa 4): um ou mais testes por informação avaliada, na ordem do
// fluxo de execução (Figura 15). Cada teste registra o valor declarado ao SNIS/SINISA e o valor apurado (ou o
// % de desvio apurado direto, ex.: em amostras), se pôde ser executado e o plano de amostragem (Figuras 13/14).
// Toda alteração recalcula a certificação das informações da auditoria.
import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound, badRequest } from "../lib/http.js";
import { atualizar, exigirAuditoria, listarDaAuditoria } from "../lib/sql.js";
import { idParam, lerCorpo, optId, num, int, bool, text, type Campos } from "../lib/validate.js";
import { recalcularAuditoria, desvioDoTeste } from "../lib/recalculo.js";

const router = Router();

const SELECT = `
  SELECT te.id, te.indicador_id, i.sigla, i.descricao AS informacao, te.ordem, te.ts, te.procedimento, te.executado,
         te.valor_declarado::float8 AS valor_declarado, te.valor_apurado::float8 AS valor_apurado,
         te.desvio_informado::float8 AS desvio_informado,
         te.benchmark, te.benchmark_valor::float8 AS benchmark_valor, te.populacao::float8 AS populacao,
         te.amostra, te.segunda_amostra, te.observacao,
         to_char(te.atualizado_em, 'DD/MM/YYYY HH24:MI') AS atualizado_em,
         av.ac::int AS ac
    FROM ${T.teste_exatidao} te
    JOIN ${T.indicador} i ON i.id = te.indicador_id
    LEFT JOIN ${T.avaliacao} av ON av.auditoria_id = te.auditoria_id AND av.indicador_id = te.indicador_id`;

const comDesvio = (t: any) => (t ? { ...t, desvio: t.executado ? desvioDoTeste(t) : null } : t);

const buscar = async (db: Db, id: number) => comDesvio((await db.query(`${SELECT} WHERE te.id = $1`, [id])).rows[0] ?? null);

const CAMPOS: Campos = {
  indicador_id: { label: "Informação", parse: (v) => optId(v, "Informação"), required: true },
  ordem: { label: "Ordem", parse: (v) => int(v, "Ordem", 1, 99), notNull: true, default: 1 },
  ts: { label: "Teste (TS)", parse: (v) => text(v, "Teste (TS)", { max: 30, upper: true, oneLine: true }) },
  procedimento: { label: "Procedimento", parse: (v) => text(v, "Procedimento", { max: 20000 }) },
  executado: { label: "Executado", parse: (v) => bool(v, "Executado"), notNull: true, default: true },
  valor_declarado: { label: "Valor declarado", parse: (v) => num(v, "Valor declarado") },
  valor_apurado: { label: "Valor apurado", parse: (v) => num(v, "Valor apurado") },
  desvio_informado: { label: "Desvio (%)", parse: (v) => num(v, "Desvio (%)", { min: 0, max: 99999 }) },
  benchmark: { label: "Benchmark", parse: (v) => text(v, "Benchmark", { max: 200, oneLine: true }) },
  benchmark_valor: { label: "Valor do benchmark", parse: (v) => num(v, "Valor do benchmark", { min: 0 }) },
  populacao: { label: "População", parse: (v) => num(v, "População", { min: 0 }) },
  amostra: { label: "Amostra", parse: (v) => int(v, "Amostra", 0) },
  segunda_amostra: { label: "Segunda amostra", parse: (v) => bool(v, "Segunda amostra"), notNull: true, default: false },
  observacao: { label: "Observação", parse: (v) => text(v, "Observação", { max: 20000 }) },
};

/** A informação precisa estar no escopo da auditoria e ter exatidão avaliável. */
async function validarInformacao(db: Db, auditoriaId: number, indicadorId: number) {
  const r = await db.query(
    `SELECT a.metodologia, av.id AS avaliacao_id, av.ac FROM ${T.auditoria} a
       LEFT JOIN ${T.avaliacao} av ON av.auditoria_id = a.id AND av.indicador_id = $2
      WHERE a.id = $1`,
    [auditoriaId, indicadorId],
  );
  const x = r.rows[0];
  if (!x) throw notFound("Auditoria não encontrada");
  if (x.metodologia === "TRANSICAO_SINISA") {
    throw badRequest("Auditoria na metodologia de transição SNIS → SINISA: a exatidão não é avaliada neste ciclo");
  }
  if (x.avaliacao_id === null) throw badRequest("Inclua a informação na Avaliação AC + AE antes de registrar testes de exatidão");
  if (x.ac === 1) {
    throw badRequest("Informação com confiança baixa (1): pelo Guia, a exatidão não é avaliada");
  }
}

function validarValores(d: Record<string, any>) {
  if (d.executado === false) return;
  const temValores = d.valor_declarado !== null && d.valor_declarado !== undefined && d.valor_apurado !== null && d.valor_apurado !== undefined;
  const parcial = (d.valor_declarado ?? null) !== null || (d.valor_apurado ?? null) !== null;
  if (parcial && !temValores) throw badRequest("Informe o valor declarado E o valor apurado (ou só o desvio %)");
}

/** Testes substantivos do Guia (Anexo IX) aplicáveis a uma informação (ou às equivalentes do SNIS). */
router.get("/auditorias/:id/catalogo-ts/:indicadorId", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const indicadorId = idParam(req, "indicadorId");
  await exigirAuditoria(pool, auditoriaId);
  const ind = (await pool.query(`SELECT sigla, equivalentes FROM ${T.indicador} WHERE id = $1`, [indicadorId])).rows[0];
  if (!ind) throw notFound("Informação não encontrada");
  const r = await pool.query(
    `SELECT ts, informacoes, grupo, descricao, confianca, condicao FROM ${T.teste_substantivo}
      WHERE versao = '2023' AND informacoes && $1::text[]
      ORDER BY (substring(ts FROM 3))::int`,
    [[ind.sigla, ...(ind.equivalentes ?? [])]],
  );
  res.json(r.rows);
}));

router.get("/auditorias/:id/testes-exatidao", wrap(async (req, res) => {
  const rows = await listarDaAuditoria(pool, `${SELECT} WHERE te.auditoria_id = $1 ORDER BY i.sigla, te.ordem, te.id`, idParam(req));
  res.json(rows.map(comDesvio));
}));

router.post("/auditorias/:id/testes-exatidao", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS);
  validarValores(dados);
  const row = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    await validarInformacao(c, auditoriaId, dados.indicador_id);
    const cols = Object.keys(dados);
    const r = await c.query(
      `INSERT INTO ${T.teste_exatidao} (auditoria_id, ${cols.join(", ")})
       VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(", ")}) RETURNING id`,
      [auditoriaId, ...cols.map((x) => dados[x])],
    );
    await recalcularAuditoria(c, auditoriaId);
    return buscar(c, r.rows[0].id);
  });
  res.status(201).json(row);
}));

router.put("/testes-exatidao/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  const row = await tx(async (c) => {
    const atual = (await c.query(`SELECT * FROM ${T.teste_exatidao} WHERE id = $1`, [id])).rows[0];
    if (!atual) throw notFound("Teste de exatidão não encontrado");
    const final = { ...atual, ...dados };
    validarValores(final);
    if (dados.indicador_id !== undefined && dados.indicador_id !== atual.indicador_id) {
      await validarInformacao(c, atual.auditoria_id, dados.indicador_id);
    }
    await atualizar(c, T.teste_exatidao, id, dados, ["atualizado_em = now()"]);
    await recalcularAuditoria(c, atual.auditoria_id);
    return buscar(c, id);
  });
  res.json(row);
}));

router.delete("/testes-exatidao/:id", wrap(async (req, res) => {
  const id = idParam(req);
  await tx(async (c) => {
    const r = await c.query(`DELETE FROM ${T.teste_exatidao} WHERE id = $1 RETURNING auditoria_id`, [id]);
    if (!r.rowCount) throw notFound("Teste de exatidão não encontrado");
    await recalcularAuditoria(c, r.rows[0].auditoria_id);
  });
  res.status(204).end();
}));

export default router;
