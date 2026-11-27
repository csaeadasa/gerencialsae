// Acesso ao banco do módulo Acertar (Metodologia Acertar — auditoria e certificação do SNIS).
//
// As tabelas ficam num schema dedicado ("acertar"), isolado das tabelas do Gerencial SAE (schema public).
// Conexão: ACERTAR_DATABASE_URL (opcional) ou, na falta dela, o mesmo banco do sistema
// (DATABASE_URL / POSTGRES_URL). O pool é próprio do módulo porque fixa o fuso de Brasília na sessão.
import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient, type QueryResult } from "pg";

const SCHEMA_PADRAO = "acertar";

function resolverSchema(): string {
  const informado = (process.env.ACERTAR_DB_SCHEMA || SCHEMA_PADRAO).trim();
  if (/^[a-z_][a-z0-9_]*$/.test(informado)) return informado;
  console.error(`ACERTAR_DB_SCHEMA inválido ("${informado}"); usando "${SCHEMA_PADRAO}".`);
  return SCHEMA_PADRAO;
}

/** Schema das tabelas do Acertar (sempre validado: só letras minúsculas, dígitos e "_"). */
export const ACERTAR_SCHEMA = resolverSchema();

// Toda consulta usa nomes de tabela QUALIFICADOS pelo schema (T.auditoria → "acertar.auditoria").
// O pooler do Neon (PgBouncer em modo transação) não preserva `SET search_path` entre transações
// (cada consulta pode cair numa conexão de servidor diferente) e recusa search_path na inicialização.
const TABELAS = [
  "usuario", "agencia_reguladora", "municipio", "prestadora", "indicador", "processo", "auditoria",
  "avaliacao", "solicitacao_informacao", "evidencia_substantiva", "autodiagnostico", "anexo",
  "documento", "documento_origem", "planilha_aba", "planilha_bloco", "serie", "serie_valor",
  "controle_teste", "atributo_ct", "controle_classificacao", "teste_exatidao", "teste_substantivo",
] as const;

export type TabelaAcertar = (typeof TABELAS)[number];

export const T = Object.freeze(
  Object.fromEntries(TABELAS.map((t) => [t, `${ACERTAR_SCHEMA}.${t}`])),
) as Readonly<Record<TabelaAcertar, string>>;

// Banco "do sistema" usado quando ACERTAR_DATABASE_URL não está definida. O servidor principal registra
// aqui o banco ATIVO (Produção/Desenvolvimento, escolhido na tela de conexão Neon e gravado em
// .neon-db-config.json). Sem esse registro (scripts de linha de comando), aplica-se a mesma regra do
// servidor: .neon-db-config.json → DATABASE_URL_DEV/PROD (NEON_ACTIVE_ENV) → DATABASE_URL / POSTGRES_URL.
let bancoAtivoEmCache: string | null = null;
function bancoAtivoPadrao(): string {
  if (bancoAtivoEmCache !== null) return bancoAtivoEmCache;
  let ambiente: "dev" | "prod" = process.env.NEON_ACTIVE_ENV === "dev" ? "dev" : "prod";
  let devUrl = "";
  let prodUrl = "";
  try {
    const arquivo = path.join(process.cwd(), ".neon-db-config.json");
    if (fs.existsSync(arquivo)) {
      const cfg = JSON.parse(fs.readFileSync(arquivo, "utf8"));
      ambiente = cfg.activeEnv === "dev" ? "dev" : "prod";
      devUrl = typeof cfg.devUrl === "string" ? cfg.devUrl.trim() : "";
      prodUrl = typeof cfg.prodUrl === "string" ? cfg.prodUrl.trim() : "";
    }
  } catch {
    // arquivo ilegível: segue com as variáveis de ambiente, como o servidor
  }
  const padrao = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
  const escolhido = ambiente === "dev" ? devUrl || process.env.DATABASE_URL_DEV : prodUrl || process.env.DATABASE_URL_PROD;
  bancoAtivoEmCache = (escolhido || padrao).trim();
  return bancoAtivoEmCache;
}

let resolverBancoSistema: () => string = bancoAtivoPadrao;

/** Faz o Acertar seguir o banco ativo do Gerencial SAE (chamado pelo server.ts na subida). */
export function setAcertarConnectionResolver(resolver: () => string): void {
  resolverBancoSistema = resolver;
}

/** De onde vem a conexão do módulo: banco dedicado (ACERTAR_DATABASE_URL) ou o banco ativo do sistema. */
export function acertarConnectionSource(): "ACERTAR_DATABASE_URL" | "sistema" {
  return process.env.ACERTAR_DATABASE_URL ? "ACERTAR_DATABASE_URL" : "sistema";
}

function conexaoBruta(): string {
  return (process.env.ACERTAR_DATABASE_URL || resolverBancoSistema() || "").trim();
}

/** Host e nome do banco em uso (sem usuário/senha), para diagnóstico. */
export function acertarConnectionInfo(): { host: string; banco: string } | null {
  const bruta = conexaoBruta();
  if (!bruta) return null;
  try {
    const url = new URL(bruta);
    return { host: url.hostname, banco: url.pathname.replace(/^\//, "") || "(padrão)" };
  } catch {
    return { host: "(URL inválida)", banco: "" };
  }
}

/** String de conexão do módulo (mesmas regras de TLS do banco principal) ou null se não configurada. */
function connectionString(): string | null {
  const bruta = conexaoBruta();
  if (!bruta) return null;
  const url = new URL(bruta);
  url.searchParams.delete("channel_binding");
  const local = ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (!local && url.searchParams.get("sslmode") !== "disable") {
    url.searchParams.set("sslmode", "verify-full");
  }
  return url.toString();
}

export function acertarDbConfigured(): boolean {
  return Boolean(conexaoBruta());
}

let acertarPool: Pool | null = null;
/** Conexão com que o pool atual foi criado: se o banco ativo do sistema mudar, o pool é refeito. */
let acertarPoolConexao: string | null = null;

export function getAcertarPool(): Pool {
  const conexao = connectionString();
  if (acertarPool && conexao !== acertarPoolConexao) {
    // banco ativo trocado (ex.: Produção → Desenvolvimento): o pool antigo apontaria para o banco errado
    const antigo = acertarPool;
    acertarPool = null;
    antigo.end().catch(() => undefined);
  }
  if (!acertarPool) {
    if (!conexao) {
      throw new Error("Banco do Acertar não configurado: defina DATABASE_URL (ou ACERTAR_DATABASE_URL).");
    }
    acertarPoolConexao = conexao;
    const maxConfigurado = Number(process.env.ACERTAR_DB_POOL_MAX);
    acertarPool = new Pool({
      connectionString: conexao,
      max: Number.isInteger(maxConfigurado) && maxConfigurado > 0 ? maxConfigurado : process.env.VERCEL ? 1 : 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      // toda conexão nova: fuso de Brasília (horários exibidos e CURRENT_DATE). Diferente do search_path,
      // o TimeZone é reportado pelo servidor e o PgBouncer o reaplica a cada transação.
      // O pool aguarda este hook antes de entregar a conexão; se falhar, a conexão é descartada.
      onConnect: (client: PoolClient) => client.query(`SET TIME ZONE 'America/Sao_Paulo'`),
    } as ConstructorParameters<typeof Pool>[0]);
    // o Neon derruba conexões ociosas; sem este listener o processo cairia
    acertarPool.on("error", (e) => console.error("Acertar: conexão ociosa com o PostgreSQL falhou:", e.message));
  }
  return acertarPool;
}

/** Encerra o pool (usado pelos scripts de linha de comando). */
export async function closeAcertarPool(): Promise<void> {
  const p = acertarPool;
  acertarPool = null;
  acertarPoolConexao = null;
  if (p) await p.end();
}

/** Executor de consultas: o pool do módulo ou um cliente de transação. */
export interface Db {
  query(text: string, params?: any[]): Promise<QueryResult<any>>;
}

/** Fachada do pool (criado sob demanda) usada pelas rotas: `pool.query(...)`. */
export const pool: Db & { connect(): Promise<PoolClient> } = {
  query: (text: string, params?: any[]) => getAcertarPool().query(text, params),
  connect: () => getAcertarPool().connect(),
};

export async function q(text: string, params?: any[]): Promise<any[]> {
  const res = await pool.query(text, params);
  return res.rows;
}

export async function one(text: string, params?: any[]): Promise<any | null> {
  const rows = await q(text, params);
  return rows[0] ?? null;
}

/** Executa `fn(client)` numa transação (BEGIN/COMMIT, ROLLBACK em erro). */
export async function tx<R>(fn: (client: PoolClient) => Promise<R>): Promise<R> {
  const client = await pool.connect();
  let releaseErr: Error | undefined;
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (e) {
    try {
      await client.query("ROLLBACK");
    } catch (rbErr) {
      releaseErr = rbErr as Error; // conexão quebrada: descarta em vez de devolver ao pool
    }
    throw e;
  } finally {
    client.release(releaseErr);
  }
}
