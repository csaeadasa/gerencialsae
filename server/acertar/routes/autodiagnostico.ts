import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound } from "../lib/http.js";
import {
  atualizar, inserirEmLote, atualizarEmLote, exigirAuditoria, listarDaAuditoria,
} from "../lib/sql.js";
import {
  lerImportacao, planejar, lerChave, resultado, carregarProcessos, criarProcessosFaltantes,
} from "../lib/importar.js";
import { idParam, lerCorpo, optId, int, text, normalize, type CampoSpec, type Campos } from "../lib/validate.js";

const router = Router();

/** SELECT no formato `Autodiagnostico` do contrato. */
const SELECT = `
  SELECT ad.id, ad.processo_id, pr.nome AS processo, ad.quantidade
    FROM ${T.autodiagnostico} ad
    JOIN ${T.processo} pr ON pr.id = ad.processo_id`;

const buscar = async (db: Db, id: number) => (await db.query(`${SELECT} WHERE ad.id = $1`, [id])).rows[0] ?? null;

const QUANTIDADE: CampoSpec = { label: "Quantidade", parse: (v) => int(v, "Quantidade", 0), required: true };
const CAMPOS: Campos = {
  processo_id: { label: "Processo", parse: (v) => optId(v, "Processo"), required: true },
  quantidade: QUANTIDADE,
};

router.get("/auditorias/:id/autodiagnostico", wrap(async (req, res) => {
  res.json(await listarDaAuditoria(pool, `${SELECT} WHERE ad.auditoria_id = $1 ORDER BY pr.nome, ad.id`, idParam(req)));
}));

// upsert por (auditoria, processo)
router.post("/auditorias/:id/autodiagnostico", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const { processo_id, quantidade } = lerCorpo(req.body, CAMPOS);
  const r = await pool.query(
    `INSERT INTO ${T.autodiagnostico} (auditoria_id, processo_id, quantidade) VALUES ($1, $2, $3)
     ON CONFLICT (auditoria_id, processo_id) DO UPDATE SET quantidade = EXCLUDED.quantidade
     RETURNING id, (xmax = 0) AS inserido`,
    [auditoriaId, processo_id, quantidade],
  );
  const { id, inserido } = r.rows[0];
  res.status(inserido ? 201 : 200).json(await buscar(pool, id));
}));

router.put("/autodiagnostico/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  if (!(await atualizar(pool, T.autodiagnostico, id, dados))) throw notFound("Autodiagnóstico não encontrado");
  res.json(await buscar(pool, id));
}));

router.delete("/autodiagnostico/:id", wrap(async (req, res) => {
  const r = await pool.query(`DELETE FROM ${T.autodiagnostico} WHERE id = $1`, [idParam(req)]);
  if (!r.rowCount) throw notFound("Autodiagnóstico não encontrado");
  res.status(204).end();
}));

// Chave: nome do processo (sem acento/caixa). Processo inexistente é criado automaticamente.
router.post("/auditorias/:id/autodiagnostico/import", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const { rows, modo } = lerImportacao(req.body);
  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const processos = await carregarProcessos(c);
    const atuais = await c.query(`SELECT id, processo_id FROM ${T.autodiagnostico} WHERE auditoria_id = $1`, [auditoriaId]);
    const porProcesso = new Map<number, number>(atuais.rows.map((r: any) => [r.processo_id, r.id]));

    const plano = planejar(rows, modo, {
      chave: (row, erros, linha) => {
        const nome = lerChave(
          row, "processo", (v) => text(v, "Processo", { max: 255, oneLine: true }), "Processo", erros, linha,
        );
        if (!nome) return null;
        const chave = normalize(nome);
        return { chave, rotulo: `Processo "${nome}"`, nome, processoId: processos.get(chave) };
      },
      campos: { quantidade: QUANTIDADE },
      existente: (k) => (k.processoId === undefined ? undefined : porProcesso.get(k.processoId)),
    });

    await criarProcessosFaltantes(c, processos, plano.novos.map((n) => n.k.nome));
    const inseridos = await inserirEmLote(
      c, T.autodiagnostico, { processo_id: "int", quantidade: "int" },
      plano.novos.map((n) => ({ processo_id: processos.get(n.k.chave), quantidade: n.campos.quantidade })),
      { auditoria_id: auditoriaId },
    );
    const atualizados = await atualizarEmLote(c, T.autodiagnostico, { quantidade: "int" }, plano.atualizar);
    return resultado(inseridos.length, atualizados, plano.ignorados);
  });
  res.json(out);
}));

export default router;
