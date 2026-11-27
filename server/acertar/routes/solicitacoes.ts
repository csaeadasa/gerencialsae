import { Router } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound } from "../lib/http.js";
import {
  inserir, atualizar, inserirEmLote, atualizarEmLote, exigirAuditoria, listarDaAuditoria,
} from "../lib/sql.js";
import { excluirComAnexos } from "../lib/uploads.js";
import {
  lerImportacao, planejar, lerChave, tentar, resultado, carregarProcessos, criarProcessosFaltantes,
} from "../lib/importar.js";
import {
  idParam, lerCorpo, optId, int, text, bool, statusEntrega, normalize, codigo, type Campos,
} from "../lib/validate.js";

const router = Router();
const TABELA = T.solicitacao_informacao;
const CODIGO = { max: 50, upper: true, oneLine: true };
// um CT pode ter várias solicitações; `ordem` é a posição dentro do CT (1, 2, 3…)
const ORDEM_MAX = 999;

/** SELECT no formato `Solicitacao` do contrato. */
const SELECT = `
  SELECT s.id, s.ct, s.ordem, s.processo_id, pr.nome AS processo, s.solicitacao, s.inexistente,
         s.observacao, s.status,
         (SELECT count(*)::int FROM ${T.anexo} an
           WHERE an.entidade_tipo = 'solicitacao' AND an.entidade_id = s.id) AS anexos,
         to_char(s.atualizado_em, 'DD/MM/YYYY HH24:MI') AS atualizado_em
    FROM ${T.solicitacao_informacao} s
    LEFT JOIN ${T.processo} pr ON pr.id = s.processo_id`;

const buscar = async (db: Db, id: number) => (await db.query(`${SELECT} WHERE s.id = $1`, [id])).rows[0] ?? null;

/** Próxima ordem livre do CT na auditoria. */
async function proximaOrdem(db: Db, auditoriaId: number, ct: string): Promise<number> {
  const r = await db.query(
    `SELECT coalesce(max(ordem), 0)::int + 1 AS n FROM ${TABELA} WHERE auditoria_id = $1 AND ct = $2`,
    [auditoriaId, ct],
  );
  return r.rows[0].n;
}

const COMUNS: Campos = {
  solicitacao: { label: "Solicitação", parse: (v) => text(v, "Solicitação"), required: true },
  inexistente: { label: "Inexistente", parse: (v) => bool(v, "Inexistente"), default: false },
  observacao: { label: "Observação", parse: (v) => text(v, "Observação") },
  status: { label: "Status", parse: (v) => statusEntrega(v), notNull: true, default: "Pendente" },
};
const CAMPOS: Campos = {
  ct: { label: "CT", parse: (v) => text(v, "CT", CODIGO), required: true },
  processo_id: { label: "Processo", parse: (v) => optId(v, "Processo") },
  ...COMUNS,
};
// na importação o processo vem pelo nome (criado se não existir)
const CAMPOS_IMPORT: Campos = {
  processo: { label: "Processo", parse: (v) => text(v, "Processo", { max: 255, oneLine: true }) },
  ...COMUNS,
};
const TIPOS = {
  processo_id: "int", solicitacao: "text", inexistente: "boolean", observacao: "text", status: "text",
};

router.get("/auditorias/:id/solicitacoes", wrap(async (req, res) => {
  res.json(await listarDaAuditoria(pool, `${SELECT} WHERE s.auditoria_id = $1 ORDER BY s.ct, s.ordem, s.id`, idParam(req)));
}));

router.post("/auditorias/:id/solicitacoes", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS);
  const id = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const ordem = await proximaOrdem(c, auditoriaId, dados.ct);
    return inserir(c, TABELA, { auditoria_id: auditoriaId, ...dados, ordem });
  });
  res.status(201).json(await buscar(pool, id));
}));

router.put("/solicitacoes/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const dados = lerCorpo(req.body, CAMPOS, { parcial: true });
  await tx(async (c) => {
    const atual = (await c.query(`SELECT auditoria_id, ct FROM ${TABELA} WHERE id = $1`, [id])).rows[0];
    if (!atual) throw notFound("Solicitação não encontrada");
    // mudou de CT: entra no fim da lista do novo CT
    if (dados.ct && dados.ct !== atual.ct) {
      await exigirAuditoria(c, atual.auditoria_id, { lock: true });
      dados.ordem = await proximaOrdem(c, atual.auditoria_id, dados.ct);
    }
    await atualizar(c, TABELA, id, dados, ["atualizado_em = now()"]);
  });
  res.json(await buscar(pool, id));
}));

router.delete("/solicitacoes/:id", wrap(async (req, res) => {
  const id = idParam(req);
  await tx(async (c) => {
    const r = await excluirComAnexos(c, { tabela: TABELA, anexoTipo: "solicitacao" }, [id]);
    if (!r.excluidos) throw notFound("Solicitação não encontrada");
  });
  res.status(204).end();
}));

// Chave: ct + ordem. Sem a coluna `ordem`, as linhas de um mesmo CT recebem 1, 2, 3… na ordem do
// arquivo (reimportar o mesmo arquivo atualiza as mesmas solicitações).
// Processo inexistente é criado pelo nome; `solicitacao` obrigatória para solicitação nova.
router.post("/auditorias/:id/solicitacoes/import", wrap(async (req, res) => {
  const auditoriaId = idParam(req);
  const { rows, modo } = lerImportacao(req.body);
  const out = await tx(async (c) => {
    await exigirAuditoria(c, auditoriaId, { lock: true });
    const atuais = await c.query(`SELECT id, ct, ordem FROM ${TABELA} WHERE auditoria_id = $1`, [auditoriaId]);
    const porChave = new Map<string, number>(atuais.rows.map((r: any) => [`${codigo(r.ct)}#${r.ordem}`, r.id]));
    const vistasDoCt = new Map<string, number>(); // ct → nº de linhas do CT já lidas no arquivo

    const plano = planejar(rows, modo, {
      chave: (row, erros, linha) => {
        const ct = lerChave(row, "ct", (v) => text(v, "CT", CODIGO), "CT", erros, linha);
        const informada = tentar((v) => int(v, "Ordem", 1, ORDEM_MAX), row.ordem, erros, linha);
        if (!ct || informada === undefined) return null;
        const ordem = informada ?? (vistasDoCt.get(ct) ?? 0) + 1;
        vistasDoCt.set(ct, Math.max(ordem, vistasDoCt.get(ct) ?? 0));
        return { chave: `${ct}#${ordem}`, ct, ordem, rotulo: `CT "${ct}" (solicitação ${ordem})` };
      },
      campos: CAMPOS_IMPORT,
      existente: (k) => porChave.get(k.chave),
    });

    const processos = await carregarProcessos(c);
    const gravar = [...plano.novos, ...plano.atualizar];
    await criarProcessosFaltantes(c, processos, gravar.map((x) => x.campos.processo));
    const converter = ({ processo, ...resto }: Record<string, any>) =>
      processo === undefined ? resto : { ...resto, processo_id: processo ? processos.get(normalize(processo)) : null };

    const inseridos = await inserirEmLote(
      c, TABELA, { ct: "text", ordem: "int", ...TIPOS },
      plano.novos.map((n) => ({ ct: n.k.ct, ordem: n.k.ordem, ...converter(n.campos) })),
      { auditoria_id: auditoriaId },
    );
    const atualizados = await atualizarEmLote(
      c, TABELA, TIPOS,
      plano.atualizar.map((a) => ({ id: a.id, campos: converter(a.campos) })),
      ["atualizado_em = now()"],
    );
    return resultado(inseridos.length, atualizados, plano.ignorados);
  });
  res.json(out);
}));

export default router;
