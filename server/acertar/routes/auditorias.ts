import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, badRequest, notFound } from "../lib/http.js";
import { inserir, atualizar } from "../lib/sql.js";
import {
  idParam, lerCorpo, optId, int, num, bool, text, date, statusAuditoria, FieldError, isPlainObject, type Campos,
} from "../lib/validate.js";
import { recalcularAuditoria } from "../lib/recalculo.js";
import { metodologiaPadrao, validarFaixasExatidao } from "../../../src/modules/acertar/lib/metodologia.js";

const router = Router();

/** SELECT no formato `Auditoria` do contrato (usado por lista, detalhe, criação e edição). */
const AUDITORIA_SELECT = `
  SELECT a.id, a.ano, a.status,
         to_char(a.iniciada_em, 'DD/MM/YYYY') AS iniciada_em,
         to_char(a.iniciada_em, 'YYYY-MM-DD') AS iniciada_em_iso,
         a.agencia_id, ar.nome AS agencia, ar.sigla AS agencia_sigla,
         a.municipio_id, m.nome AS municipio, trim(m.uf) AS uf,
         a.prestadora_id, p.sigla AS prestadora_sigla, p.nome AS prestadora,
         a.metodologia, a.versao_guia, a.exatidao_alto_max::float8 AS exatidao_alto_max, a.exatidao_medio_max::float8 AS exatidao_medio_max,
         a.df_auditadas, a.parecer_com_ressalvas, a.usa_auditoria_interna, a.equipe, a.observacoes,
         to_char(a.relatorio_em, 'DD/MM/YYYY') AS relatorio_em, to_char(a.relatorio_em, 'YYYY-MM-DD') AS relatorio_em_iso,
         (SELECT count(*)::int FROM ${T.avaliacao} av WHERE av.auditoria_id = a.id) AS total_avaliacoes,
         s.total AS total_solicitacoes, s.entregues AS solicitacoes_entregues,
         e.total AS total_evidencias, e.entregues AS evidencias_entregues,
         CASE WHEN s.aplicaveis + e.aplicaveis = 0 THEN 0
              ELSE round(100.0 * (s.entregues + e.entregues) / (s.aplicaveis + e.aplicaveis))::int
         END AS progresso
    FROM ${T.auditoria} a
    JOIN ${T.agencia_reguladora} ar ON ar.id = a.agencia_id
    JOIN ${T.municipio} m ON m.id = a.municipio_id
    JOIN ${T.prestadora} p ON p.id = a.prestadora_id
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE status <> 'Não se aplica')::int AS aplicaveis,
             count(*) FILTER (WHERE status = 'Dados entregues')::int AS entregues
        FROM ${T.solicitacao_informacao} WHERE auditoria_id = a.id) s
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS total,
             count(*) FILTER (WHERE status <> 'Não se aplica')::int AS aplicaveis,
             count(*) FILTER (WHERE status = 'Dados entregues')::int AS entregues
        FROM ${T.evidencia_substantiva} WHERE auditoria_id = a.id) e`;

export async function buscarAuditoria(db: Db, id: number) {
  const r = await db.query(`${AUDITORIA_SELECT} WHERE a.id = $1`, [id]);
  return r.rows[0] ?? null;
}

const CAMPOS: Campos = {
  agencia_id: { label: "Agência", parse: (v) => optId(v, "Agência"), required: true },
  municipio_id: { label: "Município", parse: (v) => optId(v, "Município"), required: true },
  prestadora_id: { label: "Prestadora", parse: (v) => optId(v, "Prestadora"), required: true },
  ano: { label: "Ano", parse: (v) => int(v, "Ano", 1900, 2100), required: true },
  status: { label: "Status", parse: (v) => statusAuditoria(v), notNull: true, default: "Em execução" },
  // vazio na criação → data de hoje (default do banco); na edição não pode ficar vazio
  iniciada_em: { label: "Iniciada em", parse: (v) => date(v, "Iniciada em") },
  // parâmetros da metodologia (Guia de Auditoria e Certificação, out/2023)
  metodologia: { label: "Metodologia", parse: (v) => metodologia(v) },
  versao_guia: { label: "Catálogo de CTs", parse: (v) => versaoGuia(v) },
  exatidao_alto_max: {
    label: "Desvio máximo da exatidão alta",
    parse: (v) => num(v, "Desvio máximo da exatidão alta", { min: 0, max: 10 }),
  },
  exatidao_medio_max: {
    label: "Desvio máximo da exatidão média",
    parse: (v) => num(v, "Desvio máximo da exatidão média", { min: 0, max: 10 }),
  },
  df_auditadas: { label: "DF auditadas", parse: (v) => bool(v, "DF auditadas") },
  parecer_com_ressalvas: { label: "Parecer com ressalvas", parse: (v) => bool(v, "Parecer com ressalvas") },
  usa_auditoria_interna: {
    label: "Usa trabalhos da auditoria interna",
    parse: (v) => bool(v, "Usa trabalhos da auditoria interna"),
  },
  equipe: { label: "Equipe", parse: (v) => equipe(v) },
  relatorio_em: { label: "Data do relatório", parse: (v) => date(v, "Data do relatório") },
  observacoes: { label: "Observações", parse: (v) => text(v, "Observações", { max: 20000 }) },
};

/** Colunas da auditoria que mudam o cálculo da certificação. */
const AFETAM_CALCULO = ["metodologia", "versao_guia", "exatidao_alto_max", "exatidao_medio_max"];

function versaoGuia(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim().toUpperCase();
  if (s !== "2023" && s !== "ANTERIOR") throw new FieldError('Catálogo de CTs inválido: use "2023" ou "ANTERIOR"');
  return s;
}

function metodologia(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  const s = String(v).trim().toUpperCase();
  if (s !== "SNIS" && s !== "TRANSICAO_SINISA") throw new FieldError('Metodologia inválida: use "SNIS" ou "TRANSICAO_SINISA"');
  return s;
}

/** Equipe de auditoria do relatório: [{ nome, funcao }] (até 30 pessoas). */
function equipe(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (!Array.isArray(v) || v.length > 30) throw new FieldError('Campo "Equipe" deve ser uma lista de até 30 pessoas');
  const lista = v.map((p, i) => {
    if (!isPlainObject(p)) throw new FieldError(`Equipe: item ${i + 1} inválido`);
    const nome = text(p.nome, "Nome", { max: 200, oneLine: true });
    if (!nome) throw new FieldError(`Equipe: informe o nome da pessoa ${i + 1}`);
    return { nome, funcao: text(p.funcao, "Função", { max: 200, oneLine: true }) ?? "" };
  });
  return JSON.stringify(lista);
}

/** Valida as faixas de exatidão (Guia, Figura 12: até 10% no nível mais baixo). */
function checarFaixas(alto: number, medio: number) {
  const erro = validarFaixasExatidao({ altoMax: alto, medioMax: medio });
  if (erro) throw badRequest(erro);
}

// ---------- lista / detalhe ----------
router.get("/auditorias", wrap(async (_req, res) => {
  const { rows } = await pool.query(`${AUDITORIA_SELECT} ORDER BY a.ano DESC, a.id DESC`);
  res.json(rows);
}));

router.get("/auditorias/:id", wrap(async (req, res) => {
  const a = await buscarAuditoria(pool, idParam(req));
  if (!a) throw notFound("Auditoria não encontrada");
  res.json(a);
}));

// ---------- criar (com cópia opcional de CTs/TSs) ----------
router.post("/auditorias", wrap(async (req, res) => {
  const dados = lerCorpo(req.body, CAMPOS);
  if (dados.iniciada_em === null) delete dados.iniciada_em;
  dados.metodologia ??= metodologiaPadrao(dados.ano);
  dados.versao_guia ??= "2023";
  dados.exatidao_alto_max ??= 2;
  dados.exatidao_medio_max ??= 5;
  checarFaixas(dados.exatidao_alto_max, dados.exatidao_medio_max);
  for (const k of ["df_auditadas", "parecer_com_ressalvas", "usa_auditoria_interna"]) dados[k] ??= false;
  dados.equipe ??= "[]";
  let copiarDe: number | null = null;
  try {
    copiarDe = optId(req.body.copiar_de, "copiar_de");
  } catch (e) {
    if (e instanceof FieldError) throw badRequest(e.message);
    throw e;
  }

  const row = await tx(async (c) => {
    if (copiarDe !== null) {
      const origem = await c.query(`SELECT 1 FROM ${T.auditoria} WHERE id = $1`, [copiarDe]);
      if (!origem.rowCount) throw badRequest("Auditoria de origem (copiar_de) não encontrada");
    }
    const id = await inserir(c, T.auditoria, dados);
    if (copiarDe !== null) {
      await c.query(
        `INSERT INTO ${T.solicitacao_informacao} (auditoria_id, processo_id, ct, ordem, solicitacao, inexistente, observacao, status)
         SELECT $1, processo_id, ct, ordem, solicitacao, false, NULL, 'Pendente'
           FROM ${T.solicitacao_informacao} WHERE auditoria_id = $2 ORDER BY id`,
        [id, copiarDe],
      );
      await c.query(
        `INSERT INTO ${T.evidencia_substantiva} (auditoria_id, indicador_id, ts, evidencia, observacao, inexistente, status)
         SELECT $1, indicador_id, ts, evidencia, NULL, false, 'Pendente'
           FROM ${T.evidencia_substantiva} WHERE auditoria_id = $2 ORDER BY id`,
        [id, copiarDe],
      );
      // as solicitações copiadas usam a numeração de CT da origem: mantém o mesmo catálogo, salvo escolha explícita
      if (req.body.versao_guia === undefined || req.body.versao_guia === null || req.body.versao_guia === "") {
        await c.query(
          `UPDATE ${T.auditoria} SET versao_guia = (SELECT versao_guia FROM ${T.auditoria} WHERE id = $2) WHERE id = $1`,
          [id, copiarDe],
        );
      }
      // escopo: as mesmas informações a certificar (sem os resultados)
      await c.query(
        `INSERT INTO ${T.avaliacao} (auditoria_id, indicador_id)
         SELECT $1, indicador_id FROM ${T.avaliacao} WHERE auditoria_id = $2 ORDER BY id`,
        [id, copiarDe],
      );
      await recalcularAuditoria(c, id);
    }
    return buscarAuditoria(c, id);
  });
  res.status(201).json(row);
}));

// ---------- editar (parcial) ----------
router.put("/auditorias/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  if (dados.iniciada_em === null) throw badRequest('Campo "Iniciada em" é obrigatório');
  // vazio na edição = manter o valor atual
  for (const k of [
    "metodologia", "versao_guia", "exatidao_alto_max", "exatidao_medio_max", "df_auditadas", "parecer_com_ressalvas",
    "usa_auditoria_interna", "equipe",
  ]) {
    if (dados[k] === null) delete dados[k];
  }
  const row = await tx(async (c) => {
    const atual = (
      await c.query(
        `SELECT exatidao_alto_max::float8 AS alto, exatidao_medio_max::float8 AS medio FROM ${T.auditoria} WHERE id = $1`,
        [id],
      )
    ).rows[0];
    if (!atual) throw notFound("Auditoria não encontrada");
    checarFaixas(dados.exatidao_alto_max ?? atual.alto, dados.exatidao_medio_max ?? atual.medio);
    await atualizar(c, T.auditoria, id, dados);
    if (AFETAM_CALCULO.some((k) => k in dados)) await recalcularAuditoria(c, id);
    return buscarAuditoria(c, id);
  });
  res.json(row);
}));

// ---------- excluir (tudo da auditoria, inclusive anexos e arquivos) ----------
router.delete("/auditorias/:id", wrap(async (req, res) => {
  const id = idParam(req);
  await tx(async (c) => {
    await c.query(
      `DELETE FROM ${T.anexo}
        WHERE (entidade_tipo = 'solicitacao'
               AND entidade_id IN (SELECT id FROM ${T.solicitacao_informacao} WHERE auditoria_id = $1))
           OR (entidade_tipo = 'evidencia'
               AND entidade_id IN (SELECT id FROM ${T.evidencia_substantiva} WHERE auditoria_id = $1))
           OR (entidade_tipo = 'auditoria' AND entidade_id = $1)`,
      [id],
    );
    const r = await c.query(`DELETE FROM ${T.auditoria} WHERE id = $1`, [id]);
    if (!r.rowCount) throw notFound("Auditoria não encontrada");
  });
  res.status(204).end();
}));

// ---------- resumo ----------
const contagemStatus = (tabela: string) => `
  (SELECT json_build_object(
            'total', count(*)::int,
            'entregues', count(*) FILTER (WHERE status = 'Dados entregues')::int,
            'pendentes', count(*) FILTER (WHERE status = 'Pendente')::int,
            'nao_entregues', count(*) FILTER (WHERE status = 'Não entregue')::int,
            'nao_se_aplica', count(*) FILTER (WHERE status = 'Não se aplica')::int,
            'inexistentes', count(*) FILTER (WHERE inexistente)::int)
     FROM ${tabela} WHERE auditoria_id = $1)`;

router.get("/auditorias/:id/resumo", wrap(async (req, res) => {
  const id = idParam(req);
  const [aud, r] = await Promise.all([
    buscarAuditoria(pool, id),
    pool.query(
      `SELECT
         (SELECT json_build_object(
                   'total', count(*)::int,
                   'media_percentual', round(avg(percentual_confianca), 1)::float8,
                   'media_nota', round(avg(nota_final), 1)::float8,
                   'sem_nota', count(*) FILTER (WHERE nota_final IS NULL)::int,
                   'confianca_pendente', count(*) FILTER (WHERE situacao_confianca IN ('PENDENTE', 'PARCIAL'))::int,
                   'exatidao_pendente', count(*) FILTER (WHERE situacao_exatidao = 'PENDENTE')::int,
                   'nao_aplicaveis', count(*) FILTER (WHERE situacao_confianca = 'NAO_APLICAVEL')::int)
            FROM ${T.avaliacao} WHERE auditoria_id = $1) AS avaliacoes,
         (SELECT coalesce(json_agg(json_build_object('nota', nota, 'total', total)
                                   ORDER BY nota ASC NULLS LAST), '[]'::json)
            FROM (SELECT nota_final::int AS nota, count(*)::int AS total
                    FROM ${T.avaliacao} WHERE auditoria_id = $1 GROUP BY nota_final) x) AS por_nota,
         ${contagemStatus(T.solicitacao_informacao)} AS solicitacoes,
         ${contagemStatus(T.evidencia_substantiva)} AS evidencias,
         (SELECT count(*)::int FROM ${T.anexo} an
           WHERE (an.entidade_tipo = 'solicitacao'
                  AND an.entidade_id IN (SELECT id FROM ${T.solicitacao_informacao} WHERE auditoria_id = $1))
              OR (an.entidade_tipo = 'evidencia'
                  AND an.entidade_id IN (SELECT id FROM ${T.evidencia_substantiva} WHERE auditoria_id = $1))
              OR (an.entidade_tipo = 'auditoria' AND an.entidade_id = $1)) AS anexos,
         (SELECT json_build_object(
                   'total_processos', count(*)::int,
                   'total_quantidade', coalesce(sum(quantidade), 0)::float8)
            FROM ${T.autodiagnostico} WHERE auditoria_id = $1) AS autodiagnostico`,
      [id],
    ),
  ]);
  if (!aud) throw notFound("Auditoria não encontrada");
  const x = r.rows[0];
  res.json({
    auditoria_id: id,
    avaliacoes: { ...x.avaliacoes, por_nota: x.por_nota },
    solicitacoes: x.solicitacoes,
    evidencias: x.evidencias,
    anexos: x.anexos,
    autodiagnostico: x.autodiagnostico,
    progresso: aud.progresso,
  });
}));

// ---------- radar (todos os processos; inexistentes e "Não se aplica" contam só em nao_se_aplica) ----------
router.get("/auditorias/:id/radar", wrap(async (req, res) => {
  const id = idParam(req);
  const [existe, r] = await Promise.all([
    pool.query(`SELECT 1 FROM ${T.auditoria} WHERE id = $1`, [id]),
    pool.query(
      `SELECT pr.id AS processo_id, pr.nome AS processo,
              count(s.id)::int AS total,
              count(s.id) FILTER (WHERE NOT s.inexistente AND s.status = 'Dados entregues')::int AS entregue,
              count(s.id) FILTER (WHERE NOT s.inexistente AND s.status = 'Pendente')::int AS pendente,
              count(s.id) FILTER (WHERE NOT s.inexistente AND s.status = 'Não entregue')::int AS nao_entregue,
              count(s.id) FILTER (WHERE s.inexistente OR s.status = 'Não se aplica')::int AS nao_se_aplica
         FROM ${T.processo} pr
         LEFT JOIN ${T.solicitacao_informacao} s ON s.processo_id = pr.id AND s.auditoria_id = $1
        GROUP BY pr.id, pr.nome
        ORDER BY pr.nome, pr.id`,
      [id],
    ),
  ]);
  if (!existe.rowCount) throw notFound("Auditoria não encontrada");
  res.json(r.rows);
}));

export default router;
