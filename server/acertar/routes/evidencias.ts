import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound } from "../lib/http.js";
import {
  inserir, atualizar, inserirEmLote, atualizarEmLote, exigirAuditoria, listarDaAuditoria,
} from "../lib/sql.js";
import { excluirComAnexos } from "../lib/uploads.js";
import { lerImportacao, planejar, lerChave, resultado, carregarIndicadores } from "../lib/importar.js";
import {
  idParam, lerCorpo, optId, text, bool, statusEntrega, FieldError, codigo, type Campos,
} from "../lib/validate.js";

const router = Router();
const TABELA = T.evidencia_substantiva;
const CODIGO = { max: 50, upper: true, oneLine: true };

/** SELECT no formato `Evidencia` do contrato. */
const SELECT = `
  SELECT e.id, e.ts, e.indicador_id, i.sigla AS dado, i.descricao AS dado_descricao,
         e.evidencia, e.observacao, e.inexistente, e.status,
         (SELECT count(*)::int FROM ${T.anexo} an
           WHERE an.entidade_tipo = 'evidencia' AND an.entidade_id = e.id) AS anexos,
         to_char(e.atualizado_em, 'DD/MM/YYYY HH24:MI') AS atualizado_em
    FROM ${T.evidencia_substantiva} e
    LEFT JOIN ${T.indicador} i ON i.id = e.indicador_id`;

const buscar = async (db: Db, id: number) => (await db.query(`${SELECT} WHERE e.id = $1`, [id])).rows[0] ?? null;

const COMUNS: Campos = {
  evidencia: { label: "Evidência", parse: (v) => text(v, "Evidência"), required: true },
  observacao: { label: "Observação", parse: (v) => text(v, "Observação") },
  inexistente: { label: "Inexistente", parse: (v) => bool(v, "Inexistente"), default: false },
  status: { label: "Status", parse: (v) => statusEntrega(v), notNull: true, default: "Pendente" },
};
const CAMPOS: Campos = {
  ts: { label: "TS", parse: (v) => text(v, "TS", CODIGO), required: true },
  indicador_id: { label: "Indicador", parse: (v) => optId(v, "Indicador") },
  ...COMUNS,
};
const TIPOS = {
  indicador_id: "int", evidencia: "text", observacao: "text", inexistente: "boolean", status: "text",
};

router.get("/auditorias/:id/evidencias", wrap(async (req, res) => {
  res.json(await listarDaAuditoria(pool, `${SELECT} WHERE e.auditoria_id = $1 ORDER BY e.ts, e.id`, idParam(req)));
}));

router.post("/auditorias/:id/evidencias", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS);
  const id = await inserir(pool, TABELA, { auditoria_id: auditoriaId, ...dados });
  res.status(201).json(await buscar(pool, id));
}));

router.put("/evidencias/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  if (!(await atualizar(pool, TABELA, id, dados, ["atualizado_em = now()"]))) {
    throw notFound("Evidência não encontrada");
  }
  res.json(await buscar(pool, id));
}));

router.delete("/evidencias/:id", wrap(async (req, res) => {
  const id = idParam(req);
  await tx(async (c) => {
    const r = await excluirComAnexos(c, { tabela: TABELA, anexoTipo: "evidencia" }, [id]);
    if (!r.excluidos) throw notFound("Evidência não encontrada");
  });
  res.status(204).end();
}));

// Chave: ts. `dado` = sigla de indicador JÁ cadastrado (senão erro); `evidencia` obrigatória para TS novo.
router.post("/auditorias/:id/evidencias/import", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const { rows, modo } = lerImportacao(req.body);
  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const indicadores = await carregarIndicadores(c);
    const atuais = await c.query(`SELECT id, ts FROM ${TABELA} WHERE auditoria_id = $1`, [auditoriaId]);
    const porTs = new Map<string, number>(atuais.rows.map((r: any) => [codigo(r.ts), r.id]));

    const dado = (v: any) => {
      const sigla = text(v, "Dado", CODIGO);
      if (sigla === null) return null;
      const id = indicadores.get(sigla);
      if (id === undefined) {
        throw new FieldError(`Indicador ${sigla} não cadastrado (cadastre em Cadastros > Indicadores)`);
      }
      return id;
    };

    const plano = planejar(rows, modo, {
      chave: (row, erros, linha) => {
        const ts = lerChave(row, "ts", (v) => text(v, "TS", CODIGO), "TS", erros, linha);
        return ts && { chave: ts, rotulo: `TS "${ts}"` };
      },
      campos: { dado: { label: "Dado", parse: dado, col: "indicador_id" }, ...COMUNS },
      existente: (k) => porTs.get(k.chave),
    });

    const inseridos = await inserirEmLote(
      c, TABELA, { ts: "text", ...TIPOS },
      plano.novos.map((n) => ({ ts: n.k.chave, ...n.campos })),
      { auditoria_id: auditoriaId },
    );
    const atualizados = await atualizarEmLote(
      c, TABELA, TIPOS,
      plano.atualizar.map((a) => ({ id: a.id, campos: a.campos })),
      ["atualizado_em = now()"],
    );
    return resultado(inseridos.length, atualizados, plano.ignorados);
  });
  res.json(out);
}));

export default router;
