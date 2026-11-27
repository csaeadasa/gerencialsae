// Filtros territoriais e de serviço compartilhados pelas abas de Mapas (Fiscalizações, Obras, Ações COFA):
//   - Região Administrativa: o campo "Região" é texto livre ("Lago Norte e Lago Sul", "Ceilândia / Por do Sol",
//     "Recanto das emas"…). Aqui ele é casado com a lista oficial de RAs do DF (e municípios do Entorno);
//     sem região no texto, a RA é obtida pela coordenada real (ponto dentro do polígono da RA).
//   - Serviço SAA/SES: usa o campo informado (Água/Esgoto) e, na falta dele, classifica pelo texto
//     (objetivo, objeto do contrato…) com palavras-chave de água ou de esgoto.
//   - Ano: obras contam em todos os anos do período de execução (início → término).
import { useEffect, useState } from "react";
import { normalize } from "./utils";

// ---------------------------------------------------------------- Regiões Administrativas

interface RegiaoDef { nome: string; aliases?: string[]; entorno?: boolean }

const REGIOES: RegiaoDef[] = [
  { nome: "Plano Piloto", aliases: ["brasilia", "asa sul", "asa norte"] },
  { nome: "Gama" },
  { nome: "Taguatinga" },
  { nome: "Brazlândia" },
  { nome: "Sobradinho" },
  { nome: "Planaltina" },
  { nome: "Paranoá" },
  { nome: "Núcleo Bandeirante" },
  { nome: "Ceilândia" },
  { nome: "Guará" },
  { nome: "Cruzeiro" },
  { nome: "Samambaia" },
  { nome: "Santa Maria" },
  { nome: "São Sebastião" },
  { nome: "Recanto das Emas" },
  { nome: "Lago Sul" },
  { nome: "Riacho Fundo" },
  { nome: "Lago Norte" },
  { nome: "Candangolândia" },
  { nome: "Águas Claras" },
  { nome: "Riacho Fundo II", aliases: ["riacho fundo 2"] },
  { nome: "Sudoeste/Octogonal", aliases: ["sudoeste", "octogonal"] },
  { nome: "Varjão" },
  { nome: "Park Way" },
  { nome: "SCIA/Estrutural", aliases: ["scia", "estrutural"] },
  { nome: "Sobradinho II", aliases: ["sobradinho 2"] },
  { nome: "Jardim Botânico" },
  { nome: "Itapoã" },
  { nome: "SIA" },
  { nome: "Vicente Pires" },
  { nome: "Fercal" },
  { nome: "Sol Nascente/Pôr do Sol", aliases: ["sol nascente", "por do sol", "sol nascente e por do sol"] },
  { nome: "Arniqueira" },
  { nome: "Arapoanga" },
  { nome: "Água Quente" },
  { nome: "26 de Setembro" },
  { nome: "Ponte Alta" },
  // Entorno (GO) atendido pela Caesb — aparece nas bases de fiscalização
  { nome: "Luziânia (GO)", aliases: ["luziania", "luizania"], entorno: true },
  { nome: "Valparaíso de Goiás (GO)", aliases: ["valparaiso"], entorno: true },
  { nome: "Novo Gama (GO)", aliases: ["novo gama"], entorno: true },
  { nome: "Cidade Ocidental (GO)", aliases: ["cidade ocidental"], entorno: true },
  { nome: "Águas Lindas de Goiás (GO)", aliases: ["aguas lindas"], entorno: true },
  { nome: "Santo Antônio do Descoberto (GO)", aliases: ["santo antonio do descoberto"], entorno: true },
  { nome: "Planaltina de Goiás (GO)", aliases: ["planaltina de goias"], entorno: true },
  { nome: "Formosa (GO)", aliases: ["formosa"], entorno: true },
];

export const REGIAO_NAO_INFORMADA = "Não informada";
export const REGIAO_OUTRAS = "Outras localidades";

const escaparRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const semSufixoUf = (nome: string) => nome.replace(/\s*\(GO\)$/, "");

/** Alias normalizado → RA, do mais longo ao mais curto ("sobradinho ii" antes de "sobradinho"). */
const ALIASES = REGIOES.flatMap((r) =>
  [...new Set([normalize(semSufixoUf(r.nome)), ...(r.aliases || []).map(normalize)])].map((alias) => ({
    alias,
    nome: r.nome,
    re: new RegExp(`(^|[^a-z0-9])${escaparRegex(alias)}(?=[^a-z0-9]|$)`),
  })),
).sort((a, b) => b.alias.length - a.alias.length);

const ORDEM = new Map(REGIOES.map((r, i) => [r.nome, i]));
const ENTORNO = new Set(REGIOES.filter((r) => r.entorno).map((r) => r.nome));

/** RAs citadas num texto livre (pode haver mais de uma: "Gama e Jardim Botânico"). */
export function regioesDoTexto(texto: unknown): string[] {
  let resto = ` ${normalize(texto)} `;
  if (!resto.trim()) return [];
  const achadas: string[] = [];
  for (const { nome, re } of ALIASES) {
    const m = re.exec(resto);
    if (!m) continue;
    if (!achadas.includes(nome)) achadas.push(nome);
    // consome o trecho: "sobradinho ii" não volta a casar como "sobradinho"
    resto = resto.slice(0, m.index) + " ".repeat(m[0].length) + resto.slice(m.index + m[0].length);
  }
  return achadas.sort((a, b) => (ORDEM.get(a) ?? 999) - (ORDEM.get(b) ?? 999));
}

// --------------------------------------------------------------- polígonos das RAs (GeoJSON)

type Anel = number[][];
interface FeatureRA { type: "Feature"; properties: Record<string, unknown>; geometry: { type: string; coordinates: any } }
export interface RegioesGeo { type: "FeatureCollection"; features: FeatureRA[]; porNome: Map<string, FeatureRA[]> }

// "ra_nome" do GeoJSON (ex.: "SCIA", "SOL NASCENTE E POR DO SOL") → nome padronizado da RA
function nomeGeoParaRegiao(bruto: unknown): string | null {
  const texto = normalize(bruto);
  if (!texto) return null;
  const r = REGIOES.find((r) => [normalize(semSufixoUf(r.nome)), ...(r.aliases || []).map(normalize)].includes(texto));
  return r?.nome ?? null;
}

let geoPromise: Promise<RegioesGeo | null> | null = null;
export function carregarRegioesGeo(): Promise<RegioesGeo | null> {
  geoPromise ??= fetch("/data/regioes-administrativas-df.geojson")
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data?.type !== "FeatureCollection" || !Array.isArray(data.features)) return null;
      const porNome = new Map<string, FeatureRA[]>();
      for (const f of data.features as FeatureRA[]) {
        const nome = nomeGeoParaRegiao(f?.properties?.ra_nome);
        if (!nome) continue;
        f.properties = { ...f.properties, ra_nome_padrao: nome };
        porNome.set(nome, [...(porNome.get(nome) || []), f]);
      }
      return { type: "FeatureCollection", features: data.features, porNome } as RegioesGeo;
    })
    .catch(() => null);
  return geoPromise;
}

/** Polígonos das RAs do DF (carregados uma única vez para todas as abas). */
export function useRegioesGeo(): RegioesGeo | null {
  const [geo, setGeo] = useState<RegioesGeo | null>(null);
  useEffect(() => {
    let ativo = true;
    carregarRegioesGeo().then((g) => { if (ativo) setGeo(g); });
    return () => { ativo = false; };
  }, []);
  return geo;
}

function dentroDoAnel(lng: number, lat: number, anel: Anel): boolean {
  let dentro = false;
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i++) {
    const [xi, yi] = anel[i];
    const [xj, yj] = anel[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
  }
  return dentro;
}
function dentroDoPoligono(lng: number, lat: number, aneis: Anel[]): boolean {
  if (!aneis.length || !dentroDoAnel(lng, lat, aneis[0])) return false;
  return !aneis.slice(1).some((buraco) => dentroDoAnel(lng, lat, buraco));
}

/** RA que contém a coordenada (ou null fora do DF / sem polígonos carregados). */
export function regiaoDaCoordenada(geo: RegioesGeo | null, lat: number | null, lng: number | null): string | null {
  if (!geo || lat === null || lng === null) return null;
  for (const [nome, features] of geo.porNome) {
    for (const f of features) {
      const { type, coordinates } = f.geometry || {};
      const poligonos: Anel[][] = type === "Polygon" ? [coordinates] : type === "MultiPolygon" ? coordinates : [];
      if (poligonos.some((p) => dentroDoPoligono(lng, lat, p))) return nome;
    }
  }
  return null;
}

/**
 * RAs de um registro: as citadas no texto; sem nenhuma, a da coordenada real; senão "Outras localidades"
 * (texto que não é uma RA conhecida) ou "Não informada" (texto vazio).
 */
export function regioesDoRegistro(texto: unknown, geo: RegioesGeo | null, lat: number | null, lng: number | null): string[] {
  const doTexto = regioesDoTexto(texto);
  if (doTexto.length) return doTexto;
  const daCoordenada = regiaoDaCoordenada(geo, lat, lng);
  if (daCoordenada) return [daCoordenada];
  return [normalize(texto) ? REGIAO_OUTRAS : REGIAO_NAO_INFORMADA];
}

/** Opções do filtro de RA (só as que aparecem nos dados), com contagem; DF primeiro, depois Entorno. */
export function opcoesRegiao(listas: string[][]): { valor: string; rotulo: string }[] {
  const contagem = new Map<string, number>();
  for (const lista of listas) for (const nome of lista) contagem.set(nome, (contagem.get(nome) || 0) + 1);
  const grupo = (nome: string) => (nome === REGIAO_OUTRAS || nome === REGIAO_NAO_INFORMADA ? 2 : ENTORNO.has(nome) ? 1 : 0);
  return [...contagem.entries()]
    .sort(([a], [b]) => grupo(a) - grupo(b) || a.localeCompare(b, "pt-BR"))
    .map(([valor, n]) => ({ valor, rotulo: `${valor} (${n})` }));
}

// ------------------------------------------------------------------------- Serviço SAA / SES

export type Servico = "SAA" | "SES" | "ATD" | "NI";

export const SERVICO_INFO: Record<Servico, { sigla: string; rotulo: string; cor: string; badge: string }> = {
  SAA: { sigla: "SAA", rotulo: "SAA — Abastecimento de água", cor: "#2563eb", badge: "bg-blue-50 text-blue-700 ring-blue-200" },
  SES: { sigla: "SES", rotulo: "SES — Esgotamento sanitário", cor: "#a16207", badge: "bg-amber-50 text-amber-800 ring-amber-200" },
  ATD: { sigla: "ATD", rotulo: "Atendimento comercial", cor: "#7c3aed", badge: "bg-violet-50 text-violet-700 ring-violet-200" },
  NI: { sigla: "N/I", rotulo: "Serviço não identificado", cor: "#64748b", badge: "bg-slate-100 text-slate-600 ring-slate-200" },
};
export const SERVICOS_ORDEM: Servico[] = ["SAA", "SES", "ATD", "NI"];

// esgoto tem prioridade: "vazamento de esgoto na rede de água" é SES
const PALAVRAS_SES = /\b(ses|esgot\w*|sanitari\w*|ete|etes|interceptor\w*|emissari\w*|coletor\w*|poco de visita|pvs?|extravas\w*|efluente\w*|reator\w* anaerobi\w*|lodo|ugl|biossolid\w*|fossa\w*)\b/;
const PALAVRAS_SAA = /\b(saa|agua|aguas|abastec\w*|desabastec\w*|hidromet\w*|eta|etas|reservator\w*|captac\w*|adutor\w*|potab\w*|turbidez|cloro|intermiten\w*|vazamento\w*|falta d|rede de distribuicao|barragem|corumba|descoberto|torto|paranoa (norte|sul)|poco tubular|pocos tubulares)\b/;

/** Serviço a partir do campo informado (Água/Esgoto/Atendimento, SAA/SES). */
export function servicoInformado(valor: unknown): Servico | null {
  const v = normalize(valor);
  if (!v) return null;
  if (/\bses\b|esgot/.test(v)) return "SES";
  if (/\bsaa\b|agua|abastec/.test(v)) return "SAA";
  if (/atendimento|comercial/.test(v)) return "ATD";
  return null;
}

/** Serviço por palavras-chave do texto (objetivo, objeto do contrato…). */
export function servicoDoTexto(...textos: unknown[]): Servico {
  const t = normalize(textos.filter(Boolean).join(" "));
  if (PALAVRAS_SES.test(t)) return "SES";
  if (PALAVRAS_SAA.test(t)) return "SAA";
  return "NI";
}

export function servicoDe(informado: unknown, ...textos: unknown[]): Servico {
  return servicoInformado(informado) ?? servicoDoTexto(...textos);
}

export function opcoesServico(servicos: Servico[]): { valor: Servico; rotulo: string }[] {
  const contagem = new Map<Servico, number>();
  for (const s of servicos) contagem.set(s, (contagem.get(s) || 0) + 1);
  return SERVICOS_ORDEM.filter((s) => s === "SAA" || s === "SES" || contagem.get(s)).map((s) => ({
    valor: s,
    rotulo: `${SERVICO_INFO[s].rotulo} (${contagem.get(s) || 0})`,
  }));
}

// ----------------------------------------------------------------------------------- Ano

/** Ano de uma data em texto (ISO, dd/mm/aaaa, m/d/aa do Excel) ou número de série do Excel. */
export function anoDe(valor: unknown): number | null {
  const t = String(valor ?? "").trim();
  if (!t) return null;
  let m = /^(\d{4})-\d{1,2}/.exec(t);
  if (m) return Number(m[1]);
  m = /\b\d{1,2}[/.-]\d{1,2}[/.-](\d{4})\b/.exec(t);
  if (m) return Number(m[1]);
  m = /\b\d{1,2}\/\d{1,2}\/(\d{2})\b/.exec(t);
  if (m) return 2000 + Number(m[1]);
  if (/^\d{5}(\.\d+)?$/.test(t)) {
    const serial = Number(t);
    if (serial > 20000 && serial < 80000) return new Date(Date.UTC(1899, 11, 30) + serial * 86400000).getUTCFullYear();
  }
  m = /\b(19|20)\d{2}\b/.exec(t);
  return m ? Number(m[0]) : null;
}

/** Anos cobertos entre início e término (limitado a 30 anos); só um dos dois → aquele ano. */
export function anosDoPeriodo(inicio: unknown, termino: unknown): string[] {
  const a = anoDe(inicio);
  const b = anoDe(termino);
  if (a === null && b === null) return [];
  const de = Math.min(a ?? b!, b ?? a!);
  const ate = Math.max(a ?? b!, b ?? a!);
  if (ate - de > 30) return [String(de), String(ate)];
  return Array.from({ length: ate - de + 1 }, (_, i) => String(de + i));
}
