// Anexos (upload manual de arquivos) ligados a solicitação, evidência ou auditoria.
// O conteúdo fica no banco (anexo.conteudo): a Vercel não tem disco persistente.
import { Router } from "express";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { extname } from "node:path";
import { pool, tx, T } from "../db.js";
import { wrap, badRequest, notFound } from "../lib/http.js";
import { ANEXO_SELECT, MAX_ANEXO_BYTES } from "../lib/uploads.js";
import { parseId } from "../lib/validate.js";
import { usuarioIdDe } from "../usuario.js";

const router = Router();

const ENTIDADES: Record<string, { tabela: string; naoEncontrado: string }> = {
  solicitacao: { tabela: T.solicitacao_informacao, naoEncontrado: "Solicitação não encontrada" },
  evidencia: { tabela: T.evidencia_substantiva, naoEncontrado: "Evidência não encontrada" },
  auditoria: { tabela: T.auditoria, naoEncontrado: "Auditoria não encontrada" },
};

function tipoDe(v: unknown): string {
  if (typeof v !== "string" || !Object.hasOwn(ENTIDADES, v)) {
    throw badRequest('Parâmetro "tipo" inválido: use solicitacao, evidencia ou auditoria');
  }
  return v;
}

/** O multer decodifica o nome do arquivo como latin1; navegadores enviam UTF-8. */
function nomeOriginal(nome: string): string {
  if (/[^\u0000-ÿ]/.test(nome)) return nome;
  const utf8 = Buffer.from(nome, "latin1").toString("utf8");
  return utf8.includes("�") ? nome : utf8;
}

/** Nome único (UUID + extensão) — identifica o anexo na URL de download. */
function nomeArquivo(original: string): string {
  const ext = extname(original).toLowerCase();
  return `${randomUUID()}${/^\.[a-z0-9]{1,10}$/.test(ext) ? ext : ""}`;
}

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_ANEXO_BYTES } }).array("arquivos", 20);

router.get("/anexos", wrap(async (req, res) => {
  const tipo = tipoDe(req.query.tipo);
  const id = parseId(req.query.id, "id");
  const { rows } = await pool.query(
    `${ANEXO_SELECT} WHERE an.entidade_tipo = $1 AND an.entidade_id = $2 ORDER BY an.enviado_em DESC, an.id DESC`,
    [tipo, id],
  );
  res.json(rows);
}));

router.post("/anexos", upload, wrap(async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const tipo = tipoDe(req.body?.tipo);
  const id = parseId(req.body?.id, "id");
  if (!files.length) throw badRequest("Nenhum arquivo enviado");
  const ent = ENTIDADES[tipo];
  const nomes = files.map((f) => nomeOriginal(f.originalname));
  const enviadoPor = await usuarioIdDe(req);
  const rows = await tx(async (c) => {
    const existe = await c.query(`SELECT 1 FROM ${ent.tabela} WHERE id = $1`, [id]);
    if (!existe.rowCount) throw notFound(ent.naoEncontrado);
    const ins = await c.query(
      `INSERT INTO ${T.anexo}
              (entidade_tipo, entidade_id, nome_original, nome_arquivo, mime_type, tamanho_bytes, conteudo, enviado_por)
       SELECT $1, $2, v.nome_original, v.nome_arquivo, v.mime_type, v.tamanho, v.conteudo, $3
         FROM unnest($4::text[], $5::text[], $6::text[], $7::bigint[], $8::bytea[])
              WITH ORDINALITY AS v(nome_original, nome_arquivo, mime_type, tamanho, conteudo, ord)
        ORDER BY v.ord
       RETURNING id`,
      [
        tipo, id, enviadoPor,
        nomes,
        nomes.map(nomeArquivo),
        files.map((f) => f.mimetype || null),
        files.map((f) => f.size),
        files.map((f) => f.buffer),
      ],
    );
    const sel = await c.query(`${ANEXO_SELECT} WHERE an.id = ANY($1::int[]) ORDER BY an.id`, [ins.rows.map((r: any) => r.id)]);
    return sel.rows;
  });
  res.status(201).json(rows);
}));

router.delete("/anexos/:id", wrap(async (req, res) => {
  const id = parseId(req.params.id);
  const r = await pool.query(`DELETE FROM ${T.anexo} WHERE id = $1`, [id]);
  if (!r.rowCount) throw notFound("Anexo não encontrado");
  res.status(204).end();
}));

// Tipos seguros para abrir no navegador; o resto é baixado (evita HTML/SVG executando no domínio do app).
const INLINE = /^(application\/pdf|image\/(png|jpe?g|gif|webp)|text\/plain)$/i;

/** GET /uploads/:nome — conteúdo do anexo (o nome é um UUID); exige a sessão do sistema. */
router.get("/uploads/:nome", wrap(async (req, res) => {
  const nome = String(req.params.nome ?? "");
  if (!/^[0-9a-f-]{36}(\.[a-z0-9]{1,10})?$/.test(nome)) throw notFound("Arquivo não encontrado");
  const { rows } = await pool.query(
    `SELECT nome_original, mime_type, conteudo FROM ${T.anexo} WHERE nome_arquivo = $1 AND conteudo IS NOT NULL`,
    [nome],
  );
  if (!rows.length) throw notFound("Arquivo não encontrado");
  const { nome_original, mime_type, conteudo } = rows[0];
  const tipo = mime_type || "application/octet-stream";
  const modo = INLINE.test(tipo) ? "inline" : "attachment";
  res.set({
    "Content-Type": tipo,
    "Content-Length": String(conteudo.length),
    "Content-Disposition": `${modo}; filename*=UTF-8''${encodeURIComponent(nome_original)}`,
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "sandbox",
    "Cache-Control": "private, max-age=3600",
  });
  res.end(conteudo);
}));

export default router;
