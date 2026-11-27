// Camadas flutuantes do módulo (modais, drawers, popovers, toasts, barra de ações em lote) são
// renderizadas fora da árvore da página, num contêiner próprio no <body>. Ele carrega a classe
// `acertar-scope` (tokens de cor e estilos-base do módulo) e acompanha o tema claro/escuro.

const PORTAL_ID = 'acertar-portal'
const SCOPE_CLASS = 'acertar-scope'

let dark = false

/** Contêiner dos portais do módulo (criado na primeira vez). */
export function portalRoot(): HTMLElement {
  let el = document.getElementById(PORTAL_ID)
  if (!el) {
    el = document.createElement('div')
    el.id = PORTAL_ID
    el.className = SCOPE_CLASS
    document.body.appendChild(el)
  }
  el.classList.toggle('dark', dark)
  return el
}

/** Aplica o tema a todos os contêineres do módulo já existentes (raiz e portais). */
export function applyScopeTheme(isDark: boolean) {
  dark = isDark
  document.querySelectorAll<HTMLElement>(`.${SCOPE_CLASS}`).forEach((el) => el.classList.toggle('dark', isDark))
}

/** Define uma variável CSS nos portais (ex.: deslocamento da barra de ações em lote). */
export function setPortalVar(name: string, value: string) {
  portalRoot().style.setProperty(name, value)
}

/** Remove o contêiner de portais se estiver vazio (ao sair do módulo). */
export function disposePortalRoot() {
  const el = document.getElementById(PORTAL_ID)
  if (el && !el.childElementCount) el.remove()
}
