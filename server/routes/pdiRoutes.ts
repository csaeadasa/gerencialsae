import express from "express";
import multer from "multer";
import path from "path";
import type { Pool, PoolClient } from "pg";

const ALLOWED_IMAGE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp"]);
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

function parseOptionalInt(val: unknown): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number.parseInt(String(val), 10);
  return Number.isFinite(num) ? num : null;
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
      project_id INTEGER NOT NULL REFERENCES re_pdi_projects(id) ON DELETE CASCADE,
      media_type VARCHAR(30) NOT NULL DEFAULT 'document',
      file_name VARCHAR(300) NOT NULL,
      mime_type VARCHAR(150) DEFAULT '',
      file_size BIGINT NOT NULL DEFAULT 0,
      file_category VARCHAR(50) DEFAULT 'other',
      external_url TEXT,
      caption TEXT DEFAULT '',
      file_data BYTEA,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS external_url TEXT;
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS caption TEXT DEFAULT '';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS file_category VARCHAR(50) DEFAULT 'other';
    ALTER TABLE re_pdi_media ADD COLUMN IF NOT EXISTS file_data BYTEA;

    CREATE INDEX IF NOT EXISTS idx_re_pdi_projects_cycle ON re_pdi_projects(cycle);
    CREATE INDEX IF NOT EXISTS idx_re_pdi_media_project_id ON re_pdi_media(project_id);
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
              file_category, external_url, caption, created_at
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

  const mediaUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 20 },
  });

  // Options (Cycles + Partners + Program Resolutions)
  router.get("/options", async (_req, res) => {
    try {
      const pool = getDbPool();
      const [cyclesRes, partnersRes, programRes] = await Promise.all([
        pool.query(`${CYCLE_SELECT_SQL} ORDER BY c.id ASC`),
        pool.query("SELECT id, name FROM re_pdi_partners ORDER BY name ASC"),
        pool.query(
          `${PROGRAM_RESOLUTION_SELECT_SQL} ORDER BY r.ano ASC NULLS LAST, r.numero ASC NULLS LAST, pr.id ASC`
        ),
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
        const ins = await pool.query(
          `INSERT INTO re_pdi_media (
            project_id, media_type, file_name, mime_type, file_size, file_category, caption, file_data
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          RETURNING id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption, created_at`,
          [
            projectId,
            mediaType,
            cleanName,
            file.mimetype || "application/octet-stream",
            file.size,
            category,
            caption,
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
    const fileName = sanitizeFileName(String(req.body?.file_name || externalUrl));
    const fileCategory = String(req.body?.file_category || "video").trim().slice(0, 40) || "video";

    try {
      const pool = getDbPool();
      const exists = await pool.query("SELECT id FROM re_pdi_projects WHERE id = $1", [projectId]);
      if (exists.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Projeto PDI não encontrado." });
      }

      const ins = await pool.query(
        `INSERT INTO re_pdi_media (
          project_id, media_type, file_name, mime_type, file_size, file_category, external_url
        ) VALUES ($1, $2, $3, 'text/uri-list', 0, $4, $5)
        RETURNING id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption, created_at`,
        [projectId, mediaType, fileName, fileCategory, externalUrl]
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
      const isInline =
        row.media_type === "image" ||
        row.file_category === "pdf" ||
        row.file_category === "video" ||
        String(row.mime_type || "").startsWith("image/") ||
        String(row.mime_type || "").startsWith("video/") ||
        row.mime_type === "application/pdf";

      res.setHeader("Content-Type", row.mime_type || "application/octet-stream");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader(
        "Content-Disposition",
        `${isInline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(safeName)}`
      );
      res.send(row.file_data);
    } catch (error: any) {
      console.error("Erro ao baixar mídia PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao recuperar arquivo." });
    }
  });

  router.put("/media/:id", async (req, res) => {
    const id = parseOptionalInt(req.params.id);
    if (!id) return res.status(400).json({ success: false, error: "ID de mídia inválido." });

    try {
      const caption = String(req.body?.caption ?? "").trim().slice(0, 500);
      const pool = getDbPool();
      const upd = await pool.query(
        `UPDATE re_pdi_media
         SET caption = $1
         WHERE id = $2
         RETURNING id, project_id, media_type, file_name, mime_type, file_size, file_category, external_url, caption, created_at`,
        [caption, id]
      );
      if (upd.rows.length === 0) {
        return res.status(404).json({ success: false, error: "Arquivo não encontrado." });
      }
      const row = upd.rows[0];
      res.json({
        success: true,
        data: {
          id: Number(row.id),
          project_id: Number(row.project_id),
          media_type: row.media_type === "image" ? "image" : "document",
          file_name: row.file_name,
          mime_type: row.mime_type || "",
          file_size: Number(row.file_size || 0),
          file_category: row.file_category || inferFileCategory(row.file_name, row.mime_type, row.media_type),
          external_url: row.external_url || null,
          url: row.external_url || `/api/reg/pdi/media/${row.id}`,
          caption: row.caption || "",
          created_at: row.created_at,
        },
      });
    } catch (error: any) {
      console.error("Erro ao atualizar legenda da mídia PDI:", error);
      res.status(500).json({ success: false, error: "Erro ao atualizar legenda da imagem." });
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

  return router;
}
