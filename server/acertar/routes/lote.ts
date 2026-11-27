// Operações em lote (seleção múltipla nas tabelas).
import { Router, type Request } from "express";
import { pool, tx, T } from "../db.js";
import { wrap, notFound, badRequest } from "../lib/http.js";
import { excluirComAnexos } from "../lib/uploads.js";
import { parseIds, statusEntrega, isPlainObject, FieldError } from "../lib/validate.js";

const router = Router();

interface Entidade {
  tabela: string;
  anexoTipo?: string;
  status?: boolean;
}

const ENTIDADES: Record<string, Entidade> = {
  avaliacoes: { tabela: T.avaliacao },
  solicitacoes: { tabela: T.solicitacao_informacao, anexoTipo: "solicitacao", status: true },
  evidencias: { tabela: T.evidencia_substantiva, anexoTipo: "evidencia", status: true },
  autodiagnostico: { tabela: T.autodiagnostico },
};

function entidadeDe(req: Request, { comStatus = false }: { comStatus?: boolean } = {}): Entidade {
  const ent = Object.hasOwn(ENTIDADES, req.params.entidade) ? ENTIDADES[req.params.entidade] : null;
  if (!ent || (comStatus && !ent.status)) throw notFound("Entidade inválida para operação em lote");
  if (!isPlainObject(req.body)) throw badRequest("Corpo da requisição inválido (esperado um objeto JSON)");
  return ent;
}

router.post("/lote/:entidade/excluir", wrap(async (req, res) => {
  const ent = entidadeDe(req);
  const ids = parseIds(req.body.ids);
  const { excluidos } = await tx(async (c) => {
    // avaliações: os testes de exatidão pertencem à informação avaliada
    const alvo = ent.tabela === T.avaliacao
      ? (await c.query(`SELECT auditoria_id, indicador_id FROM ${T.avaliacao} WHERE id = ANY($1::int[])`, [ids])).rows
      : [];
    const r = await excluirComAnexos(c, ent, ids);
    if (alvo.length) {
      await c.query(
        `DELETE FROM ${T.teste_exatidao} te USING unnest($1::int[], $2::int[]) AS v(aud, ind)
          WHERE te.auditoria_id = v.aud AND te.indicador_id = v.ind`,
        [alvo.map((a) => a.auditoria_id), alvo.map((a) => a.indicador_id)],
      );
    }
    return r;
  });
  res.json({ excluidos });
}));

router.post("/lote/:entidade/status", wrap(async (req, res) => {
  const ent = entidadeDe(req, { comStatus: true });
  const ids = parseIds(req.body.ids);
  let status: string | null;
  try {
    status = statusEntrega(req.body.status);
  } catch (e) {
    if (e instanceof FieldError) throw badRequest(e.message);
    throw e;
  }
  if (!status) throw badRequest('Campo "Status" é obrigatório');
  const r = await pool.query(
    `UPDATE ${ent.tabela} SET status = $1, atualizado_em = now() WHERE id = ANY($2::int[])`,
    [status, ids],
  );
  res.json({ atualizados: r.rowCount });
}));

export default router;
