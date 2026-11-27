// Verifica a conexão com o banco do módulo Acertar e mostra o que existe nele.
// NÃO cria nem altera nada — apenas inspeciona. Rodar: npm run acertar:check-db
import "dotenv/config";
import {
  ACERTAR_SCHEMA, T, acertarConnectionInfo, acertarConnectionSource, acertarDbConfigured, closeAcertarPool, getAcertarPool,
} from "../../server/acertar/db.js";
import { MIGRATIONS } from "../../server/acertar/migrations.js";

async function main() {
  if (!acertarDbConfigured()) {
    console.error("✗ Banco não configurado: defina DATABASE_URL (ou ACERTAR_DATABASE_URL) no .env.");
    process.exitCode = 1;
    return;
  }
  const pool = getAcertarPool();
  const origem = acertarConnectionSource() === "ACERTAR_DATABASE_URL"
    ? "ACERTAR_DATABASE_URL (banco dedicado)"
    : "banco ativo do sistema (.neon-db-config.json / DATABASE_URL)";
  const info = acertarConnectionInfo();
  const version = await pool.query("select version(), current_database() as banco");
  console.log(`✓ Conectado via ${origem}`);
  console.log(`   host "${info?.host}" — banco "${version.rows[0].banco}"`);
  console.log("  ", version.rows[0].version.split(",")[0]);

  const tables = await pool.query(`
    select table_schema, table_name
      from information_schema.tables
     where table_schema not in ('pg_catalog','information_schema') and table_type = 'BASE TABLE'
     order by table_schema, table_name`);
  const nossas = tables.rows.filter((r) => r.table_schema === ACERTAR_SCHEMA);
  const outras = tables.rows.length - nossas.length;

  console.log(`\nSchema "${ACERTAR_SCHEMA}": ${nossas.length} tabela(s) · outros schemas: ${outras} tabela(s)`);
  for (const r of nossas) {
    const n = await pool.query(`select count(*)::int as n from ${ACERTAR_SCHEMA}."${r.table_name}"`);
    console.log(`  - ${String(r.table_name).padEnd(26)} ${n.rows[0].n} linha(s)`);
  }

  if (!nossas.length) {
    console.log('\nAs tabelas ainda não existem: rode "npm run acertar:migrate" (ou suba o servidor).');
    return;
  }
  const aplicadas = new Set(
    (await pool.query(`select name from ${ACERTAR_SCHEMA}._migrations`).catch(() => ({ rows: [] as any[] }))).rows.map((r) => r.name),
  );
  const pendentes = MIGRATIONS.filter((m) => !aplicadas.has(m.name)).map((m) => m.name);
  console.log(pendentes.length ? `\n⚠ Migrations pendentes: ${pendentes.join(", ")}` : "\n✅ Todas as migrations aplicadas.");

  // confere se TODAS as tabelas usadas pelas rotas (db.ts → T) existem no schema
  const existentes = new Set(nossas.map((r) => String(r.table_name)));
  const faltando = Object.keys(T).filter((t) => !existentes.has(t));
  console.log(
    faltando.length
      ? `⚠ Tabelas usadas pelo módulo e ausentes no schema "${ACERTAR_SCHEMA}": ${faltando.join(", ")}`
      : `✅ As ${Object.keys(T).length} tabelas usadas pelo módulo existem no schema "${ACERTAR_SCHEMA}".`,
  );
  if (faltando.length) process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error("\n✗ Erro:", err.message);
    process.exitCode = 1;
  })
  .finally(() => closeAcertarPool());
