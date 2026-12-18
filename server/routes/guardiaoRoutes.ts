import express from "express";
import multer from "multer";
import path from "path";
import type { Pool, PoolClient } from "pg";

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
const ALLOWED_IMAGE_MIME = new Set(["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(val: string | null): val is string {
  if (!val || !ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function normalizeSafeImageMime(raw: unknown): string {
  const lowered = String(raw || "").toLowerCase().split(";")[0].trim();
  if (lowered === "image/jpg") return "image/jpeg";
  return ALLOWED_IMAGE_MIME.has(lowered) ? lowered : "image/jpeg";
}

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || "imagem"));
  return base.replace(/[\r\n\0<>:"/\\|?*]+/g, "_").trim().slice(0, 240) || "imagem";
}

function normalizeSafeHttpUrl(raw: unknown): { value: string; valid: boolean } {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return { value: "", valid: true };
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https?:/i.test(trimmed)) {
    return { value: "", valid: false };
  }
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

function normalizeSafeWebsite(raw: unknown): { value: string; valid: boolean } {
  return normalizeSafeHttpUrl(raw);
}

function sanitizeCoverImage(raw: unknown): { value: string; valid: boolean } {
  const val = String(raw ?? "").trim();
  if (!val) return { value: "", valid: true };
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(val)) {
    if (val.length > 5 * 1024 * 1024) {
      return { value: "", valid: false };
    }
    return { value: val, valid: true };
  }
  const urlCheck = normalizeSafeHttpUrl(val);
  if (urlCheck.valid && urlCheck.value.length <= 2000) {
    return { value: urlCheck.value, valid: true };
  }
  return { value: "", valid: false };
}

function sanitizeCoverFormat(raw: unknown): "retrato" | "paisagem" {
  return String(raw ?? "").trim().toLowerCase() === "paisagem" ? "paisagem" : "retrato";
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

function formatPresentationRow(row: any) {
  const aboutAward = String(row?.about_award || "").trim();
  return {
    id: 1,
    about_award: aboutAward,
    updated_at: row?.updated_at || null,
  };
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

    CREATE TABLE IF NOT EXISTS re_guardiao_events (
      id SERIAL PRIMARY KEY,
      award_edition VARCHAR(300) NOT NULL,
      event_date DATE,
      location VARCHAR(300) NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_guardiao_event_images (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES re_guardiao_events(id) ON DELETE CASCADE,
      file_name VARCHAR(300) NOT NULL,
      mime_type VARCHAR(150) NOT NULL DEFAULT 'image/jpeg',
      file_size BIGINT NOT NULL DEFAULT 0,
      file_data BYTEA NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      is_cover BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
      event_id INTEGER REFERENCES re_guardiao_events(id) ON DELETE SET NULL,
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

    CREATE TABLE IF NOT EXISTS re_guardiao_presentation (
      id INTEGER PRIMARY KEY DEFAULT 1,
      about_award TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_guardiao_documents (
      id SERIAL PRIMARY KEY,
      doc_source VARCHAR(30) NOT NULL CHECK (doc_source IN ('resolution', 'publication')),
      resolution_id INTEGER REFERENCES re_resolutions(id) ON DELETE CASCADE,
      publication_id INTEGER REFERENCES pu_publications(id) ON DELETE CASCADE,
      notes TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT uq_re_guardiao_doc_res UNIQUE (resolution_id),
      CONSTRAINT uq_re_guardiao_doc_pub UNIQUE (publication_id),
      CONSTRAINT chk_re_guardiao_doc_target CHECK (
        (doc_source = 'resolution' AND resolution_id IS NOT NULL AND publication_id IS NULL)
        OR
        (doc_source = 'publication' AND publication_id IS NOT NULL AND resolution_id IS NULL)
      )
    );
  `);

  // One-time migration: add event_id to pre-existing re_guardiao_awards and backfill existing award editions into re_guardiao_events
  const colCheck = await client.query(`
    SELECT 1
    FROM information_schema.columns
    WHERE table_name = 're_guardiao_awards' AND column_name = 'event_id'
    LIMIT 1
  `);
  const hadEventIdCol = colCheck.rows.length > 0;
  if (!hadEventIdCol) {
    await client.query(`
      ALTER TABLE re_guardiao_awards
      ADD COLUMN IF NOT EXISTS event_id INTEGER REFERENCES re_guardiao_events(id) ON DELETE SET NULL
    `);
  }

  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_year ON re_guardiao_awards(award_year);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_category ON re_guardiao_awards(category);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_company ON re_guardiao_awards(company_id);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_awards_event ON re_guardiao_awards(event_id);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_media_award_id ON re_guardiao_media(award_id);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_event_images_event_id ON re_guardiao_event_images(event_id);
    CREATE INDEX IF NOT EXISTS idx_re_guardiao_documents_source ON re_guardiao_documents(doc_source);
  `);

  if (!hadEventIdCol) {
    const existingEditions = await client.query(`
      SELECT DISTINCT TRIM(award_edition) AS award_edition, MAX(award_year) AS max_year
      FROM re_guardiao_awards
      WHERE TRIM(COALESCE(award_edition, '')) <> ''
      GROUP BY TRIM(award_edition)
      ORDER BY MAX(award_year) DESC NULLS LAST, TRIM(award_edition) DESC
    `);

    for (const row of existingEditions.rows) {
      const edition = String(row.award_edition || "").trim();
      if (!edition) continue;
      const existingEv = await client.query(
        `SELECT id FROM re_guardiao_events WHERE LOWER(TRIM(award_edition)) = LOWER($1) LIMIT 1`,
        [edition]
      );
      let eventId: number;
      if (existingEv.rows.length > 0) {
        eventId = Number(existingEv.rows[0].id);
      } else {
        const ins = await client.query(
          `INSERT INTO re_guardiao_events (award_edition, event_date, location, description)
           VALUES ($1, NULL, '', '')
           RETURNING id`,
          [edition]
        );
        eventId = Number(ins.rows[0].id);
      }
      await client.query(
        `UPDATE re_guardiao_awards
         SET event_id = $1
         WHERE event_id IS NULL AND LOWER(TRIM(award_edition)) = LOWER($2)`,
        [eventId, edition]
      );
    }
  }
}

async function fetchHydratedEvents(pool: Pool, singleId?: number) {
  const eventsQuery = singleId
    ? await pool.query(
        `SELECT e.id, e.award_edition,
                CASE WHEN e.event_date IS NOT NULL THEN TO_CHAR(e.event_date, 'YYYY-MM-DD') ELSE NULL END AS event_date,
                COALESCE(e.location, '') AS location,
                COALESCE(e.description, '') AS description,
                e.created_at, e.updated_at,
                COUNT(a.id)::int AS award_count
         FROM re_guardiao_events e
         LEFT JOIN re_guardiao_awards a
           ON a.event_id = e.id
           OR (a.event_id IS NULL AND LOWER(TRIM(a.award_edition)) = LOWER(TRIM(e.award_edition)))
         WHERE e.id = $1
         GROUP BY e.id`,
        [singleId]
      )
    : await pool.query(
        `SELECT e.id, e.award_edition,
                CASE WHEN e.event_date IS NOT NULL THEN TO_CHAR(e.event_date, 'YYYY-MM-DD') ELSE NULL END AS event_date,
                COALESCE(e.location, '') AS location,
                COALESCE(e.description, '') AS description,
                e.created_at, e.updated_at,
                COUNT(a.id)::int AS award_count
         FROM re_guardiao_events e
         LEFT JOIN re_guardiao_awards a
           ON a.event_id = e.id
           OR (a.event_id IS NULL AND LOWER(TRIM(a.award_edition)) = LOWER(TRIM(e.award_edition)))
         GROUP BY e.id
         ORDER BY COALESCE(e.event_date, DATE '1900-01-01') DESC, e.award_edition DESC, e.id DESC`
      );

  if (eventsQuery.rows.length === 0) return [];
  const eventIds = eventsQuery.rows.map((r) => Number(r.id));
  const imagesRes = await pool.query(
    `SELECT id, event_id, file_name, mime_type, file_size, caption,
            COALESCE(is_cover, FALSE) AS is_cover, created_at
     FROM re_guardiao_event_images
     WHERE event_id = ANY($1::int[])
     ORDER BY COALESCE(is_cover, FALSE) DESC, id ASC`,
    [eventIds]
  );

  const imagesByEvent = new Map<number, any[]>();
  for (const img of imagesRes.rows) {
    const evId = Number(img.event_id);
    const list = imagesByEvent.get(evId) || [];
    list.push({
      id: Number(img.id),
      event_id: evId,
      file_name: img.file_name,
      mime_type: img.mime_type || "image/jpeg",
      file_size: Number(img.file_size || 0),
      caption: img.caption || "",
      is_cover: Boolean(img.is_cover),
      url: `/api/reg/guardiao/event-images/${img.id}`,
      created_at: img.created_at,
    });
    imagesByEvent.set(evId, list);
  }

  return eventsQuery.rows.map((row) => {
    const imgs = imagesByEvent.get(Number(row.id)) || [];
    const explicitCover = imgs.find((i) => i.is_cover);
    return {
      id: Number(row.id),
      award_edition: row.award_edition || "",
      event_date: row.event_date || null,
      location: row.location || "",
      description: row.description || "",
      award_count: Number(row.award_count || 0),
      cover_image_id: explicitCover ? explicitCover.id : imgs[0]?.id ?? null,
      images: imgs,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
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
    const eventId = row.event_id !== null && row.event_id !== undefined ? Number(row.event_id) : null;
    const altSources = Array.isArray(row.alternative_sources) ? row.alternative_sources : [];
    const uses = Array.isArray(row.non_potable_uses) ? row.non_potable_uses : [];

    return {
      id,
      event_id: eventId,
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
      const pool = getDbPool();
      const eventId = parseOptionalInt(req.body?.event_id);
      let awardEdition = String(req.body?.award_edition || "").trim();
      let awardYear = parseOptionalInt(req.body?.award_year);

      if (eventId) {
        const evRes = await pool.query(
          `SELECT id, award_edition,
                  CASE WHEN event_date IS NOT NULL THEN TO_CHAR(event_date, 'YYYY-MM-DD') ELSE NULL END AS event_date
           FROM re_guardiao_events
           WHERE id = $1`,
          [eventId]
        );
        if (evRes.rows.length === 0) {
          return res.status(400).json({
            success: false,
            error: "Evento de premiação selecionado não foi encontrado.",
          });
        }
        awardEdition = String(evRes.rows[0].award_edition || "").trim();
        if (awardYear === null && evRes.rows[0].event_date) {
          const parsedYear = Number.parseInt(String(evRes.rows[0].event_date).slice(0, 4), 10);
          if (Number.isFinite(parsedYear)) awardYear = parsedYear;
        }
      }

      const awardeeName = String(req.body?.awardee_name || "").trim();
      if (!awardEdition || !awardeeName) {
        return res.status(400).json({
          success: false,
          error: "Premiação e nome da instituição premiada são obrigatórios.",
        });
      }
      const category = String(req.body?.category || "Pública").trim() || "Pública";
      const systemDescription = String(req.body?.system_description || "").trim();
      const alternativeSources = normalizeStringArray(req.body?.alternative_sources);
      const nonPotableUses = normalizeStringArray(req.body?.non_potable_uses);
      const treatmentTechnology = String(req.body?.treatment_technology || "").trim();
      const implementationDate = String(req.body?.implementation_date || "").trim().slice(0, 30);
      const companyId = parseOptionalInt(req.body?.company_id);

      const ins = await pool.query(
        `INSERT INTO re_guardiao_awards (
          award_edition, award_year, awardee_name, category, system_description,
          alternative_sources, non_potable_uses, treatment_technology,
          implementation_date, company_id, event_id
        ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11)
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
          eventId,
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
      const pool = getDbPool();
      const eventId = parseOptionalInt(req.body?.event_id);
      let awardEdition = String(req.body?.award_edition || "").trim();
      let awardYear = parseOptionalInt(req.body?.award_year);

      if (eventId) {
        const evRes = await pool.query(
          `SELECT id, award_edition,
                  CASE WHEN event_date IS NOT NULL THEN TO_CHAR(event_date, 'YYYY-MM-DD') ELSE NULL END AS event_date
           FROM re_guardiao_events
           WHERE id = $1`,
          [eventId]
        );
        if (evRes.rows.length === 0) {
          return res.status(400).json({
            success: false,
            error: "Evento de premiação selecionado não foi encontrado.",
          });
        }
        awardEdition = String(evRes.rows[0].award_edition || "").trim();
        if (awardYear === null && evRes.rows[0].event_date) {
          const parsedYear = Number.parseInt(String(evRes.rows[0].event_date).slice(0, 4), 10);
          if (Number.isFinite(parsedYear)) awardYear = parsedYear;
        }
      }

      const awardeeName = String(req.body?.awardee_name || "").trim();
      if (!awardEdition || !awardeeName) {
        return res.status(400).json({
          success: false,
          error: "Premiação e nome da instituição premiada são obrigatórios.",
        });
      }
      const category = String(req.body?.category || "Pública").trim() || "Pública";
      const systemDescription = String(req.body?.system_description || "").trim();
      const alternativeSources = normalizeStringArray(req.body?.alternative_sources);
      const nonPotableUses = normalizeStringArray(req.body?.non_potable_uses);
      const treatmentTechnology = String(req.body?.treatment_technology || "").trim();
      const implementationDate = String(req.body?.implementation_date || "").trim().slice(0, 30);
      const companyId = parseOptionalInt(req.body?.company_id);

      const upd = await pool.query(
        `UPDATE re_guardiao_awards
         SET award_edition = $1, award_year = $2, awardee_name = $3, category = $4,
             system_description = $5, alternative_sources = $6::jsonb, non_potable_uses = $7::jsonb,
             treatment_technology = $8, implementation_date = $9, company_id = $10, event_id = $11, updated_at = NOW()
         WHERE id = $12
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
          eventId,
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

  // ==========================================
  // EVENTOS DE PREMIAÇÃO — PRÊMIO GUARDIÃO DA ÁGUA
  // ==========================================
  router.get("/events", async (_req, res) => {
    try {
      const pool = getDbPool();
      const events = await fetchHydratedEvents(pool);
      res.json({ success: true, data: events });
    } catch (error: any) {
      console.error("Erro ao listar eventos de premiação do Guardião da Água:", error);
      res.status(500).json({ success: false, error: "Erro ao listar eventos de premiação." });
    }
  });

  router.post("/events", async (req, res) => {
    try {
      const awardEdition = String(req.body?.award_edition || "").trim().slice(0, 300);
      const location = String(req.body?.location || "").trim().slice(0, 300);
      const description = String(req.body?.description || "").trim().slice(0, 15000);
      const eventDateRaw = String(req.body?.event_date || "").trim();
      const eventDate = eventDateRaw || null;

      if (!awardEdition) {
        return res.status(400).json({ success: false, error: "Informe o nome da Premiação." });
      }
      if (!isValidIsoDate(eventDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data da Premiação válida." });
      }

      const pool = getDbPool();
      const inserted = await pool.query(
        `INSERT INTO re_guardiao_events (award_edition, event_date, location, description, updated_at)
         VALUES ($1, $2::date, $3, $4, NOW())
         RETURNING id`,
        [awardEdition, eventDate, location, description]
      );
      const [hydrated] = await fetchHydratedEvents(pool, Number(inserted.rows[0].id));
      res.status(201).json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao cadastrar evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar evento de premiação." });
    }
  });

  router.put("/events/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de evento inválido." });

    try {
      const awardEdition = String(req.body?.award_edition || "").trim().slice(0, 300);
      const location = String(req.body?.location || "").trim().slice(0, 300);
      const description = String(req.body?.description || "").trim().slice(0, 15000);
      const eventDateRaw = String(req.body?.event_date || "").trim();
      const eventDate = eventDateRaw || null;

      if (!awardEdition) {
        return res.status(400).json({ success: false, error: "Informe o nome da Premiação." });
      }
      if (!isValidIsoDate(eventDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data da Premiação válida." });
      }

      const pool = getDbPool();
      const updated = await pool.query(
        `UPDATE re_guardiao_events
         SET award_edition = $1, event_date = $2::date, location = $3, description = $4, updated_at = NOW()
         WHERE id = $5
         RETURNING id`,
        [awardEdition, eventDate, location, description, id]
      );
      if (updated.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Evento de premiação não encontrado." });
      }

      // Keep linked awardees synced with updated edition name
      await pool.query(
        `UPDATE re_guardiao_awards SET award_edition = $1, updated_at = NOW() WHERE event_id = $2`,
        [awardEdition, id]
      );

      const coverImageId = parseOptionalInt(req.body?.cover_image_id);
      if (coverImageId) {
        const ownsImage = await pool.query(
          "SELECT id FROM re_guardiao_event_images WHERE id = $1 AND event_id = $2",
          [coverImageId, id]
        );
        if (ownsImage.rows.length > 0) {
          await pool.query("UPDATE re_guardiao_event_images SET is_cover = FALSE WHERE event_id = $1", [id]);
          await pool.query(
            "UPDATE re_guardiao_event_images SET is_cover = TRUE WHERE id = $1 AND event_id = $2",
            [coverImageId, id]
          );
        }
      }

      const [hydrated] = await fetchHydratedEvents(pool, id);
      res.json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao atualizar evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar evento de premiação." });
    }
  });

  router.delete("/events/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de evento inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_guardiao_events WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir evento de premiação." });
    }
  });

  router.post("/events/:id/images", imageUpload.array("files", 20), async (req, res) => {
    const eventId = parseOptionalInt(req.params.id);
    if (!eventId) return res.status(400).json({ success: false, error: "ID de evento inválido." });

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_guardiao_events WHERE id = $1", [eventId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Evento de premiação não encontrado." });
      }

      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        return res.status(400).json({ success: false, error: "Nenhuma imagem enviada." });
      }

      let captions: string[] = [];
      if (typeof req.body?.captions === "string" && req.body.captions.trim()) {
        try {
          const parsed = JSON.parse(req.body.captions);
          if (Array.isArray(parsed)) captions = parsed.map((c) => String(c || "").trim().slice(0, 500));
        } catch {
          captions = [];
        }
      }

      const isCoverFlag = String(req.body?.is_cover || "").toLowerCase() === "true";
      const parsedCoverIndex =
        req.body?.cover_index !== undefined && req.body?.cover_index !== ""
          ? Number.parseInt(String(req.body.cover_index), 10)
          : isCoverFlag
          ? 0
          : -1;

      const inserted: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const cleanName = sanitizeFileName(file.originalname);
        const ext = path.extname(cleanName).toLowerCase();
        const rawMime = String(file.mimetype || "").toLowerCase().split(";")[0].trim();
        if (!ALLOWED_IMAGE_EXT.has(ext) || !ALLOWED_IMAGE_MIME.has(rawMime)) {
          return res.status(400).json({
            success: false,
            error: `Formato inválido para "${cleanName}". Envie imagens PNG, JPG, GIF ou WEBP.`,
          });
        }
        const safeMime = normalizeSafeImageMime(rawMime);
        const caption = captions[i] || "";
        const markAsCover = Number.isInteger(parsedCoverIndex) && parsedCoverIndex === i;
        if (markAsCover) {
          await pool.query("UPDATE re_guardiao_event_images SET is_cover = FALSE WHERE event_id = $1", [
            eventId,
          ]);
        }
        const ins = await pool.query(
          `INSERT INTO re_guardiao_event_images (event_id, file_name, mime_type, file_size, file_data, caption, is_cover)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, event_id, file_name, mime_type, file_size, caption, COALESCE(is_cover, FALSE) AS is_cover, created_at`,
          [eventId, cleanName, safeMime, file.size, file.buffer, caption, markAsCover]
        );
        const row = ins.rows[0];
        inserted.push({
          id: Number(row.id),
          event_id: Number(row.event_id),
          file_name: row.file_name,
          mime_type: row.mime_type || "image/jpeg",
          file_size: Number(row.file_size || 0),
          caption: row.caption || "",
          is_cover: Boolean(row.is_cover),
          url: `/api/reg/guardiao/event-images/${row.id}`,
          created_at: row.created_at,
        });
      }

      res.status(201).json({ success: true, data: inserted });
    } catch (error: any) {
      console.error("Erro ao enviar imagens do evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao enviar imagens do evento." });
    }
  });

  router.get("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT file_name, mime_type, file_data FROM re_guardiao_event_images WHERE id = $1",
        [id]
      );
      if (result.rows.length === 0 || !result.rows[0].file_data) {
        return res.status(404).json({ success: false, error: "Imagem não encontrada." });
      }
      const row = result.rows[0];
      const safeName = sanitizeFileName(row.file_name);
      res.setHeader("Content-Type", normalizeSafeImageMime(row.mime_type));
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(safeName)}`);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(row.file_data);
    } catch (error: any) {
      console.error("Erro ao recuperar imagem do evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar imagem do evento." });
    }
  });

  router.put("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      const existing = await pool.query(
        "SELECT id, event_id, caption, COALESCE(is_cover, FALSE) AS is_cover FROM re_guardiao_event_images WHERE id = $1",
        [id]
      );
      if (existing.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Imagem não encontrada." });
      }
      const eventId = Number(existing.rows[0].event_id);
      const nextCaption =
        req.body?.caption !== undefined
          ? String(req.body.caption ?? "").trim().slice(0, 500)
          : String(existing.rows[0].caption ?? "");
      const setCover = req.body?.is_cover === true;

      if (setCover) {
        await pool.query("UPDATE re_guardiao_event_images SET is_cover = FALSE WHERE event_id = $1", [
          eventId,
        ]);
      }

      const upd = await pool.query(
        `UPDATE re_guardiao_event_images
         SET caption = $1,
             is_cover = CASE WHEN $2::boolean THEN TRUE ELSE COALESCE(is_cover, FALSE) END
         WHERE id = $3
         RETURNING id, event_id, file_name, mime_type, file_size, caption, COALESCE(is_cover, FALSE) AS is_cover, created_at`,
        [nextCaption, setCover, id]
      );
      const row = upd.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          event_id: Number(row.event_id),
          file_name: row.file_name,
          mime_type: row.mime_type || "image/jpeg",
          file_size: Number(row.file_size || 0),
          caption: row.caption || "",
          is_cover: Boolean(row.is_cover),
          url: `/api/reg/guardiao/event-images/${row.id}`,
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar imagem do evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar imagem do evento." });
    }
  });

  router.delete("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_guardiao_event_images WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir imagem do evento de premiação:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir imagem do evento." });
    }
  });

  // ==========================================
  // APRESENTAÇÃO — SOBRE O PRÊMIO
  // ==========================================
  router.get("/presentation", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT id, about_award, updated_at FROM re_guardiao_presentation WHERE id = 1"
      );
      res.json({
        success: true,
        data: formatPresentationRow(result.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao carregar apresentação do Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao carregar apresentação do Prêmio Guardião da Água.",
      });
    }
  });

  router.put("/presentation", async (req, res) => {
    try {
      const aboutAward = String(req.body?.about_award || "").trim().slice(0, 20000);
      const pool = getDbPool();
      await pool.query(
        `INSERT INTO re_guardiao_presentation (id, about_award, updated_at)
         VALUES (1, $1, NOW())
         ON CONFLICT (id) DO UPDATE SET
           about_award = EXCLUDED.about_award,
           updated_at = NOW()`,
        [aboutAward]
      );
      const updated = await pool.query(
        "SELECT id, about_award, updated_at FROM re_guardiao_presentation WHERE id = 1"
      );
      res.json({
        success: true,
        data: formatPresentationRow(updated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao salvar apresentação do Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao salvar apresentação do Prêmio Guardião da Água.",
      });
    }
  });

  // ==========================================
  // DOCUMENTOS — RESOLUÇÕES E PUBLICAÇÕES VINCULADAS
  // ==========================================
  const GUARDIAO_DOCUMENT_SELECT_SQL = `
    SELECT gd.id,
           gd.doc_source,
           gd.resolution_id,
           gd.publication_id,
           COALESCE(gd.notes, '') AS notes,
           gd.created_at,
           r.especie AS res_especie,
           r.numero AS res_numero,
           r.ano AS res_ano,
           r.data AS res_data,
           r.ementa AS res_ementa,
           r.situacao AS res_situacao,
           r.area AS res_area,
           r.segmento AS res_segmento,
           r.tipo AS res_tipo,
           r.link AS res_link,
           r.imagem_capa AS res_imagem_capa,
           p.titulo_assunto AS pub_titulo,
           p.descricao AS pub_descricao,
           p.tipo_documento AS pub_tipo_documento,
           p.responsavel_autor AS pub_autor,
           p.data_publicacao AS pub_data,
           p.link_acesso AS pub_link,
           p.observacoes AS pub_observacoes,
           p.imagem_capa AS pub_imagem_capa,
           p.formato_capa AS pub_formato_capa
    FROM re_guardiao_documents gd
    LEFT JOIN re_resolutions r ON r.id = gd.resolution_id
    LEFT JOIN pu_publications p ON p.id = gd.publication_id
  `;

  function formatGuardiaoDocumentRow(row: any) {
    if (!row) return null;
    const docSource = row.doc_source === "publication" ? "publication" : "resolution";
    const resolutionId =
      row.resolution_id !== null && row.resolution_id !== undefined ? Number(row.resolution_id) : null;
    const publicationId =
      row.publication_id !== null && row.publication_id !== undefined ? Number(row.publication_id) : null;

    if (docSource === "resolution" && !resolutionId) return null;
    if (docSource === "publication" && !publicationId) return null;

    return {
      id: Number(row.id),
      doc_source: docSource as "resolution" | "publication",
      resolution_id: resolutionId,
      publication_id: publicationId,
      notes: String(row.notes || ""),
      created_at: row.created_at,
      resolution:
        docSource === "resolution" && resolutionId
          ? {
              id: resolutionId,
              especie: row.res_especie || "Resolução",
              numero:
                row.res_numero !== null && row.res_numero !== undefined ? Number(row.res_numero) : null,
              ano: row.res_ano !== null && row.res_ano !== undefined ? Number(row.res_ano) : null,
              data: row.res_data || "",
              ementa: row.res_ementa || "",
              situacao: row.res_situacao || "",
              area: row.res_area || "",
              segmento: row.res_segmento || "",
              tipo: row.res_tipo || "",
              link: row.res_link || "",
              imagem_capa: row.res_imagem_capa || "",
            }
          : null,
      publication:
        docSource === "publication" && publicationId
          ? {
              id: publicationId,
              titulo_assunto: row.pub_titulo || "",
              descricao: row.pub_descricao || "",
              tipo_documento: row.pub_tipo_documento || "",
              responsavel_autor: row.pub_autor || "",
              data_publicacao: row.pub_data || "",
              link_acesso: row.pub_link || "",
              observacoes: row.pub_observacoes || "",
              imagem_capa: row.pub_imagem_capa || "",
              formato_capa: sanitizeCoverFormat(row.pub_formato_capa),
            }
          : null,
    };
  }

  router.get("/documents", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        `${GUARDIAO_DOCUMENT_SELECT_SQL}
         ORDER BY gd.created_at DESC, gd.id DESC`
      );
      res.json({
        success: true,
        data: result.rows.map(formatGuardiaoDocumentRow).filter(Boolean),
      });
    } catch (error: any) {
      console.error("Erro ao listar documentos do Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao carregar documentos vinculados ao Prêmio Guardião da Água.",
      });
    }
  });

  router.post("/documents/link", async (req, res) => {
    const docSource = String(req.body?.doc_source || "").trim().toLowerCase();
    if (docSource !== "resolution" && docSource !== "publication") {
      return res.status(400).json({
        success: false,
        error: "Tipo de documento inválido. Informe resolução ou publicação.",
      });
    }
    const notes = String(req.body?.notes || "").trim().slice(0, 500);
    const hasNotes = req.body?.notes !== undefined;

    try {
      const pool = getDbPool();
      if (docSource === "resolution") {
        const resolutionId = parseOptionalInt(req.body?.resolution_id);
        if (!resolutionId) {
          return res.status(400).json({
            success: false,
            error: "Selecione uma resolução válida do módulo de Resoluções.",
          });
        }
        const exists = await pool.query("SELECT id FROM re_resolutions WHERE id = $1", [resolutionId]);
        if (exists.rows.length === 0) {
          return res.status(404).json({
            success: false,
            error: "Resolução selecionada não foi encontrada.",
          });
        }
        const saved = await pool.query(
          `INSERT INTO re_guardiao_documents (doc_source, resolution_id, publication_id, notes)
           VALUES ('resolution', $1, NULL, $2)
           ON CONFLICT (resolution_id) DO UPDATE SET
             notes = CASE WHEN $3 THEN EXCLUDED.notes ELSE re_guardiao_documents.notes END
           RETURNING id`,
          [resolutionId, notes, hasNotes]
        );
        const hydrated = await pool.query(`${GUARDIAO_DOCUMENT_SELECT_SQL} WHERE gd.id = $1`, [
          Number(saved.rows[0].id),
        ]);
        return res.json({
          success: true,
          data: formatGuardiaoDocumentRow(hydrated.rows[0]),
        });
      }

      const publicationId = parseOptionalInt(req.body?.publication_id);
      if (!publicationId) {
        return res.status(400).json({
          success: false,
          error: "Selecione uma publicação válida do módulo de Publicações.",
        });
      }
      const exists = await pool.query("SELECT id FROM pu_publications WHERE id = $1", [publicationId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: "Publicação selecionada não foi encontrada.",
        });
      }
      const saved = await pool.query(
        `INSERT INTO re_guardiao_documents (doc_source, resolution_id, publication_id, notes)
         VALUES ('publication', NULL, $1, $2)
         ON CONFLICT (publication_id) DO UPDATE SET
           notes = CASE WHEN $3 THEN EXCLUDED.notes ELSE re_guardiao_documents.notes END
         RETURNING id`,
        [publicationId, notes, hasNotes]
      );
      const hydrated = await pool.query(`${GUARDIAO_DOCUMENT_SELECT_SQL} WHERE gd.id = $1`, [
        Number(saved.rows[0].id),
      ]);
      return res.json({
        success: true,
        data: formatGuardiaoDocumentRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao vincular documento ao Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao vincular documento ao Prêmio Guardião da Água.",
      });
    }
  });

  router.post("/documents/create-publication", async (req, res) => {
    const tituloAssunto = String(req.body?.titulo_assunto || "").trim().slice(0, 500);
    const descricao = String(req.body?.descricao || "").trim().slice(0, 10000);
    const tipoDocumento = String(req.body?.tipo_documento || "Relatório de Atividades")
      .trim()
      .slice(0, 255);
    const responsavelAutor = String(req.body?.responsavel_autor || "").trim().slice(0, 255);
    const dataPublicacao = String(req.body?.data_publicacao || "").trim().slice(0, 50);
    const observacoes = String(req.body?.observacoes || "").trim().slice(0, 2000);
    const notes = String(req.body?.notes || "").trim().slice(0, 500);
    const formatoCapa = sanitizeCoverFormat(req.body?.formato_capa);

    if (!tituloAssunto || !descricao) {
      return res.status(400).json({
        success: false,
        error: "Título/Assunto e Descrição são obrigatórios para cadastrar a publicação.",
      });
    }

    const linkCheck = normalizeSafeHttpUrl(req.body?.link_acesso);
    if (!linkCheck.valid) {
      return res.status(400).json({
        success: false,
        error: "Informe um link de acesso válido iniciado por http:// ou https://.",
      });
    }

    const coverCheck = sanitizeCoverImage(req.body?.imagem_capa);
    if (!coverCheck.valid) {
      return res.status(400).json({
        success: false,
        error: "Imagem de capa inválida. Use uma URL http(s) ou imagem PNG, JPG, WEBP ou GIF até 3 MB.",
      });
    }

    const pool = getDbPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const pubInsert = await client.query(
        `INSERT INTO pu_publications (
          titulo_assunto, descricao, tipo_documento, responsavel_autor,
          data_publicacao, link_acesso, observacoes, imagem_capa, formato_capa
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id`,
        [
          tituloAssunto,
          descricao,
          tipoDocumento || "Relatório de Atividades",
          responsavelAutor,
          dataPublicacao,
          linkCheck.value,
          observacoes,
          coverCheck.value,
          formatoCapa,
        ]
      );
      const publicationId = Number(pubInsert.rows[0].id);

      const linkInsert = await client.query(
        `INSERT INTO re_guardiao_documents (doc_source, resolution_id, publication_id, notes)
         VALUES ('publication', NULL, $1, $2)
         RETURNING id`,
        [publicationId, notes]
      );
      const docId = Number(linkInsert.rows[0].id);
      await client.query("COMMIT");

      const hydrated = await pool.query(`${GUARDIAO_DOCUMENT_SELECT_SQL} WHERE gd.id = $1`, [docId]);
      res.status(201).json({
        success: true,
        data: formatGuardiaoDocumentRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("Erro ao cadastrar publicação pelo Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao cadastrar publicação e vinculá-la ao Prêmio Guardião da Água.",
      });
    } finally {
      client.release();
    }
  });

  router.post("/documents/create-resolution", async (req, res) => {
    const especie = String(req.body?.especie || "Resolução").trim().slice(0, 100) || "Resolução";
    const numero = parseOptionalInt(req.body?.numero);
    const ano = parseOptionalInt(req.body?.ano);
    const data = String(req.body?.data || "").trim().slice(0, 20);
    const ementa = String(req.body?.ementa || "").trim().slice(0, 10000);
    const situacao = String(req.body?.situacao || "Vigente").trim().slice(0, 100) || "Vigente";
    const area = String(req.body?.area || "Saneamento Básico").trim().slice(0, 255);
    const segmento = String(req.body?.segmento || "").trim().slice(0, 255);
    const tipo = String(req.body?.tipo || "Principal").trim().slice(0, 100) || "Principal";
    const notes = String(req.body?.notes || "").trim().slice(0, 500);

    if (!numero || numero <= 0 || !ano || ano < 1900 || ano > 2100 || !ementa) {
      return res.status(400).json({
        success: false,
        error: "Número, Ano válido e Ementa são obrigatórios para cadastrar a resolução.",
      });
    }

    const linkCheck = normalizeSafeHttpUrl(req.body?.link);
    if (!linkCheck.valid) {
      return res.status(400).json({
        success: false,
        error: "Informe um link de acesso válido iniciado por http:// ou https://.",
      });
    }

    const coverCheck = sanitizeCoverImage(req.body?.imagem_capa);
    if (!coverCheck.valid) {
      return res.status(400).json({
        success: false,
        error: "Imagem de capa inválida. Use uma URL http(s) ou imagem PNG, JPG, WEBP ou GIF até 2 MB.",
      });
    }

    const pool = getDbPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const resInsert = await client.query(
        `INSERT INTO re_resolutions (
          especie, numero, ano, data, ementa, situacao, area, segmento, tipo, link, imagem_capa
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        RETURNING id`,
        [
          especie,
          numero,
          ano,
          data,
          ementa,
          situacao,
          area,
          segmento,
          tipo,
          linkCheck.value,
          coverCheck.value,
        ]
      );
      const resolutionId = Number(resInsert.rows[0].id);

      const linkInsert = await client.query(
        `INSERT INTO re_guardiao_documents (doc_source, resolution_id, publication_id, notes)
         VALUES ('resolution', $1, NULL, $2)
         RETURNING id`,
        [resolutionId, notes]
      );
      const docId = Number(linkInsert.rows[0].id);
      await client.query("COMMIT");

      const hydrated = await pool.query(`${GUARDIAO_DOCUMENT_SELECT_SQL} WHERE gd.id = $1`, [docId]);
      res.status(201).json({
        success: true,
        data: formatGuardiaoDocumentRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("Erro ao cadastrar resolução pelo Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao cadastrar resolução e vinculá-la ao Prêmio Guardião da Água.",
      });
    } finally {
      client.release();
    }
  });

  router.put("/documents/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de documento inválido." });
    try {
      const notes = String(req.body?.notes || "").trim().slice(0, 500);
      const pool = getDbPool();
      const upd = await pool.query(
        `UPDATE re_guardiao_documents SET notes = $1 WHERE id = $2 RETURNING id`,
        [notes, id]
      );
      if (upd.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Vínculo de documento não encontrado." });
      }
      const hydrated = await pool.query(`${GUARDIAO_DOCUMENT_SELECT_SQL} WHERE gd.id = $1`, [id]);
      res.json({
        success: true,
        data: formatGuardiaoDocumentRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao atualizar observação do documento do Guardião:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao atualizar observação do vínculo do documento.",
      });
    }
  });

  router.delete("/documents/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de documento inválido." });
    try {
      const pool = getDbPool();
      const deleted = await pool.query(
        "DELETE FROM re_guardiao_documents WHERE id = $1 RETURNING id",
        [id]
      );
      if (deleted.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Vínculo de documento não encontrado." });
      }
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao desvincular documento do Prêmio Guardião da Água:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao remover vínculo do documento.",
      });
    }
  });

  router.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && err.name === "MulterError") {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          error: "A imagem excede o limite máximo permitido de 15 MB.",
        });
      }
      return res.status(400).json({
        success: false,
        error: err.message || "Erro ao processar o envio de imagens.",
      });
    }
    return next(err);
  });

  return router;
}
