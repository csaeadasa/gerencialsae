// Filtros comuns às abas de Mapas: Ano, Região Administrativa e Serviço (SAA/SES), e o contorno
// da RA selecionada no mapa.
import React from "react";
import { GeoJSON, Pane } from "react-leaflet";
import type { RegioesGeo, Servico } from "./territorio";

export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

interface Opcao<T extends string = string> { valor: T; rotulo: string }

interface Props {
  anos: string[];
  ano: string;
  onAno: (v: string) => void;
  /** Rótulo do filtro de ano (ex.: "Todos os anos de execução" nas obras). */
  rotuloTodosAnos?: string;
  regioes: Opcao[];
  regiao: string;
  onRegiao: (v: string) => void;
  servicos: Opcao<Servico>[];
  servico: string;
  onServico: (v: string) => void;
  selectClassName: string;
}

export function FiltrosTerritoriais(p: Props) {
  return (
    <>
      <select aria-label="Ano" value={p.ano} onChange={(e) => p.onAno(e.target.value)} className={p.selectClassName}>
        <option value="all">{p.rotuloTodosAnos || "Todos os anos"}</option>
        {p.anos.map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
      <select aria-label="Região Administrativa" value={p.regiao} onChange={(e) => p.onRegiao(e.target.value)} className={p.selectClassName}>
        <option value="all">Todas as Regiões Administrativas</option>
        {p.regioes.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
      <select
        aria-label="Serviço (SAA/SES)"
        title="SAA = abastecimento de água · SES = esgotamento sanitário. Usa o serviço informado no registro; sem ele, a classificação é feita pelo texto (objetivo/objeto)."
        value={p.servico}
        onChange={(e) => p.onServico(e.target.value)}
        className={p.selectClassName}
      >
        <option value="all">SAA e SES</option>
        {p.servicos.map((o) => <option key={o.valor} value={o.valor}>{o.rotulo}</option>)}
      </select>
    </>
  );
}

/** Contorno tracejado da RA escolhida no filtro, por cima dos polígonos dos sistemas. */
export function RegiaoDestacada({ geo, regiao, pane }: { geo: RegioesGeo | null; regiao: string; pane: string }) {
  const features = regiao === "all" ? undefined : geo?.porNome.get(regiao);
  if (!features?.length) return null;
  return (
    <Pane name={pane} style={{ zIndex: 395 }}>
      <GeoJSON
        key={regiao}
        data={{ type: "FeatureCollection", features } as any}
        style={{ color: "#0f172a", weight: 2.5, dashArray: "6 4", fillColor: "#0f172a", fillOpacity: 0.06 }}
        onEachFeature={(_feature, layer) => layer.bindTooltip(`<strong>${escapeHtml(regiao)}</strong>`, { sticky: true })}
      />
    </Pane>
  );
}
