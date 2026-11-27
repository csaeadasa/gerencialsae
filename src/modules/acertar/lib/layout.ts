// Medidas da moldura do Gerencial SAE que o módulo precisa conhecer:
//  - altura de uma barra fixa no topo da janela (no celular o sistema tem uma), para o cabeçalho
//    "grudado" das tabelas parar logo abaixo dela;
//  - posição horizontal da área do módulo, para centralizar nela a barra de ações em lote.
import { setPortalVar } from './portal'

let stickyTop = 0

/** Distância (px) do topo da janela ocupada por barras fixas do sistema. */
export function getStickyTop(): number {
  return stickyTop
}

function medirBarraDoTopo(): number {
  const raiz = document.getElementById('root')
  if (!raiz) return 0
  const vw = window.innerWidth
  let topo = 0
  // só os primeiros níveis da moldura (barra do celular, cabeçalhos) — nunca a página inteira
  for (const el of raiz.querySelectorAll<HTMLElement>(':scope > *, :scope > * > *')) {
    const cs = getComputedStyle(el)
    if (cs.display === 'none' || (cs.position !== 'sticky' && cs.position !== 'fixed')) continue
    const r = el.getBoundingClientRect()
    if (r.top > 0.5 || r.height <= 0 || r.height > 200 || r.width < vw * 0.6) continue
    topo = Math.max(topo, r.bottom)
  }
  return Math.round(topo)
}

/** Recalcula as medidas a partir do contêiner do módulo (chamar ao montar e ao redimensionar). */
export function refreshLayoutMetrics(root: HTMLElement | null) {
  stickyTop = medirBarraDoTopo()
  if (!root) return
  const r = root.getBoundingClientRect()
  // a barra de ações em lote é fixa na janela: este recuo à esquerda a centraliza na área do módulo
  const recuo = Math.max(0, Math.round(r.left + r.right - window.innerWidth))
  setPortalVar('--sidebar-w', `${recuo}px`)
}
