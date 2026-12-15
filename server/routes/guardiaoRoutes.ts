import express from "express";
import multer from "multer";
import path from "path";
import type { Pool, PoolClient } from "pg";

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || "imagem"));
  return base.replace(/[\r\n\0<>:"/\\|?*]+/g, "_").trim().slice(0, 240) || "imagem";
}

function normalizeSafeWebsite(raw: unknown): { value: string; valid: boolean } {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { value: "", valid: true };
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { value: "", valid: false };
    }
    return { value: parsed.toString(), valid: true };
  } catch {
    return { value: "", valid: false };
  }
}

function normalizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = String(item || "").trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export async function ensureGuardiaoTables(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS re_guardiao_companies (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      description TEXT DEFAULT '',
      website VARCHAR(500) DEFAULT '',
      contact_name VARCHAR(255) DEFAULT '',
      phone VARCHAR(80) DEFAULT '',
      email VARCHAR(255) DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_guardiao_awards (
      id SERIAL PRIMARY KEY,
      award_edition VARCHAR(200) NOT NULL,
      award_year INTEGER,
      awardee_name VARCHAR(300) NOT NULL,
      category VARCHAR(80) NOT NULL DEFAULT 'Pública',
      system_description TEXT DEFAULT '',
      alternative_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
      non_potable_uses JSONB NOT NULL DEFAULT '[]'::jsonb,
      treatment_technology VARCHAR(300) DEFAULT '',
      implementation_date VARCHAR(30) DEFAULT '',
      company_id INTEGER REFERENCES re_guardiao_companies(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_guardiao_media (
      id SERIAL PRIMARY KEY,
      award_id INTEGER NOT NULL REFERENCES re_guardiao_awards(id) ON DELETE CASCADE,
      file_name VARCHAR(300) NOT NULL,
      mime_type VARCHAR(150) DEFAULT '',
      file_size BIGINT NOT NULL DEFAULT 0,
      caption TEXT DEFAULT '',
      file_data BYTEA,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_year ON re_guardiao_awards(award_year);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_category ON re_guardiao_awards(category);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_company ON re_guardiao_awards(company_id);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_media_award_id ON re_guardiao_media(award_id);
  `);
}

async function fetchHydratedAwards(pool: Pool, singleId?: number) {
  const queryText = `
    SELECT a.*,
           c.name AS company_name,
           c.description AS company_description,
           c.website AS company_website,
           c.contact_name AS company_contact_name,
           c.phone AS company_phone,
           c.email AS company_email
    FROM re_guardiao_awards a
    LEFT JOIN re_guardiao_companies c ON c.id = a.company_id
    ${singleId ? "WHERE a.id = $1" : "ORDER BY COALESCE(a.award_year, 0) DESC, a.id DESC"}
  `;
  const awardsRes = singleId
    ? await pool.query(queryText, [singleId])
    : await pool.query(queryText);

  if (awardsRes.rows.length === 0) return [];

  const awardIds = awardsRes.rows.map((r) => Number(r.id));
  const mediaRes = await pool.query(
    `SELECT id, award_id, file_name, mime_type, file_size, caption, created_at
     FROM re_guardiao_media
     WHERE award_id = ANY($1::int[])
     ORDER BY id ASC`,
    [awardIds]
  );

  const imagesByAward = new Map<number, any[]>();
  for (const row of mediaRes.rows) {
    const aid = Number(row.award_id);
    if (!imagesByAward.has(aid)) imagesByAward.set(aid, []);
    imagesByAward.get(aid)!.push({
      id: Number(row.id),
      award_id: aid,
      file_name: row.file_name,
      mime_type: row.mime_type || "",
      file_size: Number(row.file_size || 0),
      caption: row.caption || "",
      url: `/api/reg/guardiao/media/${row.id}`,
      created_at: row.created_at,
    });
  }

  return awardsRes.rows.map((row) => {
    const id = Number(row.id);
    const companyId = row.company_id !== null && row.company_id !== undefined ? Number(row.company_id) : null;
    const altSources = Array.isArray(row.alternative_sources) ? row.alternative_sources : [];
    const uses = Array.isArray(row.non_potable_uses) ? row.non_potable_uses : [];

    return {
      id,
      award_edition: row.award_edition || "",
      award_year: row.award_year !== null && row.award_year !== undefined ? Number(row.award_year) : null,
      awardee_name: row.awardee_name || "",
      category: row.category || "Pública",
      system_description: row.system_description || "",
      alternative_sources: altSources,
      non_potable_uses: uses,
      treatment_technology: row.treatment_technology || "",
      implementation_date: row.implementation_date || "",
      company_id: companyId,
      company: companyId
        ? {
            id: companyId,
            name: row.company_name || "",
            description: row.company_description || "",
            website: row.company_website || "",
            contact_name: row.company_contact_name || "",
            phone: row.company_phone || "",
            email: row.company_email || "",
          }
        : null,
      images: imagesByAward.get(id) || [],
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
}

export function createGuardiaoRouter(getDbPool: () => Pool): express.Router {
  const router = express.Router();
  const initializedPools = new WeakMap<Pool, Promise<void>>();

  async function ensurePoolReady(pool: Pool): Promise<void> {
    let pending = initializedPools.get(pool);
    if (!pending) {
      pending = (async () => {
        const client = await pool.connect();
        try {
          await ensureGuardiaoTables(client);
        } finally {
          client.release();
        }
      })().catch((err) => {
        initializedPools.delete(pool);
        throw err;
      });
      initializedPools.set(pool, pending);
    }
    await pending;
  }

  router.use(async (_req, res, next) => {
    try {
      const pool = getDbPool();
      await ensurePoolReady(pool);
      next();
    } catch (error: any) {
      console.error("Erro ao inicializar tabelas do Prêmio Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao preparar tabelas do Prêmio Guardião da Água no banco de dados." });
    }
  });

  const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024, files: 20 },
  });

  // ==========================================
  // EMPRESAS RESPONSÁVEIS DE SISTEMAS NÃO POTÁVEIS
  // ==========================================
  router.get("/companies", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(`
        SELECT c.id, c.name, COALESCE(c.description, '') AS description,
               COALESCE(c.website, '') AS website,
               COALESCE(c.contact_name, '') AS contact_name,
               COALESCE(c.phone, '') AS phone,
               COALESCE(c.email, '') AS email,
               c.created_at, c.updated_at,
               COUNT(a.id)::int AS award_count
        FROM re_guardiao_companies c
        LEFT JOIN re_guardiao_awards a ON a.company_id = c.id
        GROUP BY c.id
        ORDER BY c.name ASC
      `);
      res.json({
        success: true,
        data: result.rows.map((r) => ({
          id: Number(r.id),
          name: r.name,
          description: r.description || "",
          website: r.website || "",
          contact_name: r.contact_name || "",
          phone: r.phone || "",
          email: r.email || "",
          award_count: Number(r.award_count || 0),
          created_at: r.created_at,
          updated_at: r.updated_at,
        })),
      });
    } catch (error: any) {
      console.error("Erro ao listar empresas do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar empresas responsáveis." });
    }
  });

  router.post("/companies", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      if (!name) {
        return res.status(400).json({ success: false, error: "Nome da empresa é obrigatório." });
      }
      const siteCheck = normalizeSafeWebsite(req.body?.website);
      if (!siteCheck.valid) {
        return res.status(400).json({ success: false, error: "Informe um endereço de site válido (http:// ou https://)." });
      }
      const pool = getDbPool();
      const result = await pool.query(
        `INSERT INTO re_guardiao_companies (name, description, website, contact_name, phone, email)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, name, description, website, contact_name, phone, email, created_at, updated_at`,
        [
          name,
          String(req.body?.description || "").trim(),
          siteCheck.value,
          String(req.body?.contact_name || "").trim(),
          String(req.body?.phone || "").trim(),
          String(req.body?.email || "").trim(),
        ]
      );
      const r = result.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(r.id),
          name: r.name,
          description: r.description || "",
          website: r.website || "",
          contact_name: r.contact_name || "",
          phone: r.phone || "",
          email: r.email || "",
          award_count: 0,
          created_at: r.created_at,
          updated_at: r.updated_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao cadastrar empresa responsável:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar empresa responsável." });
    }
  });

  router.put("/companies/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de empresa inválido." });
    try {
      const name = String(req.body?.name || "").trim();
      if (!name) {
        return res.status(400).json({ success: false, error: "Nome da empresa é obrigatório." });
      }
      const siteCheck = normalizeSafeWebsite(req.body?.website);
      if (!siteCheck.valid) {
        return res.status(400).json({ success: false, error: "Informe um endereço de site válido (http:// ou https://)." });
      }
      const pool = getDbPool();
      const result = await pool.query(
        `UPDATE re_guardiao_companies
         SET name = $1, description = $2, website = $3, contact_name = $4, phone = $5, email = $6, updated_at = NOW()
         WHERE id = $7
         RETURNING id, name, description, website, contact_name, phone, email, created_at, updated_at`,
        [
          name,
          String(req.body?.description || "").trim(),
          siteCheck.value,
          String(req.body?.contact_name || "").trim(),
          String(req.body?.phone || "").trim(),
          String(req.body?.email || "").trim(),
          id,
        ]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Empresa não encontrada." });
      }
      const r = result.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(r.id),
          name: r.name,
          description: r.description || "",
          website: r.website || "",
          contact_name: r.contact_name || "",
          phone: r.phone || "",
          email: r.email || "",
          created_at: r.created_at,
          updated_at: r.updated_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar empresa responsável:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar empresa responsável." });
    }
  });

  router.delete("/companies/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de empresa inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_guardiao_companies WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir empresa responsável:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir empresa responsável." });
    }
  });

  // ==========================================
  // PREMIADOS — PRÊMIO GUARDIÃO DA ÁGUA
  // ==========================================
  router.get("/awards", async (_req, res) => {
    try {
      const pool = getDbPool();
      const awards = await fetchHydratedAwards(pool);
      res.json({ success: true, data: awards });
    } catch (error: any) {
      console.error("Erro ao listar premiados do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar registros do Prêmio Guardião da Água." });
    }
  });

  router.post("/awards", async (req, res) => {
    try {
      const awardEdition = String(req.body?.award_edition || "").trim();
      const awardeeName = String(req.body?.awardee_name || "").trim();
      if (!awardEdition || !awardeeName) {
        return res.status(400).json({
          success: false,
          error: "Premiação e nome da instituição premiada são obrigatórios.",
        });
      }
      const awardYear = parseOptionalInt(req.body?.award_year);
      const category = String(req.body?.category || "Pública").trim() || "Pública";
      const systemDescription = String(req.body?.system_description || "").trim();
      const alternativeSources = normalizeStringArray(req.body?.alternative_sources);
      const nonPotableUses = normalizeStringArray(req.body?.non_potable_uses);
      const treatmentTechnology = String(req.body?.treatment_technology || "").trim();
      const implementationDate = String(req.body?.implementation_date || "").trim().slice(0, 30);
      const companyId = parseOptionalInt(req.body?.company_id);

      const pool = getDbPool();
      const ins = await pool.query(
        `INSERT INTO re_guardiao_awards (
          award_edition, award_year, awardee_name, category, system_description,
          alternative_sources, non_potable_uses, treatment_technology,
          implementation_date, company_id
        ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10)
        RETURNING id`,
        [
          awardEdition,
          awardYear,
          awardeeName,
          category,
          systemDescription,
          JSON.stringify(alternativeSources),
          JSON.stringify(nonPotableUses),
          treatmentTechnology,
          implementationDate,
          companyId,
        ]
      );

      const createdId = Number(ins.rows[0].id);
      const hydrated = await fetchHydratedAwards(pool, createdId);
      res.json({ success: true, data: hydrated[0] || { id: createdId } });
    } catch (error: any) {
      console.error("Erro ao cadastrar premiado Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar registro do Prêmio Guardião da Água." });
    }
  });

  router.put("/awards/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de registro inválido." });

    try {
      const awardEdition = String(req.body?.award_edition || "").trim();
      const awardeeName = String(req.body?.awardee_name || "").trim();
      if (!awardEdition || !awardeeName) {
        return res.status(400).json({
          success: false,
          error: "Premiação e nome da instituição premiada são obrigatórios.",
        });
      }
      const awardYear = parseOptionalInt(req.body?.award_year);
      const category = String(req.body?.category || "Pública").trim() || "Pública";
      const systemDescription = String(req.body?.system_description || "").trim();
      const alternativeSources = normalizeStringArray(req.body?.alternative_sources);
      const nonPotableUses = normalizeStringArray(req.body?.non_potable_uses);
      const treatmentTechnology = String(req.body?.treatment_technology || "").trim();
      const implementationDate = String(req.body?.implementation_date || "").trim().slice(0, 30);
      const companyId = parseOptionalInt(req.body?.company_id);

      const pool = getDbPool();
      const upd = await pool.query(
        `UPDATE re_guardiao_awards
         SET award_edition = $1, award_year = $2, awardee_name = $3, category = $4,
             system_description = $5, alternative_sources = $6::jsonb, non_potable_uses = $7::jsonb,
             treatment_technology = $8, implementation_date = $9, company_id = $10, updated_at = NOW()
         WHERE id = $11
         RETURNING id`,
        [
          awardEdition,
          awardYear,
          awardeeName,
          category,
          systemDescription,
          JSON.stringify(alternativeSources),
          JSON.stringify(nonPotableUses),
          treatmentTechnology,
          implementationDate,
          companyId,
          id,
        ]
      );
      if (upd.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Registro não encontrado." });
      }

      if (Array.isArray(req.body?.image_captions)) {
        for (const item of req.body.image_captions) {
          const mediaId = parseOptionalInt(item?.id);
          if (!mediaId) continue;
          const caption = String(item?.caption ?? "").trim().slice(0, 500);
          await pool.query(
            "UPDATE re_guardiao_media SET caption = $1 WHERE id = $2 AND award_id = $3",
            [caption, mediaId, id]
          );
        }
      }

      const hydrated = await fetchHydratedAwards(pool, id);
      res.json({ success: true, data: hydrated[0] });
    } catch (error: any) {
      console.error("Erro ao atualizar premiado Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar registro do Prêmio Guardião da Água." });
    }
  });

  router.delete("/awards/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de registro inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_guardiao_awards WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir premiado Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir registro." });
    }
  });

  // ==========================================
  // IMAGENS DOS SISTEMAS
  // ==========================================
  router.post("/awards/:id/images", imageUpload.array("files", 20), async (req, res) => {
    const awardId = parseOptionalInt(req.params.id);
    if (!awardId) return res.status(400).json({ success: false, error: "ID de registro inválido." });

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, error: "Nenhuma imagem enviada." });
    }

    let captionsList: string[] = [];
    if (typeof req.body?.captions === "string" && req.body.captions.trim()) {
      try {
        const parsed = JSON.parse(req.body.captions);
        if (Array.isArray(parsed)) {
          captionsList = parsed.map((c) => String(c ?? "").trim().slice(0, 500));
        }
      } catch {
        captionsList = [req.body.captions.trim().slice(0, 500)];
      }
    } else if (Array.isArray(req.body?.captions)) {
      captionsList = req.body.captions.map((c: unknown) => String(c ?? "").trim().slice(0, 500));
    }

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_guardiao_awards WHERE id = $1", [awardId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Registro não encontrado." });
      }

      const inserted: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const cleanName = sanitizeFileName(file.originalname);
        const ext = path.extname(cleanName).toLowerCase();
        if (!ALLOWED_IMAGE_EXT.has(ext) || !String(file.mimetype || "").toLowerCase().startsWith("image/")) {
          return res.status(400).json({
            success: false,
            error: `"${cleanName}" não é uma imagem válida (PNG, JPG, WEBP ou GIF).`,
          });
        }
        const caption = captionsList[i] || "";
        const ins = await pool.query(
          `INSERT INTO re_guardiao_media (award_id, file_name, mime_type, file_size, caption, file_data)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, award_id, file_name, mime_type, file_size, caption, created_at`,
          [awardId, cleanName, file.mimetype || "image/jpeg", file.size, caption, file.buffer]
        );
        const row = ins.rows[0];
        inserted.push({
          id: Number(row.id),
          award_id: Number(row.award_id),
          file_name: row.file_name,
          mime_type: row.mime_type || "",
          file_size: Number(row.file_size || 0),
          caption: row.caption || "",
          url: `/api/reg/guardiao/media/${row.id}`,
          created_at: row.created_at,
        });
      }

      res.json({ success: true, data: inserted });
    } catch (error: any) {
      console.error("Erro ao enviar imagens do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar imagens do sistema." });
    }
  });

  router.put("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const caption = String(req.body?.caption ?? "").trim().slice(0, 500);
      const pool = getDbPool();
      const upd = await pool.query(
        `UPDATE re_guardiao_media
         SET caption = $1
         WHERE id = $2
         RETURNING id, award_id, file_name, mime_type, file_size, caption, created_at`,
        [caption, id]
      );
      if (upd.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Imagem não encontrada." });
      }
      const row = upd.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          award_id: Number(row.award_id),
          file_name: row.file_name,
          mime_type: row.mime_type || "",
          file_size: Number(row.file_size || 0),
          caption: row.caption || "",
          url: `/api/reg/guardiao/media/${row.id}`,
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar legenda da imagem do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar legenda da imagem." });
    }
  });

  router.get("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT file_name, mime_type, file_data FROM re_guardiao_media WHERE id = $1",
        [id]
      );
      if (result.rows.length === 0 || !result.rows[0].file_data) {
        return res.status(404).json({ success: false, error: "Imagem não encontrada." });
      }
      const row = result.rows[0];
      const safeName = sanitizeFileName(row.file_name);
      res.setHeader("Content-Type", row.mime_type || "image/jpeg");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`);
      res.send(row.file_data);
    } catch (error: any) {
      console.error("Erro ao recuperar imagem do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao recuperar imagem." });
    }
  });

  router.delete("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_guardiao_media WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir imagem do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir imagem." });
    }
  });

  return router;
}
