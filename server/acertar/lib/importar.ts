// Motor de importação em lote (tudo-ou-nada).
// Fluxo de cada rota: lerImportacao → (transação) carregar existentes → planejar (valida TODAS as
// linhas; 422 se houver erro) → auto-criações → inserirEmLote / atualizarEmLote.
import { T, type Db } from "../db.js";
import { HttpError, badRequest } from "./http.js";
import { FieldError, isPlainObject, normalize, codigo, type Campos } from "./validate.js";

export const MAX_LINHAS = 5000;

/** Valida { rows, modo } do corpo. */
export function lerImportacao(body: unknown): { rows: any[]; modo: "upsert" | "inserir" } {
  if (!isPlainObject(body)) throw badRequest("Corpo da requisição inválido (esperado { rows, modo })");
  const { rows, modo } = body;
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > MAX_LINHAS) {
    throw badRequest(`Campo "rows" deve ser uma lista com 1 a ${MAX_LINHAS} linhas`);
  }
  if (modo !== "upsert" && modo !== "inserir") throw badRequest('Campo "modo" deve ser "upsert" ou "inserir"');
  return { rows, modo };
}

/** Nº da linha para mensagens: `_linha` enviado pelo cliente ou posição + 1. */
export const linhaDe = (row: any, i: number): number =>
  Number.isInteger(row?._linha) && row._linha > 0 ? row._linha : i + 1;

export class ErrosImportacao {
  lista: { linha: number; mensagem: string }[] = [];

  add(linha: number, mensagem: string) {
    this.lista.push({ linha, mensagem });
  }

  lancarSeHouver() {
    if (!this.lista.length) return;
    const linhas = new Set(this.lista.map((e) => e.linha)).size;
    const erros = this.lista.sort((a, b) => a.linha - b.linha);
    throw new HttpError(422, `${linhas} linha(s) com erro — nada foi importado`, { erros });
  }
}

/** Aplica um parser; em FieldError registra o erro e devolve `undefined`. */
export function tentar(parse: (v: any) => any, v: any, erros: ErrosImportacao, linha: number): any {
  try {
    return parse(v);
  } catch (e) {
    if (e instanceof FieldError) {
      erros.add(linha, e.message);
      return undefined;
    }
    throw e;
  }
}

/** Valor obrigatório da chave: registra erro se inválido ou vazio. Retorna null nesses casos. */
export function lerChave(
  row: any,
  nome: string,
  parse: (v: any) => any,
  label: string,
  erros: ErrosImportacao,
  linha: number,
): any {
  const v = tentar(parse, row[nome], erros, linha);
  if (v === undefined) return null;
  if (v === null) {
    erros.add(linha, `Campo "${label}" é obrigatório`);
    return null;
  }
  return v;
}

/**
 * Lê os campos (não-chave) PRESENTES na linha. Vazio em campo obrigatório/não-nulo é ignorado
 * (não apaga o valor existente). Retorna { campos: {coluna: valor}, invalidos: Set<nome> }.
 */
function lerCampos(row: any, specs: Campos, erros: ErrosImportacao, linha: number) {
  const campos: Record<string, any> = {};
  const invalidos = new Set<string>();
  for (const [nome, c] of Object.entries(specs)) {
    if (!(nome in row) || row[nome] === undefined) continue;
    const v = tentar(c.parse, row[nome], erros, linha);
    if (v === undefined) {
      invalidos.add(nome);
      continue;
    }
    if (v === null && (c.required || c.notNull)) continue;
    campos[c.col ?? nome] = v;
  }
  return { campos, invalidos };
}

/** Completa um registro novo com defaults; erro se faltar campo obrigatório. */
function completarNovo(
  campos: Record<string, any>,
  invalidos: Set<string>,
  specs: Campos,
  erros: ErrosImportacao,
  linha: number,
  rotulo: string,
): Record<string, any> | null {
  const out = { ...campos };
  let ok = true;
  for (const [nome, c] of Object.entries(specs)) {
    const col = c.col ?? nome;
    if (col in out) continue;
    if (invalidos.has(nome)) {
      ok = false;
    } else if (c.required) {
      erros.add(linha, `Campo "${c.label}" é obrigatório para incluir ${rotulo} (ainda não cadastrado)`);
      ok = false;
    } else {
      out[col] = c.default ?? null;
    }
  }
  return ok ? out : null;
}

/** Chave de uma linha: `chave` identifica o registro; `rotulo` aparece nas mensagens; o resto é livre. */
export interface ChaveLinha {
  chave: string;
  rotulo: string;
  [extra: string]: any;
}

export interface PlanoConfig {
  chave: (row: any, erros: ErrosImportacao, linha: number) => ChaveLinha | null | undefined | false | "";
  campos: Campos;
  existente: (k: any) => number | undefined;
  validarNovo?: (k: any, erros: ErrosImportacao, linha: number) => boolean | void;
}

export interface Plano {
  novos: { linha: number; k: any; campos: Record<string, any> }[];
  atualizar: { linha: number; id: number; k: any; campos: Record<string, any> }[];
  ignorados: number;
}

/**
 * Valida todas as linhas e separa o que será inserido/atualizado/ignorado.
 * cfg.chave(row, erros, linha) → { chave, rotulo, ...extras } | null (erro já registrado)
 * cfg.campos: specs dos campos não-chave ({ label, parse, required?, notNull?, default?, col? })
 * cfg.existente(k) → id do registro existente | undefined
 * cfg.validarNovo?(k, erros, linha) → false se o registro novo for inválido
 * Lança 422 se houver qualquer erro.
 */
export function planejar(rows: any[], modo: "upsert" | "inserir", cfg: PlanoConfig): Plano {
  const erros = new ErrosImportacao();
  const vistos = new Map<string, number>();
  const novos: Plano["novos"] = [];
  const atualizar: Plano["atualizar"] = [];
  let ignorados = 0;

  rows.forEach((row, i) => {
    const linha = linhaDe(row, i);
    if (!isPlainObject(row)) {
      erros.add(linha, "Linha inválida (esperado um objeto com os campos)");
      return;
    }
    const k = cfg.chave(row, erros, linha);
    const { campos, invalidos } = lerCampos(row, cfg.campos, erros, linha);
    if (!k) return;
    const anterior = vistos.get(k.chave);
    if (anterior !== undefined) {
      erros.add(linha, `${k.rotulo} aparece mais de uma vez no arquivo (linhas ${anterior} e ${linha})`);
      return;
    }
    vistos.set(k.chave, linha);

    const id = cfg.existente(k);
    if (id !== undefined) {
      if (modo === "inserir" || !Object.keys(campos).length) ignorados++;
      else atualizar.push({ linha, id, k, campos });
      return;
    }
    const okNovo = cfg.validarNovo ? cfg.validarNovo(k, erros, linha) !== false : true;
    const completo = completarNovo(campos, invalidos, cfg.campos, erros, linha, k.rotulo);
    if (okNovo && completo) novos.push({ linha, k, campos: completo });
  });

  erros.lancarSeHouver();
  return { novos, atualizar, ignorados };
}

export const resultado = (inseridos: number, atualizados: number, ignorados: number) => ({
  inseridos,
  atualizados,
  ignorados,
  erros: [] as { linha: number; mensagem: string }[],
});

// ---------- processos (busca sem acento/caixa e auto-criação) ----------

/** Map normalize(nome) → id de todos os processos. */
export async function carregarProcessos(db: Db): Promise<Map<string, number>> {
  const { rows } = await db.query(`SELECT id, nome FROM ${T.processo} ORDER BY id`);
  const mapa = new Map<string, number>();
  for (const r of rows) {
    const k = normalize(r.nome);
    if (!mapa.has(k)) mapa.set(k, r.id);
  }
  return mapa;
}

/** Cria (uma vez cada) os processos cujos nomes não existem no mapa; atualiza o mapa. */
export async function criarProcessosFaltantes(
  db: Db,
  mapa: Map<string, number>,
  nomes: (string | null | undefined)[],
): Promise<void> {
  const faltantes = new Map<string, string>();
  for (const nome of nomes) {
    if (!nome) continue;
    const k = normalize(nome);
    if (!mapa.has(k) && !faltantes.has(k)) faltantes.set(k, nome);
  }
  if (!faltantes.size) return;
  const { rows } = await db.query(
    `INSERT INTO ${T.processo} (nome) SELECT unnest($1::text[])
     ON CONFLICT (nome) DO UPDATE SET nome = EXCLUDED.nome
     RETURNING id, nome`,
    [[...faltantes.values()]],
  );
  for (const r of rows) mapa.set(normalize(r.nome), r.id);
}

/** Map upper(sigla) → id de todos os indicadores. */
export async function carregarIndicadores(db: Db): Promise<Map<string, number>> {
  const { rows } = await db.query(`SELECT id, sigla FROM ${T.indicador} ORDER BY id`);
  const mapa = new Map<string, number>();
  for (const r of rows) {
    const k = codigo(r.sigla);
    if (!mapa.has(k)) mapa.set(k, r.id);
  }
  return mapa;
}
