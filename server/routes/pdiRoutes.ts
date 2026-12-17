import express from "express";
import multer from "multer";
import path from "path";
import type { Pool, PoolClient } from "pg";

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
const ALLOWED_VIDEO_EXT = new Set([".mp4", ".webm", ".mov", ".ogg"]);
const ALLOWED_DOC_EXT = new Set([
  ".pdf",
  ".xls",
  ".xlsx",
  ".csv",
  ".ppt",
  ".pptx",
  ".mp4",
  ".webm",
  ".mov",
  ".ogg",
]);

function inferFileCategory(fileName: string, mimeType: string, mediaType: string): string {
  if (mediaType === "image") return "image";
  const ext = path.extname(fileName || "").toLowerCase();
  const mime = (mimeType || "").toLowerCase();
  if (ext === ".pdf" || mime.includes("pdf")) return "pdf";
  if ([".xls", ".xlsx", ".csv"].includes(ext) || mime.includes("spreadsheet") || mime.includes("excel")) {
    return "excel";
  }
  if ([".ppt", ".pptx"].includes(ext) || mime.includes("presentation") || mime.includes("powerpoint")) {
    return "powerpoint";
  }
  if ([".mp4", ".webm", ".mov", ".ogg"].includes(ext) || mime.startsWith("video/")) {
    return "video";
  }
  return "other";
}

function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(String(raw || "arquivo"));
  return base.replace(/[\r\n\0<>:"/\\|?*]+/g, "_").trim().slice(0, 240) || "arquivo";
}

function buildDocumentFileNameFromTitle(
  title: string,
  originalFileName: string,
  keepExtension = true
): string {
  const cleanOriginal = sanitizeFileName(originalFileName);
  const rawExt = keepExtension ? path.extname(cleanOriginal).toLowerCase() : "";
  const safeExt = /^\.[a-z0-9]{1,10}$/.test(rawExt) ? rawExt : "";
  const slug = String(title || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 180);
  if (!slug) return cleanOriginal;
  return `${slug}${safeExt}`;
}

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
}

function parseOptionalIsoDate(val: unknown): string | null {
  const s = String(val ?? "").trim().slice(0, 10);
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) {
    return null;
  }
  return s;
}

function sanitizeCoverImage(raw: unknown): string {
  const val = String(raw ?? "").trim();
  if (!val) return "";
  if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(val)) {
    return val.length <= 5 * 1024 * 1024 ? val : "";
  }
  if (isSafeHttpUrl(val) && val.length <= 2000) return val;
  return "";
}

function sanitizeCoverFormat(raw: unknown): "retrato" | "paisagem" {
  return String(raw ?? "").trim().toLowerCase() === "paisagem" ? "paisagem" : "retrato";
}

function parseNonNegativeNumber(val: unknown): number {
  if (val === null || val === undefined || val === "") return 0;
  const normalized = typeof val === "string" ? val.replace(",", ".").trim() : val;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return 0;
  return Number(num.toFixed(2));
}

export async function ensurePdiTables(client: PoolClient): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS re_pdi_cycles (
      id SERIAL PRIMARY KEY,
      name VARCHAR(120) NOT NULL UNIQUE,
      management_resource NUMERIC(15,2) NOT NULL DEFAULT 0,
      notes TEXT DEFAULT '',
      resolution_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE re_pdi_cycles ADD COLUMN IF NOT EXISTS management_resource NUMERIC(15,2) NOT NULL DEFAULT 0;
    ALTER TABLE re_pdi_cycles ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT '';
    ALTER TABLE re_pdi_cycles ADD COLUMN IF NOT EXISTS resolution_id INTEGER;
    ALTER TABLE re_pdi_cycles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

    CREATE TABLE IF NOT EXISTS re_pdi_program_resolutions (
      id SERIAL PRIMARY KEY,
      resolution_id INTEGER NOT NULL UNIQUE,
      notes TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_institutional_video (
      id INTEGER PRIMARY KEY DEFAULT 1,
      title VARCHAR(255) NOT NULL DEFAULT '',
      description TEXT DEFAULT '',
      source_type VARCHAR(20) NOT NULL DEFAULT 'link',
      external_url TEXT DEFAULT '',
      file_name VARCHAR(300) DEFAULT '',
      mime_type VARCHAR(150) DEFAULT '',
      file_size BIGINT NOT NULL DEFAULT 0,
      file_data BYTEA,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_presentation (
      id INTEGER PRIMARY KEY DEFAULT 1,
      about_program TEXT NOT NULL DEFAULT '',
      research_lines TEXT NOT NULL DEFAULT '',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_events (
      id SERIAL PRIMARY KEY,
      name VARCHAR(300) NOT NULL,
      location VARCHAR(300) NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      start_date DATE NOT NULL,
      end_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE re_pdi_events ADD COLUMN IF NOT EXISTS location VARCHAR(300) NOT NULL DEFAULT '';

    CREATE TABLE IF NOT EXISTS re_pdi_event_images (
      id SERIAL PRIMARY KEY,
      event_id INTEGER NOT NULL REFERENCES re_pdi_events(id) ON DELETE CASCADE,
      file_name VARCHAR(300) NOT NULL,
      mime_type VARCHAR(150) NOT NULL DEFAULT 'image/jpeg',
      file_size BIGINT NOT NULL DEFAULT 0,
      file_data BYTEA NOT NULL,
      caption VARCHAR(500) DEFAULT '',
      is_cover BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE re_pdi_event_images ADD COLUMN IF NOT EXISTS is_cover BOOLEAN NOT NULL DEFAULT FALSE;

    CREATE TABLE IF NOT EXISTS re_pdi_partners (
      id SERIAL PRIMARY KEY,
      name VARCHAR(200) NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_team (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      role VARCHAR(150) NOT NULL,
      curriculum TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_projects (
      id SERIAL PRIMARY KEY,
      cycle VARCHAR(120) NOT NULL,
      project_name TEXT NOT NULL,
      justification TEXT DEFAULT '',
      objectives TEXT DEFAULT '',
      results TEXT DEFAULT '',
      status VARCHAR(80) NOT NULL DEFAULT 'Em Aprovação',
      partner VARCHAR(200) DEFAULT '',
      start_year INTEGER,
      end_year INTEGER,
      duration_years INTEGER NOT NULL DEFAULT 0,
      horizon VARCHAR(40) DEFAULT '',
      physical_execution NUMERIC(6,2) NOT NULL DEFAULT 0,
      pdi_investment NUMERIC(15,2) NOT NULL DEFAULT 0,
      partner_investment NUMERIC(15,2) NOT NULL DEFAULT 0,
      total_investment NUMERIC(15,2) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS re_pdi_project_team (
      project_id INTEGER NOT NULL REFERENCES re_pdi_projects(id) ON DELETE CASCADE,
      team_member_id INTEGER NOT NULL REFERENCES re_pdi_team(id) ON DELETE CASCADE,
      PRIMARY KEY (project_id, team_member_id)
    );

    CREATE TABLE IF NOT EXISTS re_pdi_media (
      id SERIAL PRIMARY KEY,
      project_id INTEGER REFERENCES re_pdi_projects(id) ON DELETE CASCADE,
      media_type VARCHAR(30) NOT NULL DEFAULT 'document',
      file_name VARCHAR(300) NOT NULL,
      mime_type VARCHAR(150) DEFAULT '',
      file_size BIGINT NOT NULL DEFAULT 0,
      file_category VARCHAR(50) DEFAULT 'other',
      external_url TEXT,
      caption TEXT DEFAULT '',
      title TEXT NOT NULL DEFAULT '',
      document_type VARCHAR(100) NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      publication_date DATE,
      file_data BYTEA,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS external_url TEXT;
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS caption TEXT DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS file_category VARCHAR(50) DEFAULT 'other';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS file_data BYTEA;
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS document_type VARCHAR(100) NOT NULL DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS publication_date DATE;
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS cover_image TEXT DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS cover_format VARCHAR(20) NOT NULL DEFAULT 'retrato';
    ALTER TABLE re_pdi_media ALTER COLUMN project_id DROP NOT NULL;

    CREATE TABLE IF NOT EXISTS re_pdi_upload_chunks (
      upload_id VARCHAR(80) NOT NULL,
      chunk_index INTEGER NOT NULL,
      chunk_data BYTEA NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (upload_id, chunk_index)
    );

    CREATE INDEX IF NOT EXISTS idx_re_pdi_projects_cycle ON re_pdi_projects(cycle);
    CREATE INDEX IF NOT EXISTS idx_re_pdi_media_project_id ON re_pdi_media(project_id);
    CREATE INDEX IF NOT EXISTS idx_re_pdi_upload_chunks_created_at ON re_pdi_upload_chunks(created_at);
  `);
}

const CYCLE_SELECT_SQL = `
  SELECT c.id,
         c.name,
         COALESCE(c.management_resource, 0) AS management_resource,
         COALESCE(c.notes, '') AS notes,
         c.resolution_id,
         r.id AS res_id,
         r.especie AS res_especie,
         r.numero AS res_numero,
         r.ano AS res_ano,
         r.data AS res_data,
         r.ementa AS res_ementa,
         r.situacao AS res_situacao,
         r.link AS res_link
  FROM re_pdi_cycles c
  LEFT JOIN re_resolutions r ON r.id = c.resolution_id
`;

function formatResolutionSummary(row: any) {
  if (!row || !row.res_id) return null;
  return {
    id: Number(row.res_id),
    especie: row.res_especie || "Resolução",
    numero: row.res_numero !== null && row.res_numero !== undefined ? Number(row.res_numero) : null,
    ano: row.res_ano !== null && row.res_ano !== undefined ? Number(row.res_ano) : null,
    data: row.res_data || "",
    ementa: row.res_ementa || "",
    situacao: row.res_situacao || "",
    link: row.res_link || "",
  };
}

function formatCycleRow(c: any) {
  const resolution = formatResolutionSummary(c);
  return {
    id: Number(c.id),
    name: c.name,
    management_resource: Number(c.management_resource || 0),
    notes: c.notes || "",
    resolution_id: resolution ? resolution.id : null,
    resolution,
  };
}

const PROGRAM_RESOLUTION_SELECT_SQL = `
  SELECT pr.id AS link_id,
         pr.resolution_id,
         COALESCE(pr.notes, '') AS pr_notes,
         pr.created_at AS pr_created_at,
         r.id AS res_id,
         r.especie AS res_especie,
         r.numero AS res_numero,
         r.ano AS res_ano,
         r.data AS res_data,
         r.ementa AS res_ementa,
         r.situacao AS res_situacao,
         r.link AS res_link
  FROM re_pdi_program_resolutions pr
  JOIN re_resolutions r ON r.id = pr.resolution_id
`;

function formatProgramResolutionRow(row: any) {
  const resolution = formatResolutionSummary(row);
  if (!resolution) return null;
  return {
    link_id: Number(row.link_id),
    resolution_id: resolution.id,
    notes: row.pr_notes || "",
    created_at: row.pr_created_at,
    resolution,
  };
}

const INSTITUTIONAL_VIDEO_SELECT_SQL = `
  SELECT id,
         COALESCE(title, '') AS title,
         COALESCE(description, '') AS description,
         COALESCE(source_type, 'link') AS source_type,
         COALESCE(external_url, '') AS external_url,
         COALESCE(file_name, '') AS file_name,
         COALESCE(mime_type, '') AS mime_type,
         COALESCE(file_size, 0) AS file_size,
         (file_data IS NOT NULL) AS has_file,
         updated_at
  FROM re_pdi_institutional_video
  WHERE id = 1
`;

function formatInstitutionalVideoRow(row: any) {
  if (!row) return null;
  const sourceType = row.source_type === "upload" ? "upload" : "link";
  const externalUrl = String(row.external_url || "").trim();
  const hasFile = Boolean(row.has_file);
  if (sourceType === "link" && !externalUrl) return null;
  if (sourceType === "upload" && !hasFile) return null;
  const cacheBust = row.updated_at ? new Date(row.updated_at).getTime() : Date.now();
  return {
    id: Number(row.id || 1),
    title: String(row.title || "").trim(),
    description: String(row.description || "").trim(),
    source_type: sourceType as "link" | "upload",
    external_url: sourceType === "link" ? externalUrl : null,
    file_name: String(row.file_name || "").trim(),
    mime_type: String(row.mime_type || "").trim(),
    file_size: Number(row.file_size || 0),
    url:
      sourceType === "upload"
        ? `/api/reg/pdi/institutional-video/stream?v=${cacheBust}`
        : externalUrl,
    updated_at: row.updated_at,
  };
}

function formatPresentationRow(row: any) {
  if (!row) return null;
  const aboutProgram = String(row.about_program || "").trim();
  const researchLines = String(row.research_lines || "").trim();
  if (!aboutProgram && !researchLines) return null;
  return {
    id: Number(row.id || 1),
    about_program: aboutProgram,
    research_lines: researchLines,
    updated_at: row.updated_at,
  };
}

async function fetchHydratedProjects(pool: Pool, singleId?: number) {
  const projQuery = singleId
    ? await pool.query("SELECT * FROM re_pdi_projects WHERE id = $1", [singleId])
    : await pool.query("SELECT * FROM re_pdi_projects ORDER BY id ASC");

  if (projQuery.rows.length === 0) return [];

  const projectIds = projQuery.rows.map((r) => Number(r.id));

  const [teamLinksRes, mediaRes, cycleResolutionsRes] = await Promise.all([
    pool.query(
      `SELECT pt.project_id, t.id, t.name, t.role, t.curriculum, t.created_at
       FROM re_pdi_project_team pt
       JOIN re_pdi_team t ON t.id = pt.team_member_id
       WHERE pt.project_id = ANY($1::int[])
       ORDER BY t.name ASC`,
      [projectIds]
    ),
    pool.query(
      `SELECT id, project_id, media_type, file_name, mime_type, file_size,
              file_category, external_url, caption,
              COALESCE(title, '') AS title,
              COALESCE(document_type, '') AS document_type,
              COALESCE(description, '') AS description,
              CASE WHEN publication_date IS NOT NULL THEN TO_CHAR(publication_date, 'YYYY-MM-DD') ELSE NULL END AS publication_date,
              COALESCE(cover_image, '') AS cover_image,
              COALESCE(NULLIF(cover_format, ''), 'retrato') AS cover_format,
              created_at
       FROM re_pdi_media
       WHERE project_id = ANY($1::int[])
       ORDER BY id ASC`,
      [projectIds]
    ),
    pool.query(
      `SELECT c.name AS cycle_name,
              r.id AS res_id,
              r.especie AS res_especie,
              r.numero AS res_numero,
              r.ano AS res_ano,
              r.data AS res_data,
              r.ementa AS res_ementa,
              r.situacao AS res_situacao,
              r.link AS res_link
       FROM re_pdi_cycles c
       JOIN re_resolutions r ON r.id = c.resolution_id`
    ),
  ]);

  const resolutionByCycle = new Map<string, ReturnType<typeof formatResolutionSummary>>();
  for (const row of cycleResolutionsRes.rows) {
    const summary = formatResolutionSummary(row);
    if (row.cycle_name && summary) {
      resolutionByCycle.set(row.cycle_name, summary);
    }
  }

  const teamByProject = new Map<number, any[]>();
  for (const row of teamLinksRes.rows) {
    const pid = Number(row.project_id);
    if (!teamByProject.has(pid)) teamByProject.set(pid, []);
    teamByProject.get(pid)!.push({
      id: Number(row.id),
      name: row.name,
      role: row.role,
      curriculum: row.curriculum || "",
      created_at: row.created_at,
    });
  }

  const imagesByProject = new Map<number, any[]>();
  const docsByProject = new Map<number, any[]>();
  for (const row of mediaRes.rows) {
    const pid = Number(row.project_id);
    const item = {
      id: Number(row.id),
      project_id: pid,
      media_type: row.media_type === "image" ? "image" : "document",
      file_name: row.file_name,
      mime_type: row.mime_type || "",
      file_size: Number(row.file_size || 0),
      file_category: row.file_category || inferFileCategory(row.file_name, row.mime_type, row.media_type),
      external_url: row.external_url || null,
      url: row.external_url || `/api/reg/pdi/media/${row.id}`,
      caption: row.caption || "",
      title: row.title || "",
      document_type: row.document_type || "",
      description: row.description || "",
      publication_date: row.publication_date || null,
      cover_image: row.cover_image || "",
      cover_format: row.cover_format === "paisagem" ? "paisagem" : "retrato",
      created_at: row.created_at,
    };
    if (item.media_type === "image") {
      if (!imagesByProject.has(pid)) imagesByProject.set(pid, []);
      imagesByProject.get(pid)!.push(item);
    } else {
      if (!docsByProject.has(pid)) docsByProject.set(pid, []);
      docsByProject.get(pid)!.push(item);
    }
  }

  return projQuery.rows.map((row) => {
    const id = Number(row.id);
    const startYear = row.start_year !== null && row.start_year !== undefined ? Number(row.start_year) : null;
    const endYear = row.end_year !== null && row.end_year !== undefined ? Number(row.end_year) : null;
    const duration =
      startYear !== null && endYear !== null && endYear >= startYear
        ? endYear - startYear + 1
        : Number(row.duration_years || 0);
    const horizon =
      row.horizon ||
      (startYear !== null && endYear !== null
        ? `${startYear}-${endYear}`
        : startYear !== null
        ? String(startYear)
        : endYear !== null
        ? String(endYear)
        : "");
    const pdiInv = Number(row.pdi_investment || 0);
    const partnerInv = Number(row.partner_investment || 0);
    const totalInv = Number(row.total_investment ?? pdiInv + partnerInv);

    return {
      id,
      cycle: row.cycle || "",
      project_name: row.project_name || "",
      justification: row.justification || "",
      objectives: row.objectives || "",
      results: row.results || "",
      status: row.status || "Em Aprovação",
      partner: row.partner || "",
      start_year: startYear,
      end_year: endYear,
      duration_years: duration,
      horizon,
      physical_execution: Number(row.physical_execution || 0),
      pdi_investment: pdiInv,
      partner_investment: partnerInv,
      total_investment: totalInv,
      team_members: teamByProject.get(id) || [],
      images: imagesByProject.get(id) || [],
      documents: docsByProject.get(id) || [],
      cycle_resolution: resolutionByCycle.get(row.cycle || "") || null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  });
}

export function createPdiRouter(getDbPool: () => Pool): express.Router {
  const router = express.Router();
  const initializedPools = new WeakMap<Pool, Promise<void>>();

  async function ensurePoolReady(pool: Pool): Promise<void> {
    let pending = initializedPools.get(pool);
    if (!pending) {
      pending = (async () => {
        const client = await pool.connect();
        try {
          await ensurePdiTables(client);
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
      console.error("Erro ao inicializar tabelas do PDI Adasa/Caesb:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao preparar tabelas do PDI Adasa/Caesb no banco de dados.",
      });
    }
  });

  const MAX_PDI_MEDIA_BYTES = 30 * 1024 * 1024;
  const mediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_PDI_MEDIA_BYTES, fieldSize: 6 * 1024 * 1024, files: 20 },
  });

  // Options (Cycles + Partners + Program Resolutions + Institutional Video + Presentation)
  router.get("/options", async (_req, res) => {
    try {
      const pool = getDbPool();
      const [cyclesRes, partnersRes, programRes, videoRes, presentationRes] = await Promise.all([
        pool.query(`${CYCLE_SELECT_SQL} ORDER BY c.id ASC`),
        pool.query("SELECT id, name FROM re_pdi_partners ORDER BY name ASC"),
        pool.query(
          `${PROGRAM_RESOLUTION_SELECT_SQL} ORDER BY r.ano ASC NULLS LAST, r.numero ASC NULLS LAST, pr.id ASC`
        ),
        pool.query(INSTITUTIONAL_VIDEO_SELECT_SQL),
        pool.query("SELECT id, about_program, research_lines, updated_at FROM re_pdi_presentation WHERE id = 1"),
      ]);
      res.json({
        success: true,
        data: {
          cycles: cyclesRes.rows.map(formatCycleRow),
          partners: partnersRes.rows.map((p) => ({
            id: Number(p.id),
            name: p.name,
          })),
          program_resolutions: programRes.rows
            .map(formatProgramResolutionRow)
            .filter(Boolean),
          institutional_video: formatInstitutionalVideoRow(videoRes.rows[0]),
          presentation: formatPresentationRow(presentationRes.rows[0]),
        },
      });
    } catch (error: any) {
      console.error("Erro ao carregar opções PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar opções do PDI." });
    }
  });

  // Cycles CRUD (including Recurso de Gerenciamento and linked Resolution)
  router.get("/cycles", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(`${CYCLE_SELECT_SQL} ORDER BY c.id ASC`);
      res.json({
        success: true,
        data: result.rows.map(formatCycleRow),
      });
    } catch (error: any) {
      console.error("Erro ao listar ciclos PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao listar ciclos do PDI." });
    }
  });

  router.post("/cycles", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      if (!name) {
        return res.status(400).json({ success: false, error: "Nome do ciclo é obrigatório." });
      }
      const managementResource = parseNonNegativeNumber(req.body?.management_resource);
      const notes = String(req.body?.notes || "").trim();
      const hasResolutionId = Object.prototype.hasOwnProperty.call(req.body || {}, "resolution_id");
      const resolutionId = hasResolutionId ? parseOptionalInt(req.body?.resolution_id) : null;

      const pool = getDbPool();
      if (resolutionId !== null) {
        const resExists = await pool.query("SELECT id FROM re_resolutions WHERE id = $1", [resolutionId]);
        if (resExists.rows.length === 0) {
          return res.status(400).json({ success: false, error: "Resolução selecionada não foi encontrada." });
        }
      }

      const result = await pool.query(
        `INSERT INTO re_pdi_cycles (name, management_resource, notes, resolution_id, updated_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (name) DO UPDATE SET
           management_resource = CASE WHEN $5 THEN EXCLUDED.management_resource ELSE re_pdi_cycles.management_resource END,
           notes = CASE WHEN $6 THEN EXCLUDED.notes ELSE re_pdi_cycles.notes END,
           resolution_id = CASE WHEN $7 THEN EXCLUDED.resolution_id ELSE re_pdi_cycles.resolution_id END,
           updated_at = NOW()
         RETURNING id`,
        [
          name,
          managementResource,
          notes,
          resolutionId,
          req.body?.management_resource !== undefined,
          req.body?.notes !== undefined,
          hasResolutionId,
        ]
      );
      const savedId = Number(result.rows[0].id);
      const hydrated = await pool.query(`${CYCLE_SELECT_SQL} WHERE c.id = $1`, [savedId]);
      res.json({
        success: true,
        data: formatCycleRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao cadastrar ciclo PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar ciclo do PDI." });
    }
  });

  router.put("/cycles/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de ciclo inválido." });

    const name = String(req.body?.name || "").trim();
    if (!name) return res.status(400).json({ success: false, error: "Nome do ciclo é obrigatório." });

    const managementResource = parseNonNegativeNumber(req.body?.management_resource);
    const notes = String(req.body?.notes || "").trim();
    const hasResolutionId = Object.prototype.hasOwnProperty.call(req.body || {}, "resolution_id");
    const resolutionId = hasResolutionId ? parseOptionalInt(req.body?.resolution_id) : null;

    const pool = getDbPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query("SELECT id, name FROM re_pdi_cycles WHERE id = $1", [id]);
      if (existing.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, error: "Ciclo não encontrado." });
      }
      if (hasResolutionId && resolutionId !== null) {
        const resExists = await client.query("SELECT id FROM re_resolutions WHERE id = $1", [resolutionId]);
        if (resExists.rows.length === 0) {
          await client.query("ROLLBACK");
          return res.status(400).json({ success: false, error: "Resolução selecionada não foi encontrada." });
        }
      }

      const previousName = existing.rows[0].name;

      await client.query(
        `UPDATE re_pdi_cycles
         SET name = $1,
             management_resource = $2,
             notes = $3,
             resolution_id = CASE WHEN $4 THEN $5::integer ELSE resolution_id END,
             updated_at = NOW()
         WHERE id = $6`,
        [name, managementResource, notes, hasResolutionId, resolutionId, id]
      );

      if (previousName && previousName !== name) {
        await client.query(
          "UPDATE re_pdi_projects SET cycle = $1, updated_at = NOW() WHERE cycle = $2",
          [name, previousName]
        );
      }

      await client.query("COMMIT");
      const hydrated = await pool.query(`${CYCLE_SELECT_SQL} WHERE c.id = $1`, [id]);
      res.json({
        success: true,
        data: formatCycleRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      await client.query("ROLLBACK").catch(() => {});
      if (error?.code === "23505") {
        return res.status(409).json({ success: false, error: "Já existe um ciclo com este nome." });
      }
      console.error("Erro ao atualizar ciclo PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar ciclo do PDI." });
    } finally {
      client.release();
    }
  });

  router.delete("/cycles/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de ciclo inválido." });

    try {
      const pool = getDbPool();
      const cycleRes = await pool.query("SELECT id, name FROM re_pdi_cycles WHERE id = $1", [id]);
      if (cycleRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Ciclo não encontrado." });
      }
      const cycleName = cycleRes.rows[0].name;
      const linked = await pool.query(
        "SELECT COUNT(*)::int AS cnt FROM re_pdi_projects WHERE cycle = $1",
        [cycleName]
      );
      if (Number(linked.rows[0]?.cnt || 0) > 0) {
        return res.status(400).json({
          success: false,
          error: `Não é possível excluir o ciclo "${cycleName}" porque há projetos vinculados a ele.`,
        });
      }
      await pool.query("DELETE FROM re_pdi_cycles WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir ciclo PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir ciclo do PDI." });
    }
  });

  // Program-level Resolutions (Normas gerais que aprovam/regulam o Programa PDI como um todo)
  router.get("/program-resolutions", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        `${PROGRAM_RESOLUTION_SELECT_SQL} ORDER BY r.ano ASC NULLS LAST, r.numero ASC NULLS LAST, pr.id ASC`
      );
      res.json({
        success: true,
        data: result.rows.map(formatProgramResolutionRow).filter(Boolean),
      });
    } catch (error: any) {
      console.error("Erro ao listar resoluções do programa PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao listar resoluções gerais do Programa PDI.",
      });
    }
  });

  router.post("/program-resolutions", async (req, res) => {
    const resolutionId = parseOptionalInt(req.body?.resolution_id);
    if (!resolutionId) {
      return res.status(400).json({
        success: false,
        error: "Selecione uma resolução válida do módulo de resoluções.",
      });
    }
    const notes = String(req.body?.notes || "").trim().slice(0, 500);

    try {
      const pool = getDbPool();
      const resExists = await pool.query("SELECT id FROM re_resolutions WHERE id = $1", [resolutionId]);
      if (resExists.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: "Resolução selecionada não foi encontrada.",
        });
      }

      const saved = await pool.query(
        `INSERT INTO re_pdi_program_resolutions (resolution_id, notes)
         VALUES ($1, $2)
         ON CONFLICT (resolution_id) DO UPDATE SET
           notes = CASE WHEN $3 THEN EXCLUDED.notes ELSE re_pdi_program_resolutions.notes END
         RETURNING id`,
        [resolutionId, notes, req.body?.notes !== undefined]
      );
      const linkId = Number(saved.rows[0].id);
      const hydrated = await pool.query(`${PROGRAM_RESOLUTION_SELECT_SQL} WHERE pr.id = $1`, [linkId]);
      res.json({
        success: true,
        data: formatProgramResolutionRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao vincular resolução ao programa PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao vincular resolução ao Programa PDI.",
      });
    }
  });

  router.delete("/program-resolutions/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, error: "ID de vínculo inválido." });
    }
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_program_resolutions WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao desvincular resolução do programa PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao remover vínculo da resolução do Programa PDI.",
      });
    }
  });

  // Institutional Video (Vídeo Institucional de apresentação do Programa PDI)
  router.get("/institutional-video", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(INSTITUTIONAL_VIDEO_SELECT_SQL);
      res.json({
        success: true,
        data: formatInstitutionalVideoRow(result.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao carregar vídeo institucional PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao carregar o vídeo institucional do Programa PDI.",
      });
    }
  });

  router.put("/institutional-video", async (req, res) => {
    try {
      const title = String(req.body?.title || "").trim().slice(0, 255);
      const description = String(req.body?.description || "").trim().slice(0, 2000);
      const keepExistingUpload = Boolean(req.body?.keep_existing_upload);
      const pool = getDbPool();

      if (keepExistingUpload) {
        const existing = await pool.query(
          "SELECT id FROM re_pdi_institutional_video WHERE id = 1 AND source_type = 'upload' AND file_data IS NOT NULL"
        );
        if (existing.rows.length === 0) {
          return res.status(400).json({
            success: false,
            error: "Nenhum arquivo de vídeo enviado encontrado. Selecione um arquivo ou informe um link.",
          });
        }
        await pool.query(
          `UPDATE re_pdi_institutional_video
           SET title = $1, description = $2, updated_at = NOW()
           WHERE id = 1`,
          [title, description]
        );
      } else {
        const externalUrl = String(req.body?.external_url || "").trim();
        if (!isSafeHttpUrl(externalUrl)) {
          return res.status(400).json({
            success: false,
            error: "Informe uma URL de vídeo válida iniciada por http:// ou https://.",
          });
        }
        await pool.query(
          `INSERT INTO re_pdi_institutional_video (
            id, title, description, source_type, external_url,
            file_name, mime_type, file_size, file_data, updated_at
          ) VALUES (1, $1, $2, 'link', $3, '', '', 0, NULL, NOW())
          ON CONFLICT (id) DO UPDATE SET
            title = EXCLUDED.title,
            description = EXCLUDED.description,
            source_type = 'link',
            external_url = EXCLUDED.external_url,
            file_name = '',
            mime_type = '',
            file_size = 0,
            file_data = NULL,
            updated_at = NOW()`,
          [title, description, externalUrl]
        );
      }

      const hydrated = await pool.query(INSTITUTIONAL_VIDEO_SELECT_SQL);
      res.json({
        success: true,
        data: formatInstitutionalVideoRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao salvar vídeo institucional PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao salvar o vídeo institucional do Programa PDI.",
      });
    }
  });

  router.post("/institutional-video/upload", mediaUpload.single("file"), async (req, res) => {
    try {
      const file = req.file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({ success: false, error: "Nenhum arquivo de vídeo enviado." });
      }
      const cleanName = sanitizeFileName(file.originalname);
      const ext = path.extname(cleanName).toLowerCase();
      if (!ALLOWED_VIDEO_EXT.has(ext)) {
        return res.status(400).json({
          success: false,
          error: "Formato de vídeo inválido. Envie arquivos MP4, WEBM, MOV ou OGG.",
        });
      }
      const title = String(req.body?.title || "").trim().slice(0, 255);
      const description = String(req.body?.description || "").trim().slice(0, 2000);
      const mimeType = file.mimetype || "video/mp4";

      const pool = getDbPool();
      await pool.query(
        `INSERT INTO re_pdi_institutional_video (
          id, title, description, source_type, external_url,
          file_name, mime_type, file_size, file_data, updated_at
        ) VALUES (1, $1, $2, 'upload', '', $3, $4, $5, $6, NOW())
        ON CONFLICT (id) DO UPDATE SET
          title = EXCLUDED.title,
          description = EXCLUDED.description,
          source_type = 'upload',
          external_url = '',
          file_name = EXCLUDED.file_name,
          mime_type = EXCLUDED.mime_type,
          file_size = EXCLUDED.file_size,
          file_data = EXCLUDED.file_data,
          updated_at = NOW()`,
        [title, description, cleanName, mimeType, file.size, file.buffer]
      );

      const hydrated = await pool.query(INSTITUTIONAL_VIDEO_SELECT_SQL);
      res.json({
        success: true,
        data: formatInstitutionalVideoRow(hydrated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao enviar arquivo de vídeo institucional PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao salvar o arquivo de vídeo institucional.",
      });
    }
  });

  router.get("/institutional-video/stream", async (req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT source_type, external_url, file_name, mime_type, file_data FROM re_pdi_institutional_video WHERE id = 1"
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Vídeo institucional não encontrado." });
      }
      const row = result.rows[0];
      if (row.source_type === "link" && row.external_url && isSafeHttpUrl(row.external_url)) {
        return res.redirect(302, row.external_url);
      }
      if (!row.file_data) {
        return res.status(404).json({ success: false, error: "Arquivo de vídeo indisponível." });
      }

      const buffer: Buffer = row.file_data;
      const total = buffer.length;
      const mimeType = row.mime_type || "video/mp4";
      const rangeHeader = req.headers.range;

      res.setHeader("Content-Type", mimeType);
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("X-Content-Type-Options", "nosniff");

      if (rangeHeader) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
        if (match) {
          const start = match[1] ? Number.parseInt(match[1], 10) : 0;
          const end = match[2] ? Math.min(Number.parseInt(match[2], 10), total - 1) : total - 1;
          if (start >= 0 && start < total && end >= start) {
            const chunk = buffer.subarray(start, end + 1);
            res.status(206);
            res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
            res.setHeader("Content-Length", String(chunk.length));
            return res.send(chunk);
          }
        }
      }

      res.setHeader("Content-Length", String(total));
      return res.send(buffer);
    } catch (error: any) {
      console.error("Erro ao reproduzir vídeo institucional PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao reproduzir vídeo institucional." });
    }
  });

  router.delete("/institutional-video", async (_req, res) => {
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_institutional_video WHERE id = 1");
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao remover vídeo institucional PDI:", error);
      res.status(500).json({
        success: false,
        error: "Erro ao remover o vídeo institucional do Programa PDI.",
      });
    }
  });

  // Presentation (Sobre o Programa & Linhas de Pesquisa)
  router.get("/presentation", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT id, about_program, research_lines, updated_at FROM re_pdi_presentation WHERE id = 1"
      );
      res.json({
        success: true,
        data: formatPresentationRow(result.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao carregar apresentação do PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar apresentação do Programa PDI." });
    }
  });

  router.put("/presentation", async (req, res) => {
    try {
      const aboutProgram = String(req.body?.about_program || "").trim().slice(0, 20000);
      const researchLines = String(req.body?.research_lines || "").trim().slice(0, 20000);
      const pool = getDbPool();
      await pool.query(
        `INSERT INTO re_pdi_presentation (id, about_program, research_lines, updated_at)
         VALUES (1, $1, $2, NOW())
         ON CONFLICT (id) DO UPDATE SET
           about_program = EXCLUDED.about_program,
           research_lines = EXCLUDED.research_lines,
           updated_at = NOW()`,
        [aboutProgram, researchLines]
      );
      const updated = await pool.query(
        "SELECT id, about_program, research_lines, updated_at FROM re_pdi_presentation WHERE id = 1"
      );
      res.json({
        success: true,
        data: formatPresentationRow(updated.rows[0]),
      });
    } catch (error: any) {
      console.error("Erro ao salvar apresentação do PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar apresentação do Programa PDI." });
    }
  });

  // Partners
  router.post("/partners", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      if (!name) {
        return res.status(400).json({ success: false, error: "Nome do parceiro é obrigatório." });
      }
      const pool = getDbPool();
      const result = await pool.query(
        `INSERT INTO re_pdi_partners (name)
         VALUES ($1)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, name`,
        [name]
      );
      res.json({
        success: true,
        data: { id: Number(result.rows[0].id), name: result.rows[0].name },
      });
    } catch (error: any) {
      console.error("Erro ao cadastrar parceiro PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar parceiro." });
    }
  });

  // Team CRUD
  router.get("/team", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(`
        SELECT t.id, t.name, t.role, COALESCE(t.curriculum, '') AS curriculum, t.created_at,
               COUNT(pt.project_id)::int AS project_count
        FROM re_pdi_team t
        LEFT JOIN re_pdi_project_team pt ON pt.team_member_id = t.id
        GROUP BY t.id
        ORDER BY t.name ASC
      `);
      res.json({
        success: true,
        data: result.rows.map((r) => ({
          id: Number(r.id),
          name: r.name,
          role: r.role,
          curriculum: r.curriculum || "",
          project_count: Number(r.project_count || 0),
          created_at: r.created_at,
        })),
      });
    } catch (error: any) {
      console.error("Erro ao listar equipe PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar equipe do PDI." });
    }
  });

  router.post("/team", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim();
      const role = String(req.body?.role || "").trim();
      const curriculum = String(req.body?.curriculum || "").trim();
      if (!name || !role) {
        return res.status(400).json({ success: false, error: "Nome e cargo são obrigatórios." });
      }
      const pool = getDbPool();
      const result = await pool.query(
        `INSERT INTO re_pdi_team (name, role, curriculum)
         VALUES ($1, $2, $3)
         RETURNING id, name, role, curriculum, created_at`,
        [name, role, curriculum]
      );
      const row = result.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          name: row.name,
          role: row.role,
          curriculum: row.curriculum || "",
          project_count: 0,
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao cadastrar membro PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar membro da equipe PDI." });
    }
  });

  router.put("/team/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de membro inválido." });
    try {
      const name = String(req.body?.name || "").trim();
      const role = String(req.body?.role || "").trim();
      const curriculum = String(req.body?.curriculum || "").trim();
      if (!name || !role) {
        return res.status(400).json({ success: false, error: "Nome e cargo são obrigatórios." });
      }
      const pool = getDbPool();
      const result = await pool.query(
        `UPDATE re_pdi_team
         SET name = $1, role = $2, curriculum = $3, updated_at = NOW()
         WHERE id = $4
         RETURNING id, name, role, curriculum, created_at`,
        [name, role, curriculum, id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Membro não encontrado." });
      }
      const row = result.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          name: row.name,
          role: row.role,
          curriculum: row.curriculum || "",
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar membro PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar membro da equipe PDI." });
    }
  });

  router.delete("/team/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de membro inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_team WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir membro PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir membro da equipe PDI." });
    }
  });

  // Projects CRUD
  router.get("/projects", async (_req, res) => {
    try {
      const pool = getDbPool();
      const projects = await fetchHydratedProjects(pool);
      res.json({ success: true, data: projects });
    } catch (error: any) {
      console.error("Erro ao listar projetos PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar projetos do PDI." });
    }
  });

  router.post("/projects", async (req, res) => {
    const cycle = String(req.body?.cycle || "").trim();
    const projectName = String(req.body?.project_name || "").trim();
    if (!cycle || !projectName) {
      return res.status(400).json({ success: false, error: "Ciclo e nome do projeto são obrigatórios." });
    }
    const startYear = parseOptionalInt(req.body?.start_year);
    const endYear = parseOptionalInt(req.body?.end_year);
    if (startYear !== null && endYear !== null && endYear < startYear) {
      return res.status(400).json({ success: false, error: "O Ano Fim não pode ser menor que o Ano Início." });
    }
    const durationYears = startYear !== null && endYear !== null ? endYear - startYear + 1 : 0;
    const horizon =
      startYear !== null && endYear !== null
        ? `${startYear}-${endYear}`
        : startYear !== null
        ? String(startYear)
        : endYear !== null
        ? String(endYear)
        : "";
    const physicalExecution = Math.min(100, Math.max(0, parseNonNegativeNumber(req.body?.physical_execution)));
    const pdiInvestment = parseNonNegativeNumber(req.body?.pdi_investment);
    const partnerInvestment = parseNonNegativeNumber(req.body?.partner_investment);
    const totalInvestment = Number((pdiInvestment + partnerInvestment).toFixed(2));
    const partner = String(req.body?.partner || "").trim();
    const teamIds: number[] = Array.isArray(req.body?.team_member_ids)
      ? Array.from(new Set(req.body.team_member_ids.map((x: unknown) => parseOptionalInt(x)).filter((x: number | null): x is number => x !== null)))
      : [];

    const pool = getDbPool();
    let projectId: number;
    try {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("INSERT INTO re_pdi_cycles (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [cycle]);
        if (partner) {
          await client.query("INSERT INTO re_pdi_partners (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [partner]);
        }

        const ins = await client.query(
          `INSERT INTO re_pdi_projects (
            cycle, project_name, justification, objectives, results, status, partner,
            start_year, end_year, duration_years, horizon,
            physical_execution, pdi_investment, partner_investment, total_investment
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
          RETURNING id`,
          [
            cycle,
            projectName,
            String(req.body?.justification || "").trim(),
            String(req.body?.objectives || "").trim(),
            String(req.body?.results || "").trim(),
            String(req.body?.status || "Em Aprovação").trim(),
            partner,
            startYear,
            endYear,
            durationYears,
            horizon,
            physicalExecution,
            pdiInvestment,
            partnerInvestment,
            totalInvestment,
          ]
        );
        projectId = Number(ins.rows[0].id);

        for (const memberId of teamIds) {
          await client.query(
            "INSERT INTO re_pdi_project_team (project_id, team_member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [projectId, memberId]
          );
        }

        await client.query("COMMIT");
      } catch (txError) {
        await client.query("ROLLBACK").catch(() => {});
        throw txError;
      } finally {
        client.release();
      }

      const hydrated = await fetchHydratedProjects(pool, projectId);
      res.json({ success: true, data: hydrated[0] || { id: projectId } });
    } catch (error: any) {
      console.error("Erro ao cadastrar projeto PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar projeto PDI." });
    }
  });

  router.put("/projects/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de projeto inválido." });

    const cycle = String(req.body?.cycle || "").trim();
    const projectName = String(req.body?.project_name || "").trim();
    if (!cycle || !projectName) {
      return res.status(400).json({ success: false, error: "Ciclo e nome do projeto são obrigatórios." });
    }
    const startYear = parseOptionalInt(req.body?.start_year);
    const endYear = parseOptionalInt(req.body?.end_year);
    if (startYear !== null && endYear !== null && endYear < startYear) {
      return res.status(400).json({ success: false, error: "O Ano Fim não pode ser menor que o Ano Início." });
    }
    const durationYears = startYear !== null && endYear !== null ? endYear - startYear + 1 : 0;
    const horizon =
      startYear !== null && endYear !== null
        ? `${startYear}-${endYear}`
        : startYear !== null
        ? String(startYear)
        : endYear !== null
        ? String(endYear)
        : "";
    const physicalExecution = Math.min(100, Math.max(0, parseNonNegativeNumber(req.body?.physical_execution)));
    const pdiInvestment = parseNonNegativeNumber(req.body?.pdi_investment);
    const partnerInvestment = parseNonNegativeNumber(req.body?.partner_investment);
    const totalInvestment = Number((pdiInvestment + partnerInvestment).toFixed(2));
    const partner = String(req.body?.partner || "").trim();
    const teamIds: number[] = Array.isArray(req.body?.team_member_ids)
      ? Array.from(new Set(req.body.team_member_ids.map((x: unknown) => parseOptionalInt(x)).filter((x: number | null): x is number => x !== null)))
      : [];

    const pool = getDbPool();
    let notFound = false;
    try {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("INSERT INTO re_pdi_cycles (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [cycle]);
        if (partner) {
          await client.query("INSERT INTO re_pdi_partners (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [partner]);
        }

        const upd = await client.query(
          `UPDATE re_pdi_projects
           SET cycle = $1, project_name = $2, justification = $3, objectives = $4, results = $5,
               status = $6, partner = $7, start_year = $8, end_year = $9, duration_years = $10,
               horizon = $11, physical_execution = $12, pdi_investment = $13,
               partner_investment = $14, total_investment = $15, updated_at = NOW()
           WHERE id = $16
           RETURNING id`,
          [
            cycle,
            projectName,
            String(req.body?.justification || "").trim(),
            String(req.body?.objectives || "").trim(),
            String(req.body?.results || "").trim(),
            String(req.body?.status || "Em Aprovação").trim(),
            partner,
            startYear,
            endYear,
            durationYears,
            horizon,
            physicalExecution,
            pdiInvestment,
            partnerInvestment,
            totalInvestment,
            id,
          ]
        );
        if (upd.rows.length === 0) {
          await client.query("ROLLBACK");
          notFound = true;
        } else {
          await client.query("DELETE FROM re_pdi_project_team WHERE project_id = $1", [id]);
          for (const memberId of teamIds) {
            await client.query(
              "INSERT INTO re_pdi_project_team (project_id, team_member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
              [id, memberId]
            );
          }

          if (Array.isArray(req.body?.image_captions)) {
            for (const item of req.body.image_captions) {
              const mediaId = parseOptionalInt(item?.id);
              if (!mediaId) continue;
              const caption = String(item?.caption ?? "").trim().slice(0, 500);
              await client.query(
                "UPDATE re_pdi_media SET caption = $1 WHERE id = $2 AND project_id = $3",
                [caption, mediaId, id]
              );
            }
          }

          if (Array.isArray(req.body?.document_metadata)) {
            for (const item of req.body.document_metadata) {
              const mediaId = parseOptionalInt(item?.id);
              if (!mediaId) continue;
              const title =
                item?.title !== undefined ? String(item.title ?? "").trim().slice(0, 300) : undefined;
              const documentType = String(item?.document_type ?? "").trim().slice(0, 100);
              const description = String(item?.description ?? "").trim().slice(0, 5000);
              if (title !== undefined) {
                if (title) {
                  const prevRes = await client.query(
                    "SELECT file_name, external_url FROM re_pdi_media WHERE id = $1 AND project_id = $2",
                    [mediaId, id]
                  );
                  const prevRow = prevRes.rows[0];
                  const renamed = prevRow
                    ? buildDocumentFileNameFromTitle(title, prevRow.file_name, !prevRow.external_url)
                    : undefined;
                  if (renamed) {
                    await client.query(
                      "UPDATE re_pdi_media SET title = $1, file_name = $2, document_type = $3, description = $4 WHERE id = $5 AND project_id = $6",
                      [title, renamed, documentType, description, mediaId, id]
                    );
                    continue;
                  }
                }
                await client.query(
                  "UPDATE re_pdi_media SET title = $1, document_type = $2, description = $3 WHERE id = $4 AND project_id = $5",
                  [title, documentType, description, mediaId, id]
                );
              } else {
                await client.query(
                  "UPDATE re_pdi_media SET document_type = $1, description = $2 WHERE id = $3 AND project_id = $4",
                  [documentType, description, mediaId, id]
                );
              }
            }
          }

          await client.query("COMMIT");
        }
      } catch (txError) {
        await client.query("ROLLBACK").catch(() => {});
        throw txError;
      } finally {
        client.release();
      }

      if (notFound) {
        return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
      }

      const hydrated = await fetchHydratedProjects(pool, id);
      res.json({ success: true, data: hydrated[0] });
    } catch (error: any) {
      console.error("Erro ao atualizar projeto PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar projeto PDI." });
    }
  });

  router.delete("/projects/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de projeto inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_projects WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir projeto PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir projeto PDI." });
    }
  });

  // Project Media Uploads & External Links
  router.post("/projects/:id/media", mediaUpload.array("files", 20), async (req, res) => {
    const projectId = parseOptionalInt(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, error: "ID de projeto inválido." });

    const mediaType = req.body?.media_type === "image" ? "image" : "document";
    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      return res.status(400).json({ success: false, error: "Nenhum arquivo enviado." });
    }

    const parseStringArrayBody = (raw: unknown, maxLen: number): string[] => {
      if (typeof raw === "string" && raw.trim()) {
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            return parsed.map((c) => String(c ?? "").trim().slice(0, maxLen));
          }
        } catch {
          return [raw.trim().slice(0, maxLen)];
        }
      } else if (Array.isArray(raw)) {
        return raw.map((c: unknown) => String(c ?? "").trim().slice(0, maxLen));
      }
      return [];
    };

    const captionsList = parseStringArrayBody(req.body?.captions, 500);
    const titlesList = parseStringArrayBody(req.body?.titles, 300);
    const documentTypesList = parseStringArrayBody(req.body?.document_types, 100);
    const descriptionsList = parseStringArrayBody(req.body?.descriptions, 5000);

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
      }

      const inserted: any[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const cleanName = sanitizeFileName(file.originalname);
        const ext = path.extname(cleanName).toLowerCase();
        const allowed = mediaType === "image" ? ALLOWED_IMAGE_EXT : ALLOWED_DOC_EXT;
        if (!allowed.has(ext)) {
          return res.status(400).json({
            success: false,
            error: `Formato de arquivo não permitido para "${cleanName}".`,
          });
        }
        const category = inferFileCategory(cleanName, file.mimetype, mediaType);
        const caption = captionsList[i] || "";
        const title =
          titlesList[i] ||
          (typeof req.body?.title === "string" ? req.body.title.trim().slice(0, 300) : "");
        const documentType =
          documentTypesList[i] ||
          (typeof req.body?.document_type === "string"
            ? req.body.document_type.trim().slice(0, 100)
            : "");
        const description =
          descriptionsList[i] ||
          (typeof req.body?.description === "string"
            ? req.body.description.trim().slice(0, 5000)
            : "");
        const savedFileName =
          mediaType === "document" && title
            ? buildDocumentFileNameFromTitle(title, cleanName, true)
            : cleanName;
        const ins = await pool.query(
          `INSERT INTO re_pdi_media (
            project_id, media_type, file_name, mime_type, file_size, file_category, caption, title, document_type, description, file_data
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
          RETURNING id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption,
                    COALESCE(title, '') AS title, COALESCE(document_type, '') AS document_type, COALESCE(description, '') AS description, created_at`,
          [
            projectId,
            mediaType,
            savedFileName,
            file.mimetype || "application/octet-stream",
            file.size,
            category,
            caption,
            title,
            documentType,
            description,
            file.buffer,
          ]
        );
        const row = ins.rows[0];
        inserted.push({
          id: Number(row.id),
          project_id: Number(row.project_id),
          media_type: row.media_type,
          file_name: row.file_name,
          mime_type: row.mime_type || "",
          file_size: Number(row.file_size || 0),
          file_category: row.file_category || category,
          external_url: null,
          url: `/api/reg/pdi/media/${row.id}`,
          caption: row.caption || "",
          title: row.title || "",
          document_type: row.document_type || "",
          description: row.description || "",
          created_at: row.created_at,
        });
      }

      res.json({ success: true, data: inserted });
    } catch (error: any) {
      console.error("Erro ao enviar mídia do projeto PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar arquivos do projeto." });
    }
  });

  router.post("/projects/:id/media-link", async (req, res) => {
    const projectId = parseOptionalInt(req.params.id);
    if (!projectId) return res.status(400).json({ success: false, error: "ID de projeto inválido." });

    const externalUrl = String(req.body?.external_url || "").trim();
    if (!isSafeHttpUrl(externalUrl)) {
      return res.status(400).json({ success: false, error: "Informe uma URL válida iniciada por http:// ou https://." });
    }

    const mediaType = req.body?.media_type === "image" ? "image" : "document";
    const rawFileName = sanitizeFileName(String(req.body?.file_name || externalUrl));
    const fileCategory = String(req.body?.file_category || "video").trim().slice(0, 40) || "video";
    const title = String(req.body?.title || "").trim().slice(0, 300);
    const fileName =
      mediaType === "document" && title
        ? buildDocumentFileNameFromTitle(title, rawFileName, false)
        : rawFileName;
    const documentType = String(req.body?.document_type || "").trim().slice(0, 100);
    const description = String(req.body?.description || "").trim().slice(0, 5000);

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
      }

      const ins = await pool.query(
        `INSERT INTO re_pdi_media (
          project_id, media_type, file_name, mime_type, file_size, file_category, external_url, title, document_type, description
        ) VALUES ($1, $2, $3, 'text/uri-list', 0, $4, $5, $6, $7, $8)
        RETURNING id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption,
                  COALESCE(title, '') AS title, COALESCE(document_type, '') AS document_type, COALESCE(description, '') AS description, created_at`,
        [projectId, mediaType, fileName, fileCategory, externalUrl, title, documentType, description]
      );
      const row = ins.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          project_id: Number(row.project_id),
          media_type: row.media_type,
          file_name: row.file_name,
          mime_type: row.mime_type || "",
          file_size: 0,
          file_category: row.file_category,
          external_url: row.external_url,
          url: row.external_url,
          caption: row.caption || "",
          title: row.title || "",
          document_type: row.document_type || "",
          description: row.description || "",
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao salvar link externo PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar link externo do projeto." });
    }
  });

  router.get("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de mídia inválido." });

    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT file_name, mime_type, media_type, file_category, external_url, file_data FROM re_pdi_media WHERE id = $1",
        [id]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Arquivo não encontrado." });
      }
      const row = result.rows[0];
      if (row.external_url && isSafeHttpUrl(row.external_url)) {
        return res.redirect(302, row.external_url);
      }
      if (!row.file_data) {
        return res.status(404).json({ success: false, error: "Conteúdo do arquivo indisponível." });
      }

      const safeName = sanitizeFileName(row.file_name);
      const forceDownload = req.query.download === "1" || req.query.download === "true";
      const isInline =
        !forceDownload &&
        (row.media_type === "image" ||
          row.file_category === "pdf" ||
          row.file_category === "video" ||
          String(row.mime_type || "").startsWith("image/") ||
          String(row.mime_type || "").startsWith("video/") ||
          row.mime_type === "application/pdf");

      res.setHeader("Content-Type", row.mime_type || "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Disposition",
        `${isInline ? "inline" : "attachment"}; filename="${safeName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`
      );
      res.send(row.file_data);
    } catch (error: any) {
      console.error("Erro ao baixar mídia PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao recuperar arquivo." });
    }
  });

  // ==================== ACERVO CENTRALIZADO DE DOCUMENTOS PDI ====================
  const formatCentralDocumentRow = (row: any) => {
    const pid =
      row.project_id !== null && row.project_id !== undefined ? Number(row.project_id) : null;
    return {
      id: Number(row.id),
      project_id: pid,
      project_name: row.project_name || null,
      project_cycle: row.project_cycle || null,
      scope: pid ? "project" : "program",
      media_type: row.media_type === "image" ? "image" : "document",
      file_name: row.file_name,
      mime_type: row.mime_type || "",
      file_size: Number(row.file_size || 0),
      file_category:
        row.file_category || inferFileCategory(row.file_name, row.mime_type, row.media_type),
      external_url: row.external_url || null,
      url: row.external_url || `/api/reg/pdi/media/${row.id}`,
      caption: row.caption || "",
      title: row.title || "",
      document_type: row.document_type || "",
      description: row.description || "",
      publication_date: row.publication_date || null,
      cover_image: row.cover_image || "",
      cover_format: row.cover_format === "paisagem" ? "paisagem" : "retrato",
      created_at: row.created_at,
    };
  };

  async function fetchHydratedDocumentById(pool: Pool, docId: number) {
    const res = await pool.query(
      `SELECT m.id, m.project_id, m.media_type, m.file_name, m.mime_type, m.file_size,
              m.file_category, m.external_url, m.caption,
              COALESCE(m.title, '') AS title,
              COALESCE(m.document_type, '') AS document_type,
              COALESCE(m.description, '') AS description,
              CASE WHEN m.publication_date IS NOT NULL THEN TO_CHAR(m.publication_date, 'YYYY-MM-DD') ELSE NULL END AS publication_date,
              COALESCE(m.cover_image, '') AS cover_image,
              COALESCE(NULLIF(m.cover_format, ''), 'retrato') AS cover_format,
              m.created_at,
              p.project_name AS project_name,
              p.cycle AS project_cycle
       FROM re_pdi_media m
       LEFT JOIN re_pdi_projects p ON p.id = m.project_id
       WHERE m.id = $1`,
      [docId]
    );
    if (res.rows.length === 0) return null;
    return formatCentralDocumentRow(res.rows[0]);
  }

  router.get("/documents", async (_req, res) => {
    try {
      const pool = getDbPool();
      const result = await pool.query(
        `SELECT m.id, m.project_id, m.media_type, m.file_name, m.mime_type, m.file_size,
                m.file_category, m.external_url, m.caption,
                COALESCE(m.title, '') AS title,
                COALESCE(m.document_type, '') AS document_type,
                COALESCE(m.description, '') AS description,
                CASE WHEN m.publication_date IS NOT NULL THEN TO_CHAR(m.publication_date, 'YYYY-MM-DD') ELSE NULL END AS publication_date,
                COALESCE(m.cover_image, '') AS cover_image,
                COALESCE(NULLIF(m.cover_format, ''), 'retrato') AS cover_format,
                m.created_at,
                p.project_name AS project_name,
                p.cycle AS project_cycle
         FROM re_pdi_media m
         LEFT JOIN re_pdi_projects p ON p.id = m.project_id
         WHERE m.media_type = 'document'
         ORDER BY COALESCE(m.publication_date, m.created_at::date) DESC, m.created_at DESC, m.id DESC`
      );
      res.json({ success: true, data: result.rows.map(formatCentralDocumentRow) });
    } catch (error: any) {
      console.error("Erro ao listar documentos PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao listar documentos do PDI." });
    }
  });

  router.post("/documents", mediaUpload.single("file"), async (req, res) => {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ success: false, error: "Selecione um arquivo para envio." });
    }

    const cleanName = sanitizeFileName(file.originalname);
    const ext = path.extname(cleanName).toLowerCase();
    if (!ALLOWED_DOC_EXT.has(ext)) {
      return res.status(400).json({
        success: false,
        error: `Formato não permitido para "${cleanName}". Envie PDF, Excel, PowerPoint ou Vídeo.`,
      });
    }

    const rawProjectId = req.body?.project_id;
    const projectId =
      rawProjectId === undefined ||
      rawProjectId === null ||
      rawProjectId === "" ||
      rawProjectId === "program"
        ? null
        : parseOptionalInt(rawProjectId);
    if (
      rawProjectId !== undefined &&
      rawProjectId !== null &&
      rawProjectId !== "" &&
      rawProjectId !== "program" &&
      !projectId
    ) {
      return res.status(400).json({ success: false, error: "Projeto selecionado inválido." });
    }

    const title = String(req.body?.title || "").trim().slice(0, 300);
    const documentType = String(req.body?.document_type || "").trim().slice(0, 100);
    const description = String(req.body?.description || "").trim().slice(0, 5000);
    const rawPubDate = String(req.body?.publication_date || "").trim();
    const publicationDate = rawPubDate ? parseOptionalIsoDate(rawPubDate) : null;
    if (rawPubDate && !publicationDate) {
      return res.status(400).json({ success: false, error: "Data de publicação inválida." });
    }
    const category = inferFileCategory(cleanName, file.mimetype, "document");
    const savedFileName = title ? buildDocumentFileNameFromTitle(title, cleanName, true) : cleanName;
    const replaceMediaId = parseOptionalInt(req.body?.replace_media_id);
    const coverImage = sanitizeCoverImage(req.body?.cover_image);
    const coverFormat = sanitizeCoverFormat(req.body?.cover_format);

    try {
      const pool = getDbPool();
      if (projectId !== null) {
        const exists = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
        if (exists.rows.length === 0) {
          return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
        }
      }

      if (replaceMediaId) {
        const upd = await pool.query(
          `UPDATE re_pdi_media
           SET project_id = $1,
               media_type = 'document',
               file_name = $2,
               mime_type = $3,
               file_size = $4,
               file_category = $5,
               external_url = NULL,
               title = $6,
               document_type = $7,
               description = $8,
               publication_date = $9::date,
               cover_image = $10,
               cover_format = $11,
               file_data = $12
           WHERE id = $13
           RETURNING id`,
          [
            projectId,
            savedFileName,
            file.mimetype || "application/octet-stream",
            file.size,
            category,
            title,
            documentType,
            description,
            publicationDate,
            coverImage,
            coverFormat,
            file.buffer,
            replaceMediaId,
          ]
        );
        if (upd.rows.length === 0) {
          return res.status(404).json({ success: false, error: "Documento PDI não encontrado para atualização." });
        }
        const hydrated = await fetchHydratedDocumentById(pool, Number(upd.rows[0].id));
        return res.json({ success: true, data: hydrated });
      }

      const ins = await pool.query(
        `INSERT INTO re_pdi_media (
          project_id, media_type, file_name, mime_type, file_size, file_category,
          caption, title, document_type, description, publication_date, cover_image, cover_format, file_data
        ) VALUES ($1, 'document', $2, $3, $4, $5, '', $6, $7, $8, $9::date, $10, $11, $12)
        RETURNING id`,
        [
          projectId,
          savedFileName,
          file.mimetype || "application/octet-stream",
          file.size,
          category,
          title,
          documentType,
          description,
          publicationDate,
          coverImage,
          coverFormat,
          file.buffer,
        ]
      );
      const hydrated = await fetchHydratedDocumentById(pool, Number(ins.rows[0].id));
      res.status(201).json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao cadastrar documento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar documento do PDI." });
    }
  });

  // Chunked document upload (resilient for files > 1.5 MB across proxies and serverless limits)
  router.post("/documents/upload-chunk", mediaUpload.single("chunk"), async (req, res) => {
    const file = req.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      return res.status(400).json({ success: false, error: "Parte do arquivo não recebida." });
    }

    const uploadId = String(req.body?.upload_id || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(uploadId)) {
      return res.status(400).json({ success: false, error: "Identificador de envio inválido." });
    }

    const chunkIndex = Number.parseInt(String(req.body?.chunk_index ?? ""), 10);
    const totalChunks = Number.parseInt(String(req.body?.total_chunks ?? ""), 10);
    if (
      !Number.isInteger(chunkIndex) ||
      !Number.isInteger(totalChunks) ||
      totalChunks < 1 ||
      totalChunks > 40 ||
      chunkIndex < 0 ||
      chunkIndex >= totalChunks
    ) {
      return res.status(400).json({ success: false, error: "Índice de parte do arquivo inválido." });
    }

    if (file.buffer.length > 3 * 1024 * 1024) {
      return res.status(413).json({ success: false, error: "Parte do arquivo excede o tamanho permitido." });
    }

    try {
      const pool = getDbPool();
      if (chunkIndex === 0) {
        await pool
          .query("DELETE FROM re_pdi_upload_chunks WHERE created_at < NOW() - INTERVAL '2 hours'")
          .catch(() => {});
      }
      await pool.query(
        `INSERT INTO re_pdi_upload_chunks (upload_id, chunk_index, chunk_data)
         VALUES ($1, $2, $3)
         ON CONFLICT (upload_id, chunk_index)
         DO UPDATE SET chunk_data = EXCLUDED.chunk_data, created_at = NOW()`,
        [uploadId, chunkIndex, file.buffer]
      );
      res.json({ success: true, chunk_index: chunkIndex });
    } catch (error: any) {
      console.error("Erro ao receber parte do documento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao receber parte do arquivo." });
    }
  });

  router.post("/documents/upload-complete", async (req, res) => {
    const uploadId = String(req.body?.upload_id || "").trim();
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(uploadId)) {
      return res.status(400).json({ success: false, error: "Identificador de envio inválido." });
    }

    const totalChunks = Number.parseInt(String(req.body?.total_chunks ?? ""), 10);
    if (!Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 40) {
      return res.status(400).json({ success: false, error: "Quantidade de partes inválida." });
    }

    const cleanName = sanitizeFileName(String(req.body?.file_name || "documento.pdf"));
    const ext = path.extname(cleanName).toLowerCase();
    if (!ALLOWED_DOC_EXT.has(ext)) {
      return res.status(400).json({
        success: false,
        error: `Formato não permitido para "${cleanName}". Envie PDF, Excel, PowerPoint ou Vídeo.`,
      });
    }

    const rawProjectId = req.body?.project_id;
    const projectId =
      rawProjectId === undefined ||
      rawProjectId === null ||
      rawProjectId === "" ||
      rawProjectId === "program"
        ? null
        : parseOptionalInt(rawProjectId);
    if (
      rawProjectId !== undefined &&
      rawProjectId !== null &&
      rawProjectId !== "" &&
      rawProjectId !== "program" &&
      !projectId
    ) {
      return res.status(400).json({ success: false, error: "Projeto selecionado inválido." });
    }

    const title = String(req.body?.title || "").trim().slice(0, 300);
    const documentType = String(req.body?.document_type || "").trim().slice(0, 100);
    const description = String(req.body?.description || "").trim().slice(0, 5000);
    const rawPubDate = String(req.body?.publication_date || "").trim();
    const publicationDate = rawPubDate ? parseOptionalIsoDate(rawPubDate) : null;
    if (rawPubDate && !publicationDate) {
      return res.status(400).json({ success: false, error: "Data de publicação inválida." });
    }
    const mimeType = String(req.body?.mime_type || "application/octet-stream").trim().slice(0, 150) || "application/octet-stream";
    const category = inferFileCategory(cleanName, mimeType, "document");
    const savedFileName = title ? buildDocumentFileNameFromTitle(title, cleanName, true) : cleanName;
    const replaceMediaId = parseOptionalInt(req.body?.replace_media_id);
    const coverImage = sanitizeCoverImage(req.body?.cover_image);
    const coverFormat = sanitizeCoverFormat(req.body?.cover_format);

    const pool = getDbPool();
    const client = await pool.connect();
    try {
      if (projectId !== null) {
        const exists = await client.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
        if (exists.rows.length === 0) {
          return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
        }
      }

      const checkRes = await client.query(
        `SELECT COUNT(*)::int AS cnt,
                COALESCE(SUM(octet_length(chunk_data)), 0)::bigint AS total_bytes
         FROM re_pdi_upload_chunks
         WHERE upload_id = $1`,
        [uploadId]
      );
      const count = Number(checkRes.rows[0]?.cnt || 0);
      const totalBytes = Number(checkRes.rows[0]?.total_bytes || 0);
      if (count !== totalChunks || totalBytes <= 0) {
        return res.status(400).json({
          success: false,
          error: "Envio incompleto do arquivo. Tente salvar novamente.",
        });
      }
      if (totalBytes > MAX_PDI_MEDIA_BYTES) {
        await client.query("DELETE FROM re_pdi_upload_chunks WHERE upload_id = $1", [uploadId]);
        return res.status(413).json({
          success: false,
          error: "O arquivo enviado excede o limite máximo permitido de 30 MB.",
        });
      }

      await client.query("BEGIN");
      let targetMediaId: number;
      if (replaceMediaId) {
        const upd = await client.query(
          `UPDATE re_pdi_media m
           SET project_id = $1::integer,
               media_type = 'document',
               file_name = $2::varchar,
               mime_type = $3::varchar,
               file_size = agg.total_size,
               file_category = $4::varchar,
               external_url = NULL,
               title = $5::text,
               document_type = $6::varchar,
               description = $7::text,
               publication_date = $8::date,
               cover_image = $9::text,
               cover_format = $10::varchar,
               file_data = agg.data
           FROM (
             SELECT COALESCE(SUM(octet_length(chunk_data)), 0) AS total_size,
                    string_agg(chunk_data, ''::bytea ORDER BY chunk_index) AS data
             FROM re_pdi_upload_chunks
             WHERE upload_id = $11
           ) AS agg
           WHERE m.id = $12
           RETURNING m.id`,
          [
            projectId,
            savedFileName,
            mimeType,
            category,
            title,
            documentType,
            description,
            publicationDate,
            coverImage,
            coverFormat,
            uploadId,
            replaceMediaId,
          ]
        );
        if (upd.rows.length === 0) {
          await client.query("ROLLBACK").catch(() => {});
          return res.status(404).json({ success: false, error: "Documento PDI não encontrado para atualização." });
        }
        targetMediaId = Number(upd.rows[0].id);
      } else {
        const ins = await client.query(
          `INSERT INTO re_pdi_media (
            project_id, media_type, file_name, mime_type, file_size, file_category,
            caption, title, document_type, description, publication_date, cover_image, cover_format, file_data
          )
          SELECT
            $1::integer,
            'document',
            $2::varchar,
            $3::varchar,
            COALESCE(SUM(octet_length(chunk_data)), 0),
            $4::varchar,
            '',
            $5::text,
            $6::varchar,
            $7::text,
            $8::date,
            $9::text,
            $10::varchar,
            string_agg(chunk_data, ''::bytea ORDER BY chunk_index)
          FROM re_pdi_upload_chunks
          WHERE upload_id = $11
          RETURNING id`,
          [
            projectId,
            savedFileName,
            mimeType,
            category,
            title,
            documentType,
            description,
            publicationDate,
            coverImage,
            coverFormat,
            uploadId,
          ]
        );
        targetMediaId = Number(ins.rows[0].id);
      }
      await client.query("DELETE FROM re_pdi_upload_chunks WHERE upload_id = $1", [uploadId]);
      await client.query("COMMIT");

      const hydrated = await fetchHydratedDocumentById(pool, targetMediaId);
      res.status(replaceMediaId ? 200 : 201).json({ success: true, data: hydrated });
    } catch (error: any) {
      await client.query("ROLLBACK").catch(() => {});
      console.error("Erro ao finalizar envio em partes do documento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao montar e salvar o documento do PDI." });
    } finally {
      client.release();
    }
  });

  router.post("/documents/link", async (req, res) => {
    const externalUrl = String(req.body?.external_url || "").trim();
    if (!isSafeHttpUrl(externalUrl)) {
      return res.status(400).json({
        success: false,
        error: "Informe uma URL válida iniciada por http:// ou https://.",
      });
    }

    const rawProjectId = req.body?.project_id;
    const projectId =
      rawProjectId === undefined ||
      rawProjectId === null ||
      rawProjectId === "" ||
      rawProjectId === "program"
        ? null
        : parseOptionalInt(rawProjectId);
    if (
      rawProjectId !== undefined &&
      rawProjectId !== null &&
      rawProjectId !== "" &&
      rawProjectId !== "program" &&
      !projectId
    ) {
      return res.status(400).json({ success: false, error: "Projeto selecionado inválido." });
    }

    const rawFileName = sanitizeFileName(String(req.body?.file_name || externalUrl));
    const fileCategory = String(req.body?.file_category || "pdf").trim().slice(0, 40) || "pdf";
    const title = String(req.body?.title || "").trim().slice(0, 300);
    const fileName = title
      ? buildDocumentFileNameFromTitle(title, rawFileName, false)
      : rawFileName;
    const documentType = String(req.body?.document_type || "").trim().slice(0, 100);
    const description = String(req.body?.description || "").trim().slice(0, 5000);
    const rawPubDate = String(req.body?.publication_date || "").trim();
    const publicationDate = rawPubDate ? parseOptionalIsoDate(rawPubDate) : null;
    if (rawPubDate && !publicationDate) {
      return res.status(400).json({ success: false, error: "Data de publicação inválida." });
    }
    const coverImage = sanitizeCoverImage(req.body?.cover_image);
    const coverFormat = sanitizeCoverFormat(req.body?.cover_format);

    try {
      const pool = getDbPool();
      if (projectId !== null) {
        const exists = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
        if (exists.rows.length === 0) {
          return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
        }
      }

      const ins = await pool.query(
        `INSERT INTO re_pdi_media (
          project_id, media_type, file_name, mime_type, file_size, file_category,
          external_url, caption, title, document_type, description, publication_date, cover_image, cover_format
        ) VALUES ($1, 'document', $2, 'text/uri-list', 0, $3, $4, '', $5, $6, $7, $8::date, $9, $10)
        RETURNING id`,
        [
          projectId,
          fileName,
          fileCategory,
          externalUrl,
          title,
          documentType,
          description,
          publicationDate,
          coverImage,
          coverFormat,
        ]
      );
      const hydrated = await fetchHydratedDocumentById(pool, Number(ins.rows[0].id));
      res.status(201).json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao cadastrar link de documento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao salvar link de documento." });
    }
  });

  router.put("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de mídia inválido." });

    try {
      const pool = getDbPool();
      const existingRes = await pool.query(
        `SELECT id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption,
                COALESCE(title, '') AS title,
                COALESCE(document_type, '') AS document_type,
                COALESCE(description, '') AS description,
                CASE WHEN publication_date IS NOT NULL THEN TO_CHAR(publication_date, 'YYYY-MM-DD') ELSE NULL END AS publication_date,
                COALESCE(cover_image, '') AS cover_image,
                COALESCE(NULLIF(cover_format, ''), 'retrato') AS cover_format
         FROM re_pdi_media
         WHERE id = $1`,
        [id]
      );
      if (existingRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Arquivo não encontrado." });
      }
      const prev = existingRes.rows[0];
      const nextCaption =
        req.body?.caption !== undefined
          ? String(req.body.caption ?? "").trim().slice(0, 500)
          : String(prev.caption ?? "");
      const nextTitle =
        req.body?.title !== undefined
          ? String(req.body.title ?? "").trim().slice(0, 300)
          : String(prev.title ?? "");
      const nextDocType =
        req.body?.document_type !== undefined
          ? String(req.body.document_type ?? "").trim().slice(0, 100)
          : String(prev.document_type ?? "");
      const nextDescription =
        req.body?.description !== undefined
          ? String(req.body.description ?? "").trim().slice(0, 5000)
          : String(prev.description ?? "");

      let nextPublicationDate: string | null = prev.publication_date || null;
      if (req.body?.publication_date !== undefined) {
        const rawPub = String(req.body.publication_date ?? "").trim();
        if (!rawPub) {
          nextPublicationDate = null;
        } else {
          const parsedPub = parseOptionalIsoDate(rawPub);
          if (!parsedPub) {
            return res.status(400).json({ success: false, error: "Data de publicação inválida." });
          }
          nextPublicationDate = parsedPub;
        }
      }

      const nextCoverImage =
        req.body?.cover_image !== undefined
          ? sanitizeCoverImage(req.body.cover_image)
          : String(prev.cover_image ?? "");
      const nextCoverFormat =
        req.body?.cover_format !== undefined
          ? sanitizeCoverFormat(req.body.cover_format)
          : sanitizeCoverFormat(prev.cover_format);

      let nextProjectId: number | null =
        prev.project_id !== null && prev.project_id !== undefined ? Number(prev.project_id) : null;
      if (req.body?.project_id !== undefined) {
        const rawPid = req.body.project_id;
        if (rawPid === null || rawPid === "" || rawPid === "program") {
          nextProjectId = null;
        } else {
          const parsedPid = parseOptionalInt(rawPid);
          if (!parsedPid) {
            return res.status(400).json({ success: false, error: "Projeto selecionado inválido." });
          }
          const projCheck = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [
            parsedPid,
          ]);
          if (projCheck.rows.length === 0) {
            return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
          }
          nextProjectId = parsedPid;
        }
      }

      let nextExternalUrl = prev.external_url;
      let switchedToExternalLink = false;
      if (req.body?.external_url !== undefined) {
        const candidateUrl = String(req.body.external_url || "").trim();
        if (candidateUrl) {
          if (!isSafeHttpUrl(candidateUrl)) {
            return res.status(400).json({
              success: false,
              error: "Informe uma URL válida iniciada por http:// ou https://.",
            });
          }
          nextExternalUrl = candidateUrl;
          if (!prev.external_url) {
            switchedToExternalLink = true;
          }
        }
      }

      let nextFileName = prev.file_name;
      if (prev.media_type === "document" && nextTitle) {
        nextFileName = buildDocumentFileNameFromTitle(
          nextTitle,
          prev.file_name,
          !nextExternalUrl
        );
      } else if (req.body?.file_name !== undefined && String(req.body.file_name).trim()) {
        nextFileName = sanitizeFileName(String(req.body.file_name).trim());
      }

      const nextFileCategory =
        req.body?.file_category !== undefined && String(req.body.file_category).trim()
          ? String(req.body.file_category).trim().slice(0, 40)
          : prev.file_category;

      if (switchedToExternalLink) {
        await pool.query(
          `UPDATE re_pdi_media
           SET project_id = $1,
               file_name = $2,
               mime_type = 'text/uri-list',
               file_size = 0,
               file_category = $3,
               external_url = $4,
               caption = $5,
               title = $6,
               document_type = $7,
               description = $8,
               publication_date = $9::date,
               cover_image = $10,
               cover_format = $11,
               file_data = NULL
           WHERE id = $12`,
          [
            nextProjectId,
            nextFileName,
            nextFileCategory,
            nextExternalUrl,
            nextCaption,
            nextTitle,
            nextDocType,
            nextDescription,
            nextPublicationDate,
            nextCoverImage,
            nextCoverFormat,
            id,
          ]
        );
      } else {
        await pool.query(
          `UPDATE re_pdi_media
           SET project_id = $1,
               file_name = $2,
               file_category = $3,
               external_url = $4,
               caption = $5,
               title = $6,
               document_type = $7,
               description = $8,
               publication_date = $9::date,
               cover_image = $10,
               cover_format = $11
           WHERE id = $12`,
          [
            nextProjectId,
            nextFileName,
            nextFileCategory,
            nextExternalUrl,
            nextCaption,
            nextTitle,
            nextDocType,
            nextDescription,
            nextPublicationDate,
            nextCoverImage,
            nextCoverFormat,
            id,
          ]
        );
      }
      const hydrated = await fetchHydratedDocumentById(pool, id);
      res.json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao atualizar metadados da mídia PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar dados do arquivo." });
    }
  });

  router.delete("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de mídia inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_media WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir mídia PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir arquivo." });
    }
  });

  // ==================== EVENTOS PDI ====================
  const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

  async function fetchHydratedEvents(pool: Pool, singleId?: number) {
    const eventsQuery = singleId
      ? await pool.query(
          `SELECT id, name, COALESCE(location, '') AS location, description,
                  TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
                  CASE WHEN end_date IS NOT NULL THEN TO_CHAR(end_date, 'YYYY-MM-DD') ELSE NULL END AS end_date,
                  created_at, updated_at
           FROM re_pdi_events
           WHERE id = $1`,
          [singleId]
        )
      : await pool.query(
          `SELECT id, name, COALESCE(location, '') AS location, description,
                  TO_CHAR(start_date, 'YYYY-MM-DD') AS start_date,
                  CASE WHEN end_date IS NOT NULL THEN TO_CHAR(end_date, 'YYYY-MM-DD') ELSE NULL END AS end_date,
                  created_at, updated_at
           FROM re_pdi_events
           ORDER BY start_date DESC, id DESC`
        );

    if (eventsQuery.rows.length === 0) return [];
    const eventIds = eventsQuery.rows.map((r) => Number(r.id));
    const imagesRes = await pool.query(
      `SELECT id, event_id, file_name, mime_type, file_size, caption,
              COALESCE(is_cover, FALSE) AS is_cover, created_at
       FROM re_pdi_event_images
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
        url: `/api/reg/pdi/event-images/${img.id}`,
        created_at: img.created_at,
      });
      imagesByEvent.set(evId, list);
    }

    return eventsQuery.rows.map((row) => {
      const imgs = imagesByEvent.get(Number(row.id)) || [];
      const explicitCover = imgs.find((i) => i.is_cover);
      return {
        id: Number(row.id),
        name: row.name,
        location: row.location || "",
        description: row.description || "",
        start_date: row.start_date,
        end_date: row.end_date || null,
        cover_image_id: explicitCover ? explicitCover.id : imgs[0]?.id ?? null,
        images: imgs,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    });
  }

  router.get("/events", async (_req, res) => {
    try {
      const pool = getDbPool();
      const events = await fetchHydratedEvents(pool);
      res.json({ success: true, data: events });
    } catch (error: any) {
      console.error("Erro ao listar eventos PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao listar eventos PDI." });
    }
  });

  router.post("/events", async (req, res) => {
    try {
      const name = String(req.body?.name || "").trim().slice(0, 300);
      const location = String(req.body?.location || "").trim().slice(0, 300);
      const description = String(req.body?.description || "").trim().slice(0, 15000);
      const startDate = String(req.body?.start_date || "").trim();
      const endDateRaw = String(req.body?.end_date || "").trim();
      const endDate = endDateRaw || null;

      if (!name) {
        return res.status(400).json({ success: false, error: "Informe o nome do evento." });
      }
      if (!ISO_DATE_RE.test(startDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data Início válida." });
      }
      if (endDate && !ISO_DATE_RE.test(endDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data Fim válida." });
      }
      if (endDate && endDate < startDate) {
        return res.status(400).json({
          success: false,
          error: "A Data Fim não pode ser anterior à Data Início.",
        });
      }

      const pool = getDbPool();
      const inserted = await pool.query(
        `INSERT INTO re_pdi_events (name, location, description, start_date, end_date, updated_at)
         VALUES ($1, $2, $3, $4::date, $5::date, NOW())
         RETURNING id`,
        [name, location, description, startDate, endDate]
      );
      const [hydrated] = await fetchHydratedEvents(pool, Number(inserted.rows[0].id));
      res.status(201).json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao cadastrar evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao cadastrar evento PDI." });
    }
  });

  router.put("/events/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de evento inválido." });

    try {
      const name = String(req.body?.name || "").trim().slice(0, 300);
      const location = String(req.body?.location || "").trim().slice(0, 300);
      const description = String(req.body?.description || "").trim().slice(0, 15000);
      const startDate = String(req.body?.start_date || "").trim();
      const endDateRaw = String(req.body?.end_date || "").trim();
      const endDate = endDateRaw || null;

      if (!name) {
        return res.status(400).json({ success: false, error: "Informe o nome do evento." });
      }
      if (!ISO_DATE_RE.test(startDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data Início válida." });
      }
      if (endDate && !ISO_DATE_RE.test(endDate)) {
        return res.status(400).json({ success: false, error: "Informe uma Data Fim válida." });
      }
      if (endDate && endDate < startDate) {
        return res.status(400).json({
          success: false,
          error: "A Data Fim não pode ser anterior à Data Início.",
        });
      }

      const pool = getDbPool();
      const updated = await pool.query(
        `UPDATE re_pdi_events
         SET name = $1, location = $2, description = $3, start_date = $4::date, end_date = $5::date, updated_at = NOW()
         WHERE id = $6
         RETURNING id`,
        [name, location, description, startDate, endDate, id]
      );
      if (updated.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Evento não encontrado." });
      }
      const coverImageId = parseOptionalInt(req.body?.cover_image_id);
      if (coverImageId) {
        const ownsImage = await pool.query(
          "SELECT id FROM re_pdi_event_images WHERE id = $1 AND event_id = $2",
          [coverImageId, id]
        );
        if (ownsImage.rows.length > 0) {
          await pool.query("UPDATE re_pdi_event_images SET is_cover = FALSE WHERE event_id = $1", [id]);
          await pool.query(
            "UPDATE re_pdi_event_images SET is_cover = TRUE WHERE id = $1 AND event_id = $2",
            [coverImageId, id]
          );
        }
      }
      const [hydrated] = await fetchHydratedEvents(pool, id);
      res.json({ success: true, data: hydrated });
    } catch (error: any) {
      console.error("Erro ao atualizar evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar evento PDI." });
    }
  });

  router.delete("/events/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de evento inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_events WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir evento PDI." });
    }
  });

  router.post("/events/:id/images", mediaUpload.array("files", 20), async (req, res) => {
    const eventId = parseOptionalInt(req.params.id);
    if (!eventId) return res.status(400).json({ success: false, error: "ID de evento inválido." });

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_pdi_events WHERE id = $1", [eventId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Evento não encontrado." });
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
        if (!ALLOWED_IMAGE_EXT.has(ext)) {
          return res.status(400).json({
            success: false,
            error: `Formato inválido para "${cleanName}". Envie imagens PNG, JPG, GIF ou WEBP.`,
          });
        }
        const caption = captions[i] || "";
        const markAsCover = Number.isInteger(parsedCoverIndex) && parsedCoverIndex === i;
        if (markAsCover) {
          await pool.query("UPDATE re_pdi_event_images SET is_cover = FALSE WHERE event_id = $1", [
            eventId,
          ]);
        }
        const ins = await pool.query(
          `INSERT INTO re_pdi_event_images (event_id, file_name, mime_type, file_size, file_data, caption, is_cover)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           RETURNING id, event_id, file_name, mime_type, file_size, caption, COALESCE(is_cover, FALSE) AS is_cover, created_at`,
          [eventId, cleanName, file.mimetype || "image/jpeg", file.size, file.buffer, caption, markAsCover]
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
          url: `/api/reg/pdi/event-images/${row.id}`,
          created_at: row.created_at,
        });
      }

      res.status(201).json({ success: true, data: inserted });
    } catch (error: any) {
      console.error("Erro ao enviar imagens do evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao enviar imagens do evento." });
    }
  });

  router.get("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      const result = await pool.query(
        "SELECT file_name, mime_type, file_data FROM re_pdi_event_images WHERE id = $1",
        [id]
      );
      if (result.rows.length === 0 || !result.rows[0].file_data) {
        return res.status(404).json({ success: false, error: "Imagem não encontrada." });
      }
      const row = result.rows[0];
      res.setHeader("Content-Type", row.mime_type || "image/jpeg");
      res.setHeader("Content-Disposition", `inline; filename="${sanitizeFileName(row.file_name)}"`);
      res.setHeader("Cache-Control", "public, max-age=86400");
      return res.send(row.file_data);
    } catch (error: any) {
      console.error("Erro ao servir imagem do evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao carregar imagem do evento." });
    }
  });

  router.put("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      const existing = await pool.query(
        "SELECT id, event_id, caption, COALESCE(is_cover, FALSE) AS is_cover FROM re_pdi_event_images WHERE id = $1",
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
        await pool.query("UPDATE re_pdi_event_images SET is_cover = FALSE WHERE event_id = $1", [
          eventId,
        ]);
      }

      const upd = await pool.query(
        `UPDATE re_pdi_event_images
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
          url: `/api/reg/pdi/event-images/${row.id}`,
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar imagem do evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar imagem do evento." });
    }
  });

  router.delete("/event-images/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de imagem inválido." });
    try {
      const pool = getDbPool();
      await pool.query("DELETE FROM re_pdi_event_images WHERE id = $1", [id]);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Erro ao excluir imagem do evento PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao excluir imagem do evento." });
    }
  });

  router.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && err.name === "MulterError") {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          success: false,
          error: "O arquivo enviado excede o limite máximo permitido de 30 MB.",
        });
      }
      return res.status(400).json({
        success: false,
        error: err.message || "Erro ao processar o arquivo enviado.",
      });
    }
    return next(err);
  });

  return router;
}
