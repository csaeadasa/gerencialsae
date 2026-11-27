import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface CardProps extends ComponentPropsWithRef<'div'> {
  /** Realce ao passar o mouse (cards clicáveis). */
  interactive?: boolean
}

export function Card({ interactive, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-surface shadow-ac-sm',
        interactive &&
          'cursor-pointer transition-[transform,translate,scale,rotate,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-ac-md',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export interface CardHeaderProps {
  title: ReactNode
  subtitle?: ReactNode
  icon?: LucideIcon
  actions?: ReactNode
  className?: string
}

export function CardHeader({ title, subtitle, icon: Icon, actions, className }: CardHeaderProps) {
  return (
    <div className={cn('flex items-start gap-3 px-5 pb-3 pt-5', className)}>
      {Icon && (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/15">
          <Icon size={18} strokeWidth={1.9} aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1 pt-0.5">
        <h3 className="text-[15px] font-semibold leading-snug text-fg">{title}</h3>
        {subtitle && <p className="mt-0.5 text-[13px] leading-snug text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
