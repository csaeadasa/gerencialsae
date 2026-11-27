import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { portalRoot } from '../../lib/portal'
import { cn } from '../../lib/cn'
import { focusTarget, useLayer, usePresence } from '../../lib/overlay'

export interface PopoverProps {
  open: boolean
  onClose: () => void
  /** Elemento de referência (gatilho). */
  anchorRef: RefObject<HTMLElement | null>
  align?: 'start' | 'end'
  /** Largura mínima = largura do gatilho. */
  matchWidth?: boolean
  width?: number | string
  className?: string
  style?: CSSProperties
  children: ReactNode
  /** Devolve o foco ao gatilho ao fechar com Esc (padrão true). */
  returnFocus?: boolean
  /** Ref do painel (foco/teclado). */
  panelRef?: RefObject<HTMLDivElement | null>
  id?: string
  role?: string
  'aria-label'?: string
}

const GAP = 6
const MARGIN = 8

/** Painel flutuante em portal, posicionado junto ao gatilho; fecha com clique fora/Esc. */
export function Popover({
  open,
  onClose,
  anchorRef,
  align = 'start',
  matchWidth,
  width,
  className,
  style,
  children,
  returnFocus = true,
  panelRef,
  id,
  role,
  'aria-label': ariaLabel,
}: PopoverProps) {
  const { mounted, closing } = usePresence(open, 120)
  const ownRef = useRef<HTMLDivElement | null>(null)
  const ref = panelRef ?? ownRef
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useLayer(open, () => {
    onCloseRef.current()
    if (returnFocus) focusTarget(anchorRef.current)
  })

  // posiciona (antes da pintura) e acompanha rolagem/redimensionamento
  useLayoutEffect(() => {
    if (!mounted) return
    const el = ref.current
    if (!el) return
    let raf = 0
    const place = () => {
      const anchor = anchorRef.current
      if (!anchor) return
      const a = anchor.getBoundingClientRect()
      if (matchWidth) el.style.minWidth = `${a.width}px`
      const w = el.offsetWidth
      const h = el.offsetHeight
      const vw = window.innerWidth
      const vh = window.innerHeight
      let left = align === 'end' ? a.right - w : a.left
      left = Math.max(MARGIN, Math.min(left, vw - w - MARGIN))
      let top = a.bottom + GAP
      let side = 'bottom'
      if (top + h > vh - MARGIN) {
        if (a.top - GAP - h >= MARGIN) {
          top = a.top - GAP - h
          side = 'top'
        } else {
          top = Math.max(MARGIN, vh - MARGIN - h)
        }
      }
      el.style.left = `${Math.round(left)}px`
      el.style.top = `${Math.round(top)}px`
      el.style.setProperty('--pop-y', side === 'top' ? '4px' : '-4px')
      el.style.transformOrigin = `${align === 'end' ? 'right' : 'left'} ${side === 'top' ? 'bottom' : 'top'}`
    }
    place()
    const schedule = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(place)
    }
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
    const ro = new ResizeObserver(schedule)
    ro.observe(el)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', schedule, true)
      window.removeEventListener('resize', schedule)
      ro.disconnect()
    }
  }, [mounted, align, matchWidth, anchorRef, ref])

  // clique fora fecha
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (ref.current?.contains(t) || anchorRef.current?.contains(t)) return
      onCloseRef.current()
    }
    document.addEventListener('pointerdown', onDown, true)
    return () => document.removeEventListener('pointerdown', onDown, true)
  }, [open, anchorRef, ref])

  if (!mounted) return null
  return createPortal(
    <div
      ref={ref}
      id={id}
      role={role}
      aria-label={ariaLabel}
      className={cn(
        'fixed z-[70] flex max-h-[min(440px,calc(100dvh-16px))] flex-col overflow-hidden rounded-xl border border-border bg-elevated text-fg shadow-ac-lg',
        closing ? 'pointer-events-none animate-fade-out' : 'animate-pop-in',
        className,
      )}
      style={{ top: -9999, left: -9999, width, ...style }}
    >
      {children}
    </div>,
    portalRoot(),
  )
}
