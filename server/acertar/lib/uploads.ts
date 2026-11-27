// Anexos: limites, consulta padrão e exclusão junto com os itens. O conteúdo fica no banco (anexo.conteudo).
import { T, type Db } from "../db.js";

// A Vercel limita o corpo de cada requisição a 4,5 MB; o frontend envia um arquivo por requisição.
export const MAX_ANEXO_MB = 4;
export const MAX_ANEXO_BYTES = MAX_ANEXO_MB * 1024 * 1024;

/** Caminho (relativo à origem) em que o conteúdo dos anexos é servido — rota protegida pela sessão. */
export const ANEXO_URL_BASE = "/api/acertar/uploads/";

/** SELECT no formato `Anexo` do contrato (alias da tabela: an). Não traz o conteúdo. */
export const ANEXO_SELECT = `
  SELECT an.id, an.nome_original, an.nome_arquivo, an.mime_type,
         an.tamanho_bytes::float8 AS tamanho_bytes,
         to_char(an.enviado_em, 'DD/MM/YYYY HH24:MI') AS enviado_em,
         '${ANEXO_URL_BASE}' || an.nome_arquivo AS url
    FROM ${T.anexo} an`;

/**
 * Exclui registros de uma tabela de itens junto com os anexos ligados a eles.
 * Deve rodar dentro de uma transação.
 */
export async function excluirComAnexos(
  client: Db,
  { tabela, anexoTipo }: { tabela: string; anexoTipo?: string },
  ids: number[],
): Promise<{ excluidos: number }> {
  if (anexoTipo) {
    await client.query(
      `DELETE FROM ${T.anexo} WHERE entidade_tipo = $1 AND entidade_id = ANY($2::int[])`,
      [anexoTipo, ids],
    );
  }
  const r = await client.query(`DELETE FROM ${tabela} WHERE id = ANY($1::int[])`, [ids]);
  return { excluidos: r.rowCount ?? 0 };
}
