import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  /** Botões à direita (Importar, Novo …). */
  actions?: ReactNode
  /** Conteúdo abaixo do título (filtros, abas). */
  children?: ReactNode
  className?: string
}

export function PageHeader({ title, description, icon: Icon, actions, children, className }: PageHeaderProps) {
  return (
    <header className={cn('mb-6 sm:mb-8', className)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          {Icon && (
            <div className="relative hidden shrink-0 sm:block">
              <div aria-hidden className="absolute inset-0 rounded-2xl bg-primary/30 blur-lg" />
              <div className="relative grid h-12 w-12 place-items-center rounded-2xl bg-linear-to-br from-primary-solid to-accent text-white shadow-ac-glow ring-1 ring-inset ring-white/20">
                <Icon size={22} strokeWidth={1.9} aria-hidden />
              </div>
            </div>
          )}
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-[1.75rem] sm:leading-9">{title}</h1>
            {description && <p className="mt-1 max-w-3xl text-sm leading-relaxed text-muted">{description}</p>}
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2 md:shrink-0 md:justify-end">{actions}</div>}
      </div>
      {children && <div className="mt-5">{children}</div>}
    </header>
  )
}
