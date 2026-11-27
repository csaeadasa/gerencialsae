// Helpers SQL genéricos. Nomes de tabela/coluna vêm SEMPRE de constantes do código (nunca do cliente).
import { T, type Db } from "../db.js";
import { notFound } from "./http.js";

/** INSERT de um registro; retorna o id. */
export async function inserir(db: Db, tabela: string, dados: Record<string, any>): Promise<number> {
  const cols = Object.keys(dados);
  const ph = cols.map((_, i) => `$${i + 1}`);
  const r = await db.query(
    `INSERT INTO ${tabela} (${cols.join(", ")}) VALUES (${ph.join(", ")}) RETURNING id`,
    cols.map((c) => dados[c]),
  );
  return r.rows[0].id;
}

/**
 * UPDATE parcial por id (só as colunas de `dados`). `extras` são atribuições SQL fixas
 * aplicadas apenas quando há algo a atualizar (ex.: 'atualizado_em = now()').
 * Retorna false se o registro não existe.
 */
export async function atualizar(
  db: Db,
  tabela: string,
  id: number,
  dados: Record<string, any>,
  extras: string[] = [],
): Promise<boolean> {
  const cols = Object.keys(dados);
  if (!cols.length) {
    const r = await db.query(`SELECT 1 FROM ${tabela} WHERE id = $1`, [id]);
    return (r.rowCount ?? 0) > 0;
  }
  const sets = cols.map((c, i) => `${c} = $${i + 2}`).concat(extras);
  const r = await db.query(
    `UPDATE ${tabela} SET ${sets.join(", ")} WHERE id = $1`,
    [id, ...cols.map((c) => dados[c])],
  );
  return (r.rowCount ?? 0) > 0;
}

/**
 * INSERT em lote via unnest (uma ida ao banco).
 * colunas: { nome: tipoPg }  linhas: objetos com essas chaves  fixas: { coluna: valor } (ex.: auditoria_id)
 */
export async function inserirEmLote(
  db: Db,
  tabela: string,
  colunas: Record<string, string>,
  linhas: Record<string, any>[],
  fixas: Record<string, any> = {},
): Promise<number[]> {
  if (!linhas.length) return [];
  const nomesFixos = Object.keys(fixas);
  const nomes = Object.keys(colunas);
  const params: any[] = nomesFixos.map((c) => fixas[c]);
  const selFixos = nomesFixos.map((_, i) => `$${i + 1}`);
  const arrays = nomes.map((c, i) => {
    params.push(linhas.map((l) => l[c] ?? null));
    return `$${nomesFixos.length + i + 1}::${colunas[c]}[]`;
  });
  const alias = nomes.map((_, i) => `c${i}`);
  const r = await db.query(
    `INSERT INTO ${tabela} (${[...nomesFixos, ...nomes].join(", ")})
     SELECT ${[...selFixos, ...alias.map((a) => `v.${a}`)].join(", ")}
       FROM unnest(${arrays.join(", ")}) AS v(${alias.join(", ")})
     RETURNING id`,
    params,
  );
  return r.rows.map((x: any) => x.id);
}

/**
 * UPDATE parcial em lote: cada item atualiza só as colunas presentes em `item.campos`
 * (flag de presença por coluna + CASE). itens: [{ id, campos }]
 */
export async function atualizarEmLote(
  db: Db,
  tabela: string,
  colunas: Record<string, string>,
  itens: { id: number; campos: Record<string, any> }[],
  extras: string[] = [],
): Promise<number> {
  const usadas = Object.keys(colunas).filter((c) => itens.some((it) => c in it.campos));
  if (!itens.length || !usadas.length) return 0;
  const params: any[] = [itens.map((it) => it.id)];
  const arrays = ["$1::int[]"];
  const alias = ["id"];
  const sets: string[] = [];
  usadas.forEach((c, i) => {
    params.push(itens.map((it) => c in it.campos));
    params.push(itens.map((it) => (c in it.campos ? it.campos[c] : null)));
    arrays.push(`$${params.length - 1}::boolean[]`, `$${params.length}::${colunas[c]}[]`);
    alias.push(`h${i}`, `c${i}`);
    sets.push(`${c} = CASE WHEN v.h${i} THEN v.c${i} ELSE t.${c} END`);
  });
  const r = await db.query(
    `UPDATE ${tabela} AS t SET ${sets.concat(extras).join(", ")}
       FROM unnest(${arrays.join(", ")}) AS v(${alias.join(", ")})
      WHERE t.id = v.id`,
    params,
  );
  return r.rowCount ?? 0;
}

/** Garante que a auditoria existe (404 senão). Com `lock`, serializa importações e impede excluir a auditoria até o fim da transação. */
export async function exigirAuditoria(db: Db, id: number, { lock = false }: { lock?: boolean } = {}): Promise<void> {
  const r = await db.query(`SELECT id FROM ${T.auditoria} WHERE id = $1${lock ? " FOR NO KEY UPDATE" : ""}`, [id]);
  if (!r.rowCount) throw notFound("Auditoria não encontrada");
}

/** Lista itens de uma auditoria; se vier vazia, confirma que a auditoria existe (404 senão). */
export async function listarDaAuditoria(db: Db, sql: string, auditoriaId: number): Promise<any[]> {
  const r = await db.query(sql, [auditoriaId]);
  if (!r.rowCount) await exigirAuditoria(db, auditoriaId);
  return r.rows;
}
