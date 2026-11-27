// Migrations do módulo Acertar pela linha de comando.
//   npm run acertar:migrate                      -> cria o schema e as tabelas pendentes (idempotente)
//   npm run acertar:migrate:down -- --confirmar  -> APAGA o schema do Acertar com todos os dados
// (O servidor também aplica as pendentes sozinho ao subir.)
import "dotenv/config";
import { ACERTAR_SCHEMA, closeAcertarPool, getAcertarPool } from "../../server/acertar/db.js";
import { applyAcertarMigrations } from "../../server/acertar/migrations.js";

async function up() {
  const r = await applyAcertarMigrations();
  for (const nome of r.jaAplicadas) console.log(`· ${nome} (já aplicada)`);
  for (const nome of r.aplicadas) console.log(`✓ ${nome} aplicada`);
  console.log(r.aplicadas.length ? `\n✅ ${r.aplicadas.length} migration(s) aplicada(s) no schema "${ACERTAR_SCHEMA}".` : "\n✅ Nada pendente.");
}

async function down() {
  if (!process.argv.includes("--confirmar")) {
    console.error(
      `⛔ Isto apaga o schema "${ACERTAR_SCHEMA}" e TODOS os dados do Acertar (auditorias, anexos, acervo…).\n` +
        "   Para prosseguir: npm run acertar:migrate:down -- --confirmar",
    );
    process.exitCode = 1;
    return;
  }
  await getAcertarPool().query(`DROP SCHEMA IF EXISTS ${ACERTAR_SCHEMA} CASCADE`);
  console.log(`✅ Schema "${ACERTAR_SCHEMA}" removido.`);
}

const cmd = process.argv[2] || "up";
(cmd === "down" ? down() : up())
  .catch((err) => {
    console.error("\n✗", err.message);
    process.exitCode = 1;
  })
  .finally(() => closeAcertarPool());
