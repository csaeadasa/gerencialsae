// Popula o módulo Acertar com os dados de referência e a auditoria 2020 (idempotente).
//   npm run acertar:seed     (ou: npm run acertar:setup = migrations + seed)
import "dotenv/config";
import { fileURLToPath } from "node:url";
import { closeAcertarPool, getAcertarPool } from "../../server/acertar/db.js";
import { applyAcertarMigrations } from "../../server/acertar/migrations.js";
import { seedAcertar } from "../../server/acertar/seed/seed.js";

async function main() {
  await applyAcertarMigrations();
  const pasta = fileURLToPath(new URL("../../server/acertar/seed/data/auditoria-2020", import.meta.url));
  const c = await getAcertarPool().connect();
  try {
    const counts = await seedAcertar(c, pasta);
    console.log("✅ Seed do Acertar concluído:");
    console.table(counts);
  } finally {
    c.release();
  }
}

main()
  .catch((e) => {
    console.error("✗ Seed falhou:", e.message);
    process.exitCode = 1;
  })
  .finally(() => closeAcertarPool());
