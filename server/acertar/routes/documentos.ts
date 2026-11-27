// Acervo de documentos importados (scripts/acertar/importar-acervo.ts), abas das planilhas e séries de dados.
// Somente leitura: o acervo é alimentado pelo script de importação (sem duplicatas por conteúdo).
import { Router } from "express";
import { pool, one, T } from "../db.js";
import { wrap, badRequest, notFound } from "../lib/http.js";
import { idParam, int } from "../lib/validate.js";

const router = Router();

// A Vercel limita a resposta a 4,5 MB: o conteúdo é baixado em partes e remontado no navegador.
const PARTE_BYTES = 3.5 * 1024 * 1024;
const LINHAS_POR_BLOCO = 200; // igual ao script de importação

const DOCUMENTO_SELECT = `
  SELECT d.id, d.nome, d.extensao, d.mime_type, d.categoria, d.processo_id, p.nome AS processo,
         d.anos, d.mes, d.indicadores, d.paginas, d.tamanho_bytes::float8 AS tamanho_bytes,
         (d.texto IS NOT NULL) AS tem_texto,
         o.copias, o.pastas,
         (SELECT count(*)::int FROM ${T.planilha_aba} a WHERE a.documento_id = d.id) AS abas,
         (SELECT count(*)::int FROM ${T.serie_valor} s WHERE s.documento_id = d.id) AS valores
    FROM ${T.documento} d
    LEFT JOIN ${T.processo} p ON p.id = d.processo_id
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS copias, coalesce(array_agg(DISTINCT pasta ORDER BY pasta), '{}') AS pastas
        FROM ${T.documento_origem} WHERE documento_id = d.id) o`;

const intOpt = (v: unknown, label: string, min: number, max: number, padrao: number): number => {
  if (v === undefined || v === "") return padrao;
  try {
    return int(v, label, min, max) as number;
  } catch (e: any) {
    throw badRequest(e.message);
  }
};

/** Texto de busca: mínimo 3 caracteres; curingas do LIKE escapados. */
function termo(v: unknown): string {
  const q = String(v ?? "").trim();
  if (q.length < 3) throw badRequest("Digite ao menos 3 caracteres para buscar");
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

// ---------- resumo do acervo ----------
router.get("/acervo/resumo", wrap(async (_req, res) => {
  const r = await one(
    `SELECT
       (SELECT count(*)::int FROM ${T.documento}) AS documentos,
       (SELECT count(*)::int FROM ${T.documento_origem}) AS copias,
       (SELECT count(*)::int FROM ${T.documento_origem} WHERE zip IS NULL) AS arquivos_soltos,
       (SELECT count(DISTINCT pasta || '/' || zip)::int FROM ${T.documento_origem} WHERE zip IS NOT NULL) AS zips,
       (SELECT coalesce(sum(tamanho_bytes), 0)::float8 FROM ${T.documento}) AS bytes_unicos,
       (SELECT coalesce(sum(tamanho_bytes), 0)::float8 FROM ${T.documento_origem} WHERE zip IS NULL) AS bytes_recebidos,
       (SELECT count(*)::int FROM ${T.planilha_aba}) AS abas,
       (SELECT coalesce(sum(linhas), 0)::int FROM ${T.planilha_aba}) AS linhas,
       (SELECT count(*)::int FROM ${T.serie_valor}) AS valores,
       (SELECT coalesce(sum(paginas), 0)::int FROM ${T.documento}) AS paginas,
       (SELECT coalesce(json_agg(x ORDER BY x.pasta), '[]') FROM (
          SELECT pasta, count(*)::int AS copias, count(DISTINCT documento_id)::int AS documentos
            FROM ${T.documento_origem} GROUP BY pasta) x) AS por_pasta,
       (SELECT coalesce(json_agg(x ORDER BY x.documentos DESC, x.categoria), '[]') FROM (
          SELECT categoria, count(*)::int AS documentos FROM ${T.documento} GROUP BY categoria) x) AS por_categoria,
       (SELECT coalesce(json_agg(x ORDER BY x.documentos DESC, x.processo NULLS LAST), '[]') FROM (
          SELECT d.processo_id, p.nome AS processo, count(*)::int AS documentos
            FROM ${T.documento} d LEFT JOIN ${T.processo} p ON p.id = d.processo_id
           GROUP BY d.processo_id, p.nome) x) AS por_processo,
       (SELECT coalesce(json_agg(x ORDER BY x.ano), '[]') FROM (
          SELECT a AS ano, count(*)::int AS documentos FROM ${T.documento}, unnest(anos) a GROUP BY a) x) AS por_ano,
       (SELECT coalesce(json_agg(x ORDER BY x.documentos DESC), '[]') FROM (
          SELECT extensao, count(*)::int AS documentos, sum(tamanho_bytes)::float8 AS bytes
            FROM ${T.documento} GROUP BY extensao) x) AS por_tipo`,
  );
  res.json(r);
}));

// ---------- lista ----------
router.get("/documentos", wrap(async (_req, res) => {
  const { rows } = await pool.query(`${DOCUMENTO_SELECT} ORDER BY d.nome, d.id`);
  res.json(rows);
}));

// ---------- busca no conteúdo (texto dos PDFs, células das planilhas e nomes) ----------
router.get("/documentos/busca", wrap(async (req, res) => {
  const q = termo(req.query.q);
  const { rows } = await pool.query(
    `SELECT documento_id, onde, trecho FROM (
       SELECT d.id AS documento_id, 'nome' AS onde, d.nome AS trecho, 0 AS ordem
         FROM ${T.documento} d WHERE d.nome ILIKE $1 OR d.categoria ILIKE $1
       UNION ALL
       SELECT d.id, 'texto',
              regexp_replace(substring(d.texto FROM greatest(strpos(lower(d.texto), lower($2)) - 90, 1) FOR 240), '\\s+', ' ', 'g'), 1
         FROM ${T.documento} d WHERE d.texto ILIKE $1
       UNION ALL
       (SELECT DISTINCT ON (a.documento_id) a.documento_id, 'planilha',
              a.nome || ' · linha ' || (r.value ->> 0) || ': ' ||
              left(array_to_string(ARRAY(SELECT c FROM jsonb_array_elements_text(r.value -> 1) c WHERE c IS NOT NULL), ' | '), 200),
              2
         FROM ${T.planilha_bloco} b
         JOIN ${T.planilha_aba} a ON a.id = b.aba_id
         CROSS JOIN LATERAL jsonb_array_elements(b.linhas) r
        WHERE b.linhas::text ILIKE $1 AND (r.value -> 1)::text ILIKE $1
        ORDER BY a.documento_id, a.ordem, b.bloco)
     ) x
     ORDER BY documento_id, ordem`,
    [q, String(req.query.q).trim()],
  );
  // um resultado por documento (o mais relevante: nome > texto > planilha)
  const vistos = new Set<number>();
  res.json(rows.filter((r: any) => !vistos.has(r.documento_id) && vistos.add(r.documento_id)));
}));

// ---------- detalhe ----------
router.get("/documentos/:id", wrap(async (req, res) => {
  const id = idParam(req);
  const doc = await one(`${DOCUMENTO_SELECT} WHERE d.id = $1`, [id]);
  if (!doc) throw notFound("Documento não encontrado");
  const [extra, origens, abas, series] = await Promise.all([
    one(
      `SELECT octet_length(conteudo)::float8 AS armazenado_bytes, compressao,
              to_char(importado_em, 'DD/MM/YYYY HH24:MI') AS importado_em,
              left(texto, 8000) AS texto_inicio, coalesce(length(texto), 0)::int AS texto_tamanho
         FROM ${T.documento} WHERE id = $1`,
      [id],
    ),
    pool.query(
      `SELECT pasta, caminho, zip, tamanho_bytes::float8 AS tamanho_bytes
         FROM ${T.documento_origem} WHERE documento_id = $1 ORDER BY pasta, zip NULLS FIRST, caminho`,
      [id],
    ),
    pool.query(
      `SELECT id, ordem, nome, linhas, colunas FROM ${T.planilha_aba} WHERE documento_id = $1 ORDER BY ordem`,
      [id],
    ),
    pool.query(
      `SELECT s.codigo, s.nome, s.unidade, count(*)::int AS valores,
              min(v.ano)::int AS ano_inicio, max(v.ano)::int AS ano_fim
         FROM ${T.serie_valor} v JOIN ${T.serie} s ON s.codigo = v.codigo
        WHERE v.documento_id = $1 GROUP BY s.codigo, s.nome, s.unidade, s.ordem ORDER BY s.ordem`,
      [id],
    ),
  ]);
  res.json({
    ...doc,
    ...extra,
    partes: Math.max(1, Math.ceil(extra.armazenado_bytes / PARTE_BYTES)),
    origens: origens.rows,
    abas_lista: abas.rows,
    series: series.rows,
  });
}));

// ---------- conteúdo (em partes; o cabeçalho diz quantas são e se vem em gzip) ----------
router.get("/documentos/:id/arquivo", wrap(async (req, res) => {
  const id = idParam(req);
  const parte = intOpt(req.query.parte, "parte", 0, 100000, 0);
  const r = await one(
    `SELECT mime_type, compressao, octet_length(conteudo)::float8 AS total,
            substring(conteudo FROM $2::int FOR $3::int) AS dados
       FROM ${T.documento} WHERE id = $1`,
    [id, parte * PARTE_BYTES + 1, PARTE_BYTES],
  );
  if (!r) throw notFound("Documento não encontrado");
  const partes = Math.max(1, Math.ceil(r.total / PARTE_BYTES));
  if (parte >= partes) throw notFound("Parte inexistente");
  res.set({
    "Content-Type": "application/octet-stream",
    "Content-Length": String(r.dados.length),
    "X-Partes": String(partes),
    "X-Compressao": r.compressao ?? "",
    "X-Mime-Type": r.mime_type,
    "Access-Control-Expose-Headers": "X-Partes, X-Compressao, X-Mime-Type",
    "Cache-Control": "private, max-age=3600",
  });
  res.end(r.dados);
}));

// ---------- linhas de uma aba (paginadas; filtro opcional por texto) ----------
router.get("/planilhas/:id/linhas", wrap(async (req, res) => {
  const id = idParam(req);
  const inicio = intOpt(req.query.inicio, "inicio", 0, 10_000_000, 0);
  const limite = intOpt(req.query.limite, "limite", 1, 500, 100);
  const aba = await one(`SELECT id, documento_id, nome, linhas, colunas FROM ${T.planilha_aba} WHERE id = $1`, [id]);
  if (!aba) throw notFound("Aba não encontrada");

  if (req.query.q !== undefined && String(req.query.q).trim() !== "") {
    const q = termo(req.query.q);
    const { rows } = await pool.query(
      `SELECT r.value AS linha, count(*) OVER()::int AS total
         FROM ${T.planilha_bloco} b
         CROSS JOIN LATERAL jsonb_array_elements(b.linhas) WITH ORDINALITY r(value, i)
        WHERE b.aba_id = $1 AND b.linhas::text ILIKE $2 AND (r.value -> 1)::text ILIKE $2
        ORDER BY b.bloco, r.i
        OFFSET $3 LIMIT $4`,
      [id, q, inicio, limite],
    );
    return res.json({ aba, total: rows[0]?.total ?? 0, inicio, linhas: rows.map((r: any) => r.linha) });
  }

  const b0 = Math.floor(inicio / LINHAS_POR_BLOCO);
  const b1 = Math.floor((inicio + limite - 1) / LINHAS_POR_BLOCO);
  const { rows } = await pool.query(
    `SELECT linhas FROM ${T.planilha_bloco} WHERE aba_id = $1 AND bloco BETWEEN $2 AND $3 ORDER BY bloco`,
    [id, b0, b1],
  );
  const todas = rows.flatMap((r: any) => r.linhas);
  const desloc = inicio - b0 * LINHAS_POR_BLOCO;
  res.json({ aba, total: aba.linhas, inicio, linhas: todas.slice(desloc, desloc + limite) });
}));

// ---------- séries ----------
router.get("/series", wrap(async (_req, res) => {
  const [series, valores] = await Promise.all([
    pool.query(
      `SELECT s.codigo, s.nome, s.grupo, s.unidade, s.agregacao,
              coalesce((SELECT json_agg(json_build_object('id', d.id, 'nome', d.nome) ORDER BY d.nome)
                          FROM ${T.documento} d
                         WHERE d.id IN (SELECT DISTINCT documento_id FROM ${T.serie_valor} WHERE codigo = s.codigo)),
                       '[]') AS documentos
         FROM ${T.serie} s ORDER BY s.ordem, s.codigo`,
    ),
    // compacto: [codigo, dimensao, ano, mes, valor]
    pool.query(
      `SELECT json_build_array(codigo, dimensao, ano, mes, valor::float8) AS v
         FROM ${T.serie_valor} ORDER BY codigo, dimensao, ano, mes`,
    ),
  ]);
  res.json({ series: series.rows, valores: valores.rows.map((r: any) => r.v) });
}));

export default router;
