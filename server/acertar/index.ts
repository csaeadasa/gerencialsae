// Módulo Acertar (Metodologia Acertar — auditoria e certificação das informações do SNIS).
// API montada pelo servidor principal em /api/acertar, atrás da sessão do Gerencial SAE.
import express from "express";
import { ACERTAR_SCHEMA, T, acertarConnectionInfo, acertarConnectionSource, acertarDbConfigured, one, q } from "./db.js";
import { MIGRATIONS, runAcertarMigrations } from "./migrations.js";
import { wrap, errorHandler, apiNotFound } from "./lib/http.js";
import { authUserDe, loginDe, perfilDe } from "./usuario.js";
import auditoriasRoutes from "./routes/auditorias.js";
import avaliacoesRoutes from "./routes/avaliacoes.js";
import solicitacoesRoutes from "./routes/solicitacoes.js";
import evidenciasRoutes from "./routes/evidencias.js";
import autodiagnosticoRoutes from "./routes/autodiagnostico.js";
import refRoutes from "./routes/ref.js";
import loteRoutes from "./routes/lote.js";
import anexosRoutes from "./routes/anexos.js";
import documentosRoutes from "./routes/documentos.js";
import controlesRoutes from "./routes/controles.js";
import exatidaoRoutes from "./routes/exatidao.js";

export { runAcertarMigrations } from "./migrations.js";
export { setAcertarConnectionResolver } from "./db.js";

/** Caminho da API do módulo (relativo a /api) e permissão exigida pelo controle de acesso do sistema. */
export const ACERTAR_API_PREFIX = "/acertar";
export const ACERTAR_MODULE_ID = "fisc_acertar";

/**
 * Ação de permissão exigida por uma rota do módulo quando ela difere do padrão do sistema
 * (GET = view, POST = create, PUT = edit, DELETE = delete). Devolve null para usar o padrão.
 * As operações em lote usam POST mas excluem ou alteram registros existentes.
 */
export function acertarPermissionAction(method: string, apiPath: string): "delete" | "edit" | null {
  if (method !== "POST" || !apiPath.startsWith(ACERTAR_API_PREFIX)) return null;
  // ações da metodologia que reclassificam/recalculam registros existentes
  if (/\/auditorias\/\d+\/(controles\/(auditor-independente|congelar)|recalcular)$/.test(apiPath)) return "edit";
  if (!apiPath.startsWith(`${ACERTAR_API_PREFIX}/lote/`)) return null;
  if (apiPath.endsWith("/excluir")) return "delete";
  if (apiPath.endsWith("/status")) return "edit";
  return null;
}

export function createAcertarRouter(): express.Router {
  const router = express.Router();

  let acertarInitPromise: Promise<void> | null = null;

  // sem banco configurado nada funciona: resposta clara em vez de erro 500 em cada rota
  router.use(async (_req, res, next) => {
    if (!acertarDbConfigured()) {
      return res.status(503).json({
        error: "Banco de dados do Acertar não configurado. Defina DATABASE_URL (ou ACERTAR_DATABASE_URL) no ambiente.",
      });
    }
    if (process.env.VERCEL && !acertarInitPromise) {
      acertarInitPromise = runAcertarMigrations().catch((err) => {
        acertarInitPromise = null;
        throw err;
      });
    }
    if (acertarInitPromise) {
      try {
        await acertarInitPromise;
      } catch (err) {
        return next(err);
      }
    }
    return next();
  });

  // diagnóstico: qual banco está em uso e se todas as tabelas do módulo existem no schema
  router.get("/health", wrap(async (_req, res) => {
    const r = await one("SELECT now() AS ts, current_database() AS banco");
    const tabelas = await q(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = $1 AND table_type = 'BASE TABLE'",
      [ACERTAR_SCHEMA],
    );
    const existentes = new Set(tabelas.map((t) => String(t.table_name)));
    const esperadas = Object.keys(T);
    const faltando = esperadas.filter((t) => !existentes.has(t));
    const aplicadas = existentes.has("_migrations")
      ? new Set((await q(`SELECT name FROM ${ACERTAR_SCHEMA}._migrations`)).map((m) => String(m.name)))
      : new Set<string>();
    const pendentes = MIGRATIONS.map((m) => m.name).filter((n) => !aplicadas.has(n));
    res.json({
      ok: faltando.length === 0 && pendentes.length === 0,
      db: r.ts,
      banco: r.banco,
      host: acertarConnectionInfo()?.host ?? null,
      origem: acertarConnectionSource(),
      schema: ACERTAR_SCHEMA,
      tabelas: { esperadas: esperadas.length, faltando },
      migrations: { total: MIGRATIONS.length, pendentes },
    });
  }));

  // usuário da sessão no formato do Acertar (login = e-mail; perfil derivado do papel no sistema)
  router.get("/me", wrap(async (req, res) => {
    const user = authUserDe(req);
    res.json({
      user: {
        login: loginDe(user) ?? "",
        nome: String(user?.name || loginDe(user) || "Usuário"),
        perfil: perfilDe(user),
      },
    });
  }));

  router.use(auditoriasRoutes);
  router.use(avaliacoesRoutes);
  router.use(solicitacoesRoutes);
  router.use(evidenciasRoutes);
  router.use(autodiagnosticoRoutes);
  router.use(refRoutes);
  router.use(loteRoutes);
  router.use(anexosRoutes);
  router.use(documentosRoutes);
  router.use(controlesRoutes);
  router.use(exatidaoRoutes);

  router.use(apiNotFound);
  router.use(errorHandler);
  return router;
}
