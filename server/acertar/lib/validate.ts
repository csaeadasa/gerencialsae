// Validação e conversão de campos. Os parsers lançam FieldError (mensagem amigável, cita o campo)
// e devolvem null para valor vazio — quem chama decide se vazio é permitido.
import type { Request } from "express";
import { badRequest } from "./http.js";

export class FieldError extends Error {}

export const STATUS_ENTREGA = ["Dados entregues", "Pendente", "Não entregue", "Não se aplica"];
export const STATUS_AUDITORIA = ["Em execução", "Concluída", "Cancelada"];
export const STATUS_ATRIBUTO = ["Atendido", "Parcialmente Atendido", "Não Atendido", "Não se aplica"];
const INT_MAX = 2147483647;

/** Sem acentos, minúsculo, espaços colapsados — para comparar nomes. */
export function normalize(s: unknown): string {
  return String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** Código comparável (sigla/CT/TS/UF): mesma normalização dos parsers (espaços colapsados, maiúsculo). */
export const codigo = (s: unknown): string => String(s ?? "").trim().replace(/\s+/g, " ").toUpperCase();

export const isPlainObject = (v: unknown): v is Record<string, any> =>
  v !== null && typeof v === "object" && !Array.isArray(v);

const vazio = (v: unknown) => v === null || v === undefined || (typeof v === "string" && v.trim() === "");

// ---------- parsers ----------

export function text(
  v: any,
  label: string,
  { max = 20000, upper = false, oneLine = false }: { max?: number; upper?: boolean; oneLine?: boolean } = {},
): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "boolean") v = String(v);
  if (typeof v !== "string") throw new FieldError(`Campo "${label}" deve ser um texto`);
  let s = v.replace(/\u0000/g, "").trim();
  if (oneLine) s = s.replace(/\s+/g, " ");
  if (s === "") return null;
  if (upper) s = s.toUpperCase();
  if (s.length > max) throw new FieldError(`Campo "${label}" excede ${max} caracteres`);
  return s;
}

/** Número a partir de number ou string ("83", "83,5", "83.5", "1.234,5", "83%"). NaN se inválido. */
function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : NaN;
  if (typeof v !== "string") return NaN;
  let s = v.trim().replace(/[\s%]/g, "");
  if (s === "") return null;
  if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(",", ".");
  return /^[-+]?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export function num(
  v: unknown,
  label: string,
  { min = -Infinity, max = Infinity, int = false }: { min?: number; max?: number; int?: boolean } = {},
): number | null {
  if (vazio(v)) return null;
  // toNumber devolve null para texto sem dígitos (ex.: "%"); nas comparações abaixo null vale 0, como no JS original
  const n = toNumber(v) as number;
  if (Number.isNaN(n) || (int && !Number.isInteger(n)) || n < min || n > max) {
    const tipo = int ? "um número inteiro" : "um número";
    const faixa = max >= INT_MAX ? `maior ou igual a ${min}` : `entre ${min} e ${max}`;
    throw new FieldError(`Campo "${label}" deve ser ${tipo} ${faixa}`);
  }
  return n;
}

export const int = (v: unknown, label: string, min?: number, max: number = INT_MAX) =>
  num(v, label, { min, max, int: true });

/** Vazio → false (planilhas costumam deixar em branco o que é "não"). */
export function bool(v: unknown, label: string): boolean {
  if (typeof v === "boolean") return v;
  if (vazio(v)) return false;
  if (v === 1 || v === 0) return v === 1;
  if (typeof v === "string") {
    const n = normalize(v);
    if (["true", "sim", "s", "x", "1", "yes", "y", "verdadeiro"].includes(n)) return true;
    if (["false", "nao", "n", "0", "no", "falso"].includes(n)) return false;
  }
  throw new FieldError(`Campo "${label}" deve ser Sim ou Não`);
}

/** Identificador opcional (inteiro positivo). */
export function optId(v: unknown, label: string): number | null {
  if (vazio(v)) return null;
  const n = toNumber(v);
  if (n === null || !Number.isInteger(n) || n < 1 || n > INT_MAX) {
    throw new FieldError(`Campo "${label}" deve ser um identificador válido (inteiro positivo)`);
  }
  return n;
}

export function uf(v: unknown, label = "UF"): string | null {
  const s = text(v, label, { upper: true });
  if (s === null) return null;
  if (!/^[A-Z]{2}$/.test(s)) throw new FieldError(`Campo "${label}" deve ter 2 letras (ex.: DF)`);
  return s;
}

/** Data em YYYY-MM-DD (aceita também DD/MM/YYYY e ISO com hora). */
export function date(v: unknown, label: string): string | null {
  if (vazio(v)) return null;
  if (typeof v !== "string") throw new FieldError(`Campo "${label}" deve ser uma data (AAAA-MM-DD)`);
  const s = v.trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(s);
  let y: string, mo: string, d: string;
  if (m) [, y, mo, d] = m;
  else if ((m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s))) [, d, mo, y] = m;
  else throw new FieldError(`Campo "${label}" deve ser uma data (AAAA-MM-DD)`);
  const dt = new Date(Date.UTC(+y, +mo - 1, +d));
  if (dt.getUTCFullYear() !== +y || dt.getUTCMonth() !== +mo - 1 || dt.getUTCDate() !== +d) {
    throw new FieldError(`Campo "${label}" contém uma data inexistente`);
  }
  return `${y}-${mo}-${d}`;
}

const SINONIMOS_ENTREGA: Record<string, string> = {
  "dados entregues": "Dados entregues",
  "dado entregue": "Dados entregues",
  entregue: "Dados entregues",
  entregues: "Dados entregues",
  ok: "Dados entregues",
  pendente: "Pendente",
  pendentes: "Pendente",
  "nao entregue": "Não entregue",
  "nao entregues": "Não entregue",
  "nao se aplica": "Não se aplica",
  "n/a": "Não se aplica",
};

export function statusEntrega(v: unknown, label = "Status"): string | null {
  if (vazio(v)) return null;
  const r = typeof v === "string" ? SINONIMOS_ENTREGA[normalize(v)] : undefined;
  if (!r) throw new FieldError(`Campo "${label}" inválido: use ${STATUS_ENTREGA.join(", ")}`);
  return r;
}

/** Status de atributo; aceita o formato da exportação original ("(a) - Parcialmente Atendido", "N/A"). */
export function statusAtributo(v: unknown, label = "Status"): string | null {
  if (vazio(v)) return null;
  const n = typeof v === "string" ? normalize(v.replace(/^\s*\([a-z]\)\s*-\s*/i, "")) : "";
  const r = /^nao se aplica|^n\/a$|^na$/.test(n)
    ? "Não se aplica"
    : STATUS_ATRIBUTO.find((s) => normalize(s) === n);
  if (!r) throw new FieldError(`Campo "${label}" inválido: use ${STATUS_ATRIBUTO.join(", ")}`);
  return r;
}

export function statusAuditoria(v: unknown, label = "Status"): string | null {
  if (vazio(v)) return null;
  const r = typeof v === "string" ? STATUS_AUDITORIA.find((s) => normalize(s) === normalize(v)) : undefined;
  if (!r) throw new FieldError(`Campo "${label}" inválido: use ${STATUS_AUDITORIA.join(", ")}`);
  return r;
}

// ---------- rota / corpo ----------

/** Id de rota (inteiro positivo) ou 400. */
export function parseId(v: unknown, label = "id"): number {
  const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.trim() : "";
  const n = /^\d{1,10}$/.test(s) ? Number(s) : NaN;
  if (!(n >= 1 && n <= INT_MAX)) throw badRequest(`Parâmetro "${label}" inválido: informe um inteiro positivo`);
  return n;
}

export const idParam = (req: Request, name = "id"): number => parseId(req.params[name], name);

/** Lista de ids para operações em lote (1..1000, inteiros positivos, sem repetição). */
export function parseIds(v: unknown): number[] {
  const msg = 'Campo "ids" deve ser uma lista de 1 a 1000 identificadores (inteiros positivos)';
  if (!Array.isArray(v) || v.length < 1 || v.length > 1000) throw badRequest(msg);
  const ids = v.map((x) => (Number.isInteger(x) ? x : typeof x === "string" && /^\d+$/.test(x.trim()) ? Number(x) : NaN));
  if (ids.some((n) => !(n >= 1 && n <= INT_MAX))) throw badRequest(msg);
  return [...new Set(ids)];
}

/** Especificação de um campo do corpo (ver `lerCorpo`). */
export interface CampoSpec {
  label: string;
  parse: (v: any) => any;
  /** Obrigatório (não nulo) na criação. */
  required?: boolean;
  /** Nunca pode ficar nulo. */
  notNull?: boolean;
  default?: any;
  /** Nome da coluna, quando difere do nome do campo. */
  col?: string;
}

export type Campos = Record<string, CampoSpec>;

/**
 * Lê o corpo conforme a especificação dos campos.
 * campos: { nome: { label, parse(v) → valor|null, required?, notNull?, default?, col? } }
 *  - required: obrigatório (não nulo) na criação; notNull: nunca pode ficar nulo.
 *  - parcial (PUT): só os campos presentes (!== undefined).
 * Retorna { [col ?? nome]: valor }.
 */
export function lerCorpo(body: unknown, campos: Campos, { parcial = false }: { parcial?: boolean } = {}): Record<string, any> {
  if (!isPlainObject(body)) throw badRequest("Corpo da requisição inválido (esperado um objeto JSON)");
  const out: Record<string, any> = {};
  for (const [nome, c] of Object.entries(campos)) {
    const coluna = c.col ?? nome;
    let v = body[nome];
    if (v === undefined) {
      if (parcial) continue;
      if (c.required) throw badRequest(`Campo "${c.label}" é obrigatório`);
      out[coluna] = c.default ?? null;
      continue;
    }
    try {
      v = c.parse(v);
    } catch (e) {
      if (e instanceof FieldError) throw badRequest(e.message);
      throw e;
    }
    if (v === null) {
      if (!parcial && c.default !== undefined) v = c.default;
      else if (c.required || c.notNull) throw badRequest(`Campo "${c.label}" é obrigatório`);
    }
    out[coluna] = v;
  }
  return out;
}
