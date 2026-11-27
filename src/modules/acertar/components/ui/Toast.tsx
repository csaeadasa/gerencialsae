import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { portalRoot } from '../../lib/portal'
import { CircleAlert, CircleCheck, Info, X, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { ToastCtx, type ToastApi, type ToastOptions } from './context'
import { TONE_SOFT, TONE_SOLID, type Tone } from './tones'

type Kind = 'success' | 'error' | 'info'

interface ToastItem extends ToastOptions {
  id: number
  kind: Kind
  msg: ReactNode
  leaving?: boolean
}

const META: Record<Kind, { icon: LucideIcon; tone: Tone }> = {
  success: { icon: CircleCheck, tone: 'success' },
  error: { icon: CircleAlert, tone: 'danger' },
  info: { icon: Info, tone: 'info' },
}

const MAX = 4

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const remove = useCallback((id: number) => setItems((l) => l.filter((t) => t.id !== id)), [])

  const dismiss = useCallback(
    (id: number) => {
      setItems((l) => l.map((t) => (t.id === id ? { ...t, leaving: true } : t)))
      setTimeout(() => remove(id), 180)
    },
    [remove],
  )

  const push = useCallback((kind: Kind, msg: ReactNode, opts?: ToastOptions) => {
    const id = ++seq.current
    setItems((l) => [...l, { id, kind, msg, ...opts }].slice(-MAX))
    return id
  }, [])

  const api = useMemo<ToastApi>(
    () => ({
      success: (m, o) => push('success', m, o),
      error: (m, o) => push('error', m, o),
      info: (m, o) => push('info', m, o),
      dismiss,
    }),
    [push, dismiss],
  )

  return (
    <ToastCtx.Provider value={api}>
      {children}
      {createPortal(
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-3 bottom-3 z-[100] flex flex-col items-center gap-2 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:items-end"
        >
          {items.map((t) => (
            <ToastView key={t.id} item={t} onDismiss={() => dismiss(t.id)} />
          ))}
        </div>,
        portalRoot(),
      )}
    </ToastCtx.Provider>
  )
}

function ToastView({ item, onDismiss }: { item: ToastItem; onDismiss: () => void }) {
  const { icon: Icon, tone } = META[item.kind]
  const duration = item.duration ?? (item.kind === 'error' ? 7000 : 4000)
  const [paused, setPaused] = useState(false)
  const remaining = useRef(duration)
  const startedAt = useRef(0)
  const dismissRef = useRef(onDismiss)
  useEffect(() => {
    dismissRef.current = onDismiss
  })

  // timer com pausa ao passar o mouse
  useEffect(() => {
    if (!duration || paused || item.leaving) return
    startedAt.current = Date.now()
    const t = setTimeout(() => dismissRef.current(), remaining.current)
    return () => {
      clearTimeout(t)
      remaining.current -= Date.now() - startedAt.current
    }
  }, [duration, paused, item.leaving])

  return (
    <div
      role={item.kind === 'error' ? 'alert' : 'status'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={cn(
        'pointer-events-auto relative w-full max-w-[380px] overflow-hidden rounded-xl border border-border bg-elevated shadow-ac-lg sm:w-[380px]',
        item.leaving ? 'animate-toast-out' : 'animate-toast-in',
      )}
    >
      <div className="flex items-start gap-3 p-3.5 pr-10">
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset', TONE_SOFT[tone])}>
          <Icon size={17} strokeWidth={2} aria-hidden />
        </span>
        <div className="min-w-0 flex-1 pt-1">
          <div className="text-sm font-medium leading-snug text-fg">{item.msg}</div>
          {item.description && <div className="mt-1 text-[13px] leading-snug text-muted">{item.description}</div>}
          {item.action && (
            <button
              type="button"
              onClick={() => {
                item.action!.onClick()
                onDismiss()
              }}
              className="mt-2 text-[13px] font-semibold text-primary-ink hover:underline"
            >
              {item.action.label}
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fechar notificação"
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <X size={15} aria-hidden />
      </button>
      {duration > 0 && (
        <div
          aria-hidden
          className={cn('absolute inset-x-0 bottom-0 h-0.5 origin-left opacity-60 motion-reduce:hidden', TONE_SOLID[tone])}
          style={{
            animation: `shrink-x ${duration}ms linear both`,
            animationPlayState: paused ? 'paused' : 'running',
          }}
        />
      )}
    </div>
  )
}
