import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { portalRoot } from '../../lib/portal'
import { X, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { focusables, trapTab, useLayer, usePresence, useRestoreFocus, useScrollLock } from '../../lib/overlay'
import { IconButton } from './Button'
import { TONE_SOFT, type Tone } from './tones'

const SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
} as const

/** Foca o 1º elemento marcado com data-autofocus, senão o 1º focável do corpo, senão o painel. */
function focusInitial(panel: HTMLElement | null, body: HTMLElement | null) {
  if (!panel) return
  const marked = panel.querySelector<HTMLElement>('[data-autofocus]')
  const target = marked ?? (body ? focusables(body)[0] : undefined) ?? panel
  target.focus({ preventScroll: true })
}

function Overlay({ closing, onClick }: { closing: boolean; onClick?: () => void }) {
  return (
    <div
      aria-hidden
      onClick={onClick}
      className={cn(
        'absolute inset-0 bg-[rgb(var(--shadow)/0.45)] backdrop-blur-[3px]',
        closing ? 'animate-fade-out' : 'animate-fade-in',
      )}
    />
  )
}

function useOverlayBehavior(open: boolean, mounted: boolean, onEscape: () => void) {
  useLayer(open, onEscape)
  useScrollLock(open)
  useRestoreFocus(open)
  return mounted
}

// ---------------------------------------------------------------------------
// Modal
// ---------------------------------------------------------------------------

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  iconTone?: Tone
  size?: keyof typeof SIZES
  footer?: ReactNode
  children?: ReactNode
  /** false impede fechar por Esc/clique fora (ex.: durante envio). */
  dismissible?: boolean
  className?: string
  bodyClassName?: string
  onKeyDown?: (e: KeyboardEvent<HTMLDivElement>) => void
}

export function Modal({
  open,
  onClose,
  title,
  description,
  icon: Icon,
  iconTone = 'primary',
  size = 'md',
  footer,
  children,
  dismissible = true,
  className,
  bodyClassName,
  onKeyDown,
}: ModalProps) {
  const { mounted, closing } = usePresence(open, 180)
  const panel = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descId = useId()
  useOverlayBehavior(open, mounted, () => dismissible && onClose())

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => focusInitial(panel.current, body.current))
    return () => cancelAnimationFrame(raf)
  }, [open])

  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="presentation">
      <Overlay closing={closing} onClick={dismissible ? onClose : undefined} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        onKeyDown={(e) => {
          trapTab(e, panel.current)
          onKeyDown?.(e)
        }}
        className={cn(
          'relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-border bg-elevated shadow-ac-xl outline-hidden',
          'sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl',
          SIZES[size],
          closing ? 'pointer-events-none animate-sheet-down sm:animate-scale-out' : 'animate-sheet-up sm:animate-scale-in',
          className,
        )}
      >
        <div className="flex shrink-0 items-start gap-4 px-5 pb-4 pt-5 sm:px-6">
          {Icon && (
            <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset', TONE_SOFT[iconTone])}>
              <Icon size={20} strokeWidth={1.9} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1 pr-8 pt-0.5">
            <h2 id={titleId} className="text-[17px] font-semibold leading-snug text-fg">
              {title}
            </h2>
            {description && (
              <div id={descId} className="mt-1 text-sm leading-relaxed text-muted">
                {description}
              </div>
            )}
          </div>
          <IconButton
            icon={X}
            label="Fechar"
            size="sm"
            onClick={onClose}
            disabled={!dismissible}
            className="absolute right-3.5 top-3.5"
          />
        </div>
        <div ref={body} className={cn('min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-6', bodyClassName)}>
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface-2/50 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    portalRoot(),
  )
}

// ---------------------------------------------------------------------------
// Drawer (lateral direita)
// ---------------------------------------------------------------------------

export interface DrawerProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  /** Largura máxima (px ou CSS). Padrão 560px. */
  width?: number | string
  children?: ReactNode
  footer?: ReactNode
  className?: string
}

export function Drawer({ open, onClose, title, description, icon: Icon, width = 560, children, footer, className }: DrawerProps) {
  const { mounted, closing } = usePresence(open, 200)
  const panel = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const titleId = useId()
  useOverlayBehavior(open, mounted, onClose)

  useEffect(() => {
    if (!open) return
    const raf = requestAnimationFrame(() => focusInitial(panel.current, body.current))
    return () => cancelAnimationFrame(raf)
  }, [open])

  if (!mounted) return null
  return createPortal(
    <div className="fixed inset-0 z-[60]" role="presentation">
      <Overlay closing={closing} onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={(e) => trapTab(e, panel.current)}
        className={cn(
          'absolute inset-y-0 right-0 flex w-full flex-col border-l border-border bg-elevated shadow-ac-xl outline-hidden',
          closing ? 'pointer-events-none animate-slide-out-right' : 'animate-slide-in-right',
          className,
        )}
        style={{ maxWidth: width }}
      >
        <div className="flex shrink-0 items-start gap-3 border-b border-border px-5 py-4 sm:px-6">
          {Icon && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/15">
              <Icon size={18} strokeWidth={1.9} aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id={titleId} className="text-base font-semibold leading-snug text-fg">
              {title}
            </h2>
            {description && <div className="mt-0.5 text-sm text-muted">{description}</div>}
          </div>
          <IconButton icon={X} label="Fechar" size="sm" onClick={onClose} className="-mr-1.5" />
        </div>
        <div ref={body} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface-2/50 px-5 py-3.5 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>,
    portalRoot(),
  )
}
