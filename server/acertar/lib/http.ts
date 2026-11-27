// Utilitários HTTP do módulo Acertar: erro padronizado, wrapper async e tradução de erros
// (pg, multer, body-parser). As respostas de erro têm o formato { error, ...extras }.
import type { NextFunction, Request, RequestHandler, Response } from "express";

export class HttpError extends Error {
  status: number;
  extra?: Record<string, unknown>;

  constructor(status: number, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const badRequest = (msg: string) => new HttpError(400, msg);
export const notFound = (msg = "Registro não encontrado") => new HttpError(404, msg);
export const conflict = (msg: string) => new HttpError(409, msg);

/** Encaminha erros de handlers async ao errorHandler (Express 4 não faz isso sozinho). */
export const wrap =
  (fn: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler =>
  (req, res, next) => {
    Promise.resolve()
      .then(() => fn(req, res, next))
      .catch(next);
  };

// ---------- Postgres ----------
const UNIQUE_MSG: Record<string, string> = {
  usuario_login_key: "Já existe um usuário com este login",
  agencia_reguladora_sigla_uf_key: "Já existe uma agência com esta sigla nesta UF",
  municipio_nome_uf_key: "Já existe um município com este nome nesta UF",
  prestadora_sigla_key: "Já existe uma prestadora com esta sigla",
  indicador_sigla_key: "Já existe um indicador com esta sigla",
  processo_nome_key: "Já existe um processo com este nome",
  auditoria_agencia_id_municipio_id_prestadora_id_ano_key:
    "Já existe auditoria para esta agência/município/prestadora neste ano",
  avaliacao_auditoria_id_indicador_id_key: "Já existe uma avaliação para este indicador nesta auditoria",
  solicitacao_informacao_ct_ordem_key: "Já existe uma solicitação com este CT e esta ordem nesta auditoria",
  atributo_ct_auditoria_id_ct_numero_key: "Já existe este atributo para o CT nesta auditoria",
  evidencia_substantiva_auditoria_id_ts_key: "Já existe uma evidência com este TS nesta auditoria",
  autodiagnostico_auditoria_id_processo_id_key: "Já existe autodiagnóstico para este processo nesta auditoria",
};

// nome amigável (plural) das tabelas que referenciam outras
const TABELA_PLURAL: Record<string, string> = {
  auditoria: "auditorias",
  avaliacao: "avaliações",
  solicitacao_informacao: "solicitações",
  evidencia_substantiva: "evidências",
  autodiagnostico: "autodiagnósticos",
  anexo: "anexos",
};

// registro referenciado que não existe (FK em INSERT/UPDATE)
const NAO_ENCONTRADO: Record<string, string> = {
  auditoria: "Auditoria não encontrada",
  indicador: "Indicador não encontrado",
  processo: "Processo não encontrado",
  prestadora: "Prestadora não encontrada",
  municipio: "Município não encontrado",
  agencia_reguladora: "Agência não encontrada",
  usuario: "Usuário não encontrado",
};

const CHECK_MSG: Record<string, string> = {
  auditoria_status_check: "Status da auditoria inválido",
  solicitacao_informacao_status_check: "Status inválido",
  evidencia_substantiva_status_check: "Status inválido",
  anexo_entidade_tipo_check: "Tipo de anexo inválido",
  usuario_perfil_check: "Perfil de usuário inválido",
};

export function fromPgError(e: any): HttpError | null {
  const detail: string = e.detail ?? "";
  switch (e.code) {
    case "23505":
      return conflict(UNIQUE_MSG[e.constraint] ?? "Já existe um registro com estes dados");
    case "23503": {
      const usado = /referenced from table "([^"]+)"/.exec(detail);
      if (usado) return conflict(`Registro em uso por ${TABELA_PLURAL[usado[1]] ?? "outros registros"}`);
      const falta = /is not present in table "([^"]+)"/.exec(detail);
      // auditoria_id sempre vem da URL → 404; demais referências vêm do corpo → 400
      if (falta?.[1] === "auditoria") return notFound(NAO_ENCONTRADO.auditoria);
      return badRequest((falta && NAO_ENCONTRADO[falta[1]]) || "Registro relacionado não encontrado");
    }
    case "23502":
      return badRequest(`Campo obrigatório não informado${e.column ? ` (${e.column})` : ""}`);
    case "23514":
      return badRequest(CHECK_MSG[e.constraint] ?? "Valor não permitido para um dos campos");
    case "22P02":
      return badRequest("Valor em formato inválido");
    case "22003":
      return badRequest("Número fora do intervalo permitido");
    case "22007":
    case "22008":
      return badRequest("Data inválida");
    case "22001":
      return badRequest("Texto excede o tamanho permitido");
    case "22021":
      return badRequest("Texto contém caracteres inválidos");
    case "40001":
    case "40P01":
      return conflict("Conflito com outra operação simultânea — tente novamente");
    default:
      return null;
  }
}

// ---------- multer ----------
const MULTER_MSG: Record<string, [number, string]> = {
  LIMIT_FILE_SIZE: [413, "Arquivo excede o limite de 4 MB"],
  LIMIT_FILE_COUNT: [400, "Máximo de 20 arquivos por envio"],
  LIMIT_UNEXPECTED_FILE: [400, 'Envie até 20 arquivos no campo "arquivos"'],
};

function fromMulterError(e: any): HttpError {
  const [status, msg] = MULTER_MSG[e.code] ?? [400, "Envio de arquivos inválido"];
  return new HttpError(status, msg);
}

// ---------- middlewares finais ----------
export function apiNotFound(_req: Request, res: Response) {
  res.status(404).json({ error: "Rota não encontrada" });
}

// Express identifica o handler de erro pela aridade (4 parâmetros)
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(err);
  let http: HttpError | null = null;
  if (err instanceof HttpError) http = err;
  else if (err?.type === "entity.parse.failed") http = badRequest("JSON inválido no corpo da requisição");
  else if (err?.type === "entity.too.large") http = new HttpError(413, "Requisição muito grande");
  else if (err?.name === "MulterError") http = fromMulterError(err);
  else if (typeof err?.code === "string" && typeof err?.severity === "string") http = fromPgError(err);
  else if (err?.expose && err.status >= 400 && err.status < 500) http = new HttpError(err.status, "Requisição inválida");

  if (!http) {
    console.error(`Acertar: ${req.method} ${req.originalUrl}:`, err);
    return res.status(500).json({ error: "Erro interno do servidor. Tente novamente." });
  }
  res.status(http.status).json({ error: http.message, ...(http.extra ?? {}) });
}
