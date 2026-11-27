import type { ReactNode } from 'react'
import { Inbox, RefreshCw, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Button } from './Button'

// ---------------------------------------------------------------------------
// EmptyState / ErrorState
// ---------------------------------------------------------------------------

export interface EmptyStateProps {
  icon?: LucideIcon
  title: ReactNode
  description?: ReactNode
  action?: ReactNode
  /** Menos espaçamento (dentro de tabelas/popovers). */
  compact?: boolean
  className?: string
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, compact, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex animate-fade-up flex-col items-center justify-center text-center',
        compact ? 'px-4 py-8' : 'px-6 py-14',
        className,
      )}
    >
      <div className={cn('relative', compact ? 'mb-3' : 'mb-5')}>
        <div aria-hidden className="absolute -inset-3 rounded-full bg-primary/10 blur-xl" />
        <div
          className={cn(
            'relative grid place-items-center rounded-2xl border border-border bg-surface text-primary-ink shadow-ac-sm',
            compact ? 'h-11 w-11' : 'h-14 w-14',
          )}
        >
          <Icon size={compact ? 20 : 24} strokeWidth={1.75} />
        </div>
      </div>
      <h3 className={cn('font-semibold text-fg', compact ? 'text-sm' : 'text-base')}>{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{description}</p>}
      {action && <div className={compact ? 'mt-4' : 'mt-6'}>{action}</div>}
    </div>
  )
}

export interface ErrorStateProps {
  message: ReactNode
  onRetry?: () => void
  title?: ReactNode
  compact?: boolean
  className?: string
}

export function ErrorState({ message, onRetry, title = 'Algo deu errado', compact, className }: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex animate-fade-up flex-col items-center justify-center text-center',
        compact ? 'px-4 py-8' : 'px-6 py-14',
        className,
      )}
    >
      <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-danger/10 text-danger-ink ring-1 ring-inset ring-danger/20">
        <TriangleAlert size={22} strokeWidth={1.75} />
      </div>
      <h3 className="text-base font-semibold text-fg">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-muted">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" icon={RefreshCw} onClick={onRetry} className="mt-5">
          Tentar novamente
        </Button>
      )}
    </div>
  )
}
