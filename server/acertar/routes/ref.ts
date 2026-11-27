// Cadastros de referência: indicadores, processos, prestadoras, municípios e agências.
import { Router, type Request } from "express";
import { pool, tx, T, type Db } from "../db.js";
import { wrap, notFound, conflict } from "../lib/http.js";
import { inserir, atualizar, inserirEmLote, atualizarEmLote } from "../lib/sql.js";
import { lerImportacao, planejar, lerChave, resultado } from "../lib/importar.js";
import { idParam, lerCorpo, text, uf, normalize, codigo, type CampoSpec, type Campos } from "../lib/validate.js";
import { recalcularPorIndicador } from "../lib/recalculo.js";

const router = Router();

const SIGLA = { max: 50, upper: true, oneLine: true };
const NOME = { max: 255, oneLine: true };
const sigla: CampoSpec = { label: "Sigla", parse: (v) => text(v, "Sigla", SIGLA), required: true };
const nome: CampoSpec = { label: "Nome", parse: (v) => text(v, "Nome", NOME), required: true };
const ufCampo: CampoSpec = { label: "UF", parse: (v) => uf(v, "UF"), required: true };
const up = codigo;

interface RefSpec {
  tabela: string;
  /** Formato do contrato (com em_uso; alias x). */
  select: string;
  ordem: string;
  campos: Campos;
  /** Campos que identificam o registro. */
  chave: string[];
  /** Chave comparável (caixa/acentos ignorados). */
  chaveDe: (r: any) => string;
  /** Para mensagens de importação. */
  rotulo: (r: any) => string;
  duplicado: string;
  naoEncontrado: string;
}

const REF: Record<string, RefSpec> = {
  indicadores: {
    tabela: T.indicador,
    select: `SELECT x.id, x.sigla, x.descricao, x.grupo,
                    ((SELECT count(*) FROM ${T.avaliacao} WHERE indicador_id = x.id)
                   + (SELECT count(*) FROM ${T.evidencia_substantiva} WHERE indicador_id = x.id))::int AS em_uso
               FROM ${T.indicador} x`,
    ordem: "x.sigla, x.id",
    campos: {
      sigla,
      descricao: { label: "Descrição", parse: (v) => text(v, "Descrição", { max: 2000 }), required: true },
      grupo: { label: "Grupo", parse: (v) => text(v, "Grupo", NOME) },
    },
    chave: ["sigla"],
    chaveDe: (r) => up(r.sigla),
    rotulo: (r) => `Indicador "${r.sigla}"`,
    duplicado: "Já existe um indicador com esta sigla",
    naoEncontrado: "Indicador não encontrado",
  },
  processos: {
    tabela: T.processo,
    select: `SELECT x.id, x.nome,
                    ((SELECT count(*) FROM ${T.solicitacao_informacao} WHERE processo_id = x.id)
                   + (SELECT count(*) FROM ${T.autodiagnostico} WHERE processo_id = x.id))::int AS em_uso
               FROM ${T.processo} x`,
    ordem: "x.nome, x.id",
    campos: { nome },
    chave: ["nome"],
    chaveDe: (r) => normalize(r.nome),
    rotulo: (r) => `Processo "${r.nome}"`,
    duplicado: "Já existe um processo com este nome",
    naoEncontrado: "Processo não encontrado",
  },
  prestadoras: {
    tabela: T.prestadora,
    select: `SELECT x.id, x.sigla, x.nome,
                    (SELECT count(*) FROM ${T.auditoria} WHERE prestadora_id = x.id)::int AS em_uso
               FROM ${T.prestadora} x`,
    ordem: "x.sigla, x.id",
    campos: { sigla, nome },
    chave: ["sigla"],
    chaveDe: (r) => up(r.sigla),
    rotulo: (r) => `Prestadora "${r.sigla}"`,
    duplicado: "Já existe uma prestadora com esta sigla",
    naoEncontrado: "Prestadora não encontrada",
  },
  municipios: {
    tabela: T.municipio,
    select: `SELECT x.id, x.nome, trim(x.uf) AS uf,
                    (SELECT count(*) FROM ${T.auditoria} WHERE municipio_id = x.id)::int AS em_uso
               FROM ${T.municipio} x`,
    ordem: "x.nome, x.uf, x.id",
    campos: { nome, uf: ufCampo },
    chave: ["nome", "uf"],
    chaveDe: (r) => `${normalize(r.nome)}|${up(r.uf)}`,
    rotulo: (r) => `Município "${r.nome}/${r.uf}"`,
    duplicado: "Já existe um município com este nome nesta UF",
    naoEncontrado: "Município não encontrado",
  },
  agencias: {
    tabela: T.agencia_reguladora,
    select: `SELECT x.id, x.sigla, x.nome, trim(x.uf) AS uf,
                    (SELECT count(*) FROM ${T.auditoria} WHERE agencia_id = x.id)::int AS em_uso
               FROM ${T.agencia_reguladora} x`,
    ordem: "x.sigla, x.uf, x.id",
    campos: { sigla, nome, uf: ufCampo },
    chave: ["sigla", "uf"],
    chaveDe: (r) => `${up(r.sigla)}|${up(r.uf)}`,
    rotulo: (r) => `Agência "${r.sigla}/${r.uf}"`,
    duplicado: "Já existe uma agência com esta sigla nesta UF",
    naoEncontrado: "Agência não encontrada",
  },
};

function specDe(req: Request): RefSpec {
  const spec = Object.hasOwn(REF, req.params.tipo) ? REF[req.params.tipo] : null;
  if (!spec) throw notFound("Tipo de cadastro inválido");
  return spec;
}

const buscar = async (db: Db, spec: RefSpec, id: number) =>
  (await db.query(`${spec.select} WHERE x.id = $1`, [id])).rows[0] ?? null;

/** Bloqueia chave repetida ignorando caixa/acentos (o banco só garante igualdade exata). */
async function verificarDuplicado(db: Db, spec: RefSpec, valores: any, idAtual: number | null) {
  const alvo = spec.chaveDe(valores);
  const { rows } = await db.query(`SELECT id, ${spec.chave.join(", ")} FROM ${spec.tabela}`);
  if (rows.some((r: any) => r.id !== idAtual && spec.chaveDe(r) === alvo)) throw conflict(spec.duplicado);
}

router.get("/ref/:tipo", wrap(async (req, res) => {
  const spec = specDe(req);
  const { rows } = await pool.query(`${spec.select} ORDER BY ${spec.ordem}`);
  res.json(rows);
}));

router.post("/ref/:tipo", wrap(async (req, res) => {
  const spec = specDe(req);
  const dados = lerCorpo(req.body, spec.campos);
  const row = await tx(async (c) => {
    await verificarDuplicado(c, spec, dados, null);
    return buscar(c, spec, await inserir(c, spec.tabela, dados));
  });
  res.status(201).json(row);
}));

router.put("/ref/:tipo/:id", wrap(async (req, res) => {
  const spec = specDe(req);
  const id = idParam(req);
  const dados = lerCorpo(req.body, spec.campos, { parcial: true });
  const row = await tx(async (c) => {
    const atual = (await c.query(`SELECT * FROM ${spec.tabela} WHERE id = $1 FOR UPDATE`, [id])).rows[0];
    if (!atual) throw notFound(spec.naoEncontrado);
    if (spec.chave.some((k) => k in dados)) await verificarDuplicado(c, spec, { ...atual, ...dados }, id);
    await atualizar(c, spec.tabela, id, dados);
    // a sigla liga a informação aos CTs do catálogo: mudou, recalcula a certificação onde ela é avaliada
    if (spec.tabela === T.indicador && "sigla" in dados && dados.sigla !== atual.sigla) {
      await recalcularPorIndicador(c, id);
    }
    return buscar(c, spec, id);
  });
  res.json(row);
}));

router.delete("/ref/:tipo/:id", wrap(async (req, res) => {
  const spec = specDe(req);
  const id = idParam(req);
  const row = await buscar(pool, spec, id);
  if (!row) throw notFound(spec.naoEncontrado);
  if (row.em_uso > 0) throw conflict(`Não é possível excluir: está em uso por ${row.em_uso} registro(s)`);
  await pool.query(`DELETE FROM ${spec.tabela} WHERE id = $1`, [id]);
  res.status(204).end();
}));

// Chaves: indicadores→sigla, processos→nome, prestadoras→sigla, municipios→nome+uf, agencias→sigla+uf
router.post("/ref/:tipo/import", wrap(async (req, res) => {
  const spec = specDe(req);
  const { rows, modo } = lerImportacao(req.body);
  const demais: Campos = Object.fromEntries(Object.entries(spec.campos).filter(([k]) => !spec.chave.includes(k)));
  const tipos = (campos: Campos) => Object.fromEntries(Object.keys(campos).map((k) => [k, "text"]));

  const out = await tx(async (c) => {
    // trava a tabela contra importações/cadastros simultâneos da mesma referência
    await c.query(`LOCK TABLE ${spec.tabela} IN SHARE ROW EXCLUSIVE MODE`);
    const atuais = await c.query(`SELECT id, ${spec.chave.join(", ")} FROM ${spec.tabela}`);
    const mapa = new Map<string, number>();
    for (const r of atuais.rows) if (!mapa.has(spec.chaveDe(r))) mapa.set(spec.chaveDe(r), r.id);

    const plano = planejar(rows, modo, {
      chave: (row, erros, linha) => {
        const valores: Record<string, any> = {};
        let ok = true;
        for (const k of spec.chave) {
          const campo = spec.campos[k];
          const v = lerChave(row, k, campo.parse, campo.label, erros, linha);
          if (v === null) ok = false;
          else valores[k] = v;
        }
        return ok ? { chave: spec.chaveDe(valores), rotulo: spec.rotulo(valores), valores } : null;
      },
      campos: demais,
      existente: (k) => mapa.get(k.chave),
    });

    const inseridos = await inserirEmLote(
      c, spec.tabela, tipos(spec.campos),
      plano.novos.map((n) => ({ ...n.k.valores, ...n.campos })),
    );
    const atualizados = await atualizarEmLote(c, spec.tabela, tipos(demais), plano.atualizar);
    return resultado(inseridos.length, atualizados, plano.ignorados);
  });
  res.json(out);
}));

export default router;
