// Importa as exportações CSV da plataforma Acertar original para uma auditoria já cadastrada.
//   npm run acertar:importar:auditoria -- <pasta com os CSVs> --simular   # só confere e mostra o resumo
//   npm run acertar:importar:auditoria -- <pasta com os CSVs>             # grava no banco
// Ex.: npm run acertar:importar:auditoria -- server/acertar/seed/data/auditoria-2020
import "dotenv/config";
import { resolve } from "node:path";
import { closeAcertarPool, getAcertarPool } from "../../server/acertar/db.js";
import { conferir, gravar, lerPasta } from "../../server/acertar/seed/importar-auditoria.js";

async function main() {
  const args = process.argv.slice(2);
  const simular = args.includes("--simular");
  const pasta = args.find((a) => !a.startsWith("--"));
  if (!pasta) throw new Error("Informe a pasta com os CSVs (ex.: server/acertar/seed/data/auditoria-2020)");

  const dados = lerPasta(resolve(pasta));
  console.log(`Auditoria: ${Object.values(dados.auditoria ?? {}).join(" / ")}`);
  console.table({
    indicadores: dados.indicadores.length,
    avaliacoes: dados.avaliacoes.length,
    solicitacoes: dados.solicitacoes.length,
    atributos: dados.atributos.length,
    controles: dados.controles.length,
  });
  const avisos = conferir(dados);
  console.log(
    avisos.length
      ? `⚠ Conferência com o Dash CT detalhado:\n  ${avisos.join("\n  ")}`
      : "✓ Totais e status batem com o Dash CT detalhado",
  );

  const c = await getAcertarPool().connect();
  try {
    await c.query("BEGIN");
    const resumo = await gravar(c, dados);
    await c.query(simular ? "ROLLBACK" : "COMMIT");
    console.log(simular ? "\n(simulação — nada foi gravado)" : "\n✅ Importação concluída:");
    console.table(resumo);
  } catch (e) {
    await c.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    c.release();
  }
}

main()
  .catch((e) => {
    console.error("✗ Importação falhou:", e.message);
    process.exitCode = 1;
  })
  .finally(() => closeAcertarPool());
