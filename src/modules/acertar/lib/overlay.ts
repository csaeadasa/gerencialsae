// Infra de camadas sobrepostas (modais, drawers, popovers): Esc só fecha a camada do topo,
// trava de rolagem, presença (animação de saída) e utilitários de foco.
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'

interface Layer {
  id: number
  onEscape: () => void
}

const stack: Layer[] = []
let nextId = 1

function onDocKeyDown(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !stack.length || e.defaultPrevented) return
  e.preventDefault()
  stack[stack.length - 1].onEscape()
}

/** Registra uma camada enquanto `active`; Esc chama `onEscape` apenas da camada mais recente. */
export function useLayer(active: boolean, onEscape: () => void) {
  const cb = useRef(onEscape)
  useEffect(() => {
    cb.current = onEscape
  })
  useEffect(() => {
    if (!active) return
    const layer: Layer = { id: nextId++, onEscape: () => cb.current() }
    if (!stack.length) document.addEventListener('keydown', onDocKeyDown)
    stack.push(layer)
    return () => {
      const i = stack.findIndex((l) => l.id === layer.id)
      if (i >= 0) stack.splice(i, 1)
      if (!stack.length) document.removeEventListener('keydown', onDocKeyDown)
    }
  }, [active])
}

let locks = 0
let prevOverflow = ''

/** Impede a rolagem da página enquanto `active` (contador para camadas aninhadas). */
export function useScrollLock(active: boolean) {
  useEffect(() => {
    if (!active) return
    if (locks++ === 0) {
      prevOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    return () => {
      if (--locks === 0) document.body.style.overflow = prevOverflow
    }
  }, [active])
}

/**
 * Mantém o conteúdo montado por `ms` após fechar, para a animação de saída.
 * `closing` = true durante a saída.
 */
export function usePresence(open: boolean, ms = 180): { mounted: boolean; closing: boolean } {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  useEffect(() => {
    if (open) return
    const t = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(t)
  }, [open, ms])
  return { mounted: open || mounted, closing: !open && mounted }
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(',')

/** Elementos focáveis e visíveis dentro de `root`. */
export function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.getClientRects().length > 0 && !el.closest('[inert]'),
  )
}

/** Foca `el` se for focável; senão o 1º focável dentro dele (ex.: gatilho embrulhado num <span>). */
export function focusTarget(el: HTMLElement | null | undefined) {
  if (!el) return
  const target = el.matches(FOCUSABLE) ? el : focusables(el)[0]
  target?.focus({ preventScroll: true })
}

/** Mantém o Tab circulando dentro de `root` (prender foco em modais). */
export function trapTab(e: ReactKeyboardEvent, root: HTMLElement | null) {
  if (e.key !== 'Tab' || !root) return
  const items = focusables(root)
  if (!items.length) {
    e.preventDefault()
    root.focus()
    return
  }
  const first = items[0]
  const last = items[items.length - 1]
  const active = document.activeElement
  if (e.shiftKey && (active === first || active === root)) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && active === last) {
    e.preventDefault()
    first.focus()
  }
}

/** Guarda o elemento focado ao ativar e devolve o foco a ele ao desativar. */
export function useRestoreFocus(active: boolean) {
  useEffect(() => {
    if (!active) return
    const prev = document.activeElement as HTMLElement | null
    return () => {
      if (prev && prev.isConnected && typeof prev.focus === 'function') {
        requestAnimationFrame(() => prev.focus({ preventScroll: true }))
      }
    }
  }, [active])
}
