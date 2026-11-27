import type { ComponentPropsWithRef, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'
import { Spinner } from './Loading'

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type ButtonSize = 'sm' | 'md' | 'lg'

const BASE =
  'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium ' +
  'transition-[background-color,border-color,color,box-shadow,transform,translate,scale,rotate,opacity] duration-150 ease-out ' +
  'focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-bg ' +
  'active:translate-y-px disabled:pointer-events-none disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'bg-primary-solid text-primary-fg shadow-ac-sm shadow-primary/25 hover:bg-primary-solid/90 hover:shadow-ac-md hover:shadow-primary/25 ' +
    '[background-image:linear-gradient(to_bottom,rgb(255_255_255/0.14),rgb(255_255_255/0))]',
  secondary: 'border border-border bg-surface-2 text-fg hover:border-subtle/40 hover:bg-border/50',
  outline: 'border border-border bg-surface text-fg shadow-ac-xs hover:border-subtle/50 hover:bg-surface-2',
  ghost: 'text-muted hover:bg-surface-2 hover:text-fg',
  danger:
    'bg-danger text-danger-fg shadow-ac-sm shadow-danger/25 hover:bg-danger/90 ' +
    '[background-image:linear-gradient(to_bottom,rgb(255_255_255/0.12),rgb(255_255_255/0))]',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 rounded-lg px-3 text-[13px]',
  md: 'h-9 rounded-xl px-3.5 text-sm',
  lg: 'h-11 rounded-xl px-5 text-[15px]',
}
const ICON_PX: Record<ButtonSize, number> = { sm: 14, md: 16, lg: 18 }

export interface ButtonProps extends ComponentPropsWithRef<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
  icon?: LucideIcon
  iconRight?: LucideIcon
  loading?: boolean
  /** Ocupa toda a largura. */
  block?: boolean
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  loading,
  block,
  disabled,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  const px = ICON_PX[size]
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BASE, VARIANTS[variant], SIZES[size], block && 'w-full', className)}
      {...rest}
    >
      {loading ? <Spinner size={px} /> : Icon ? <Icon size={px} aria-hidden className="shrink-0" /> : null}
      {children}
      {IconRight && !loading && <IconRight size={px} aria-hidden className="shrink-0" />}
    </button>
  )
}

const ICON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-9 w-9 rounded-xl',
  lg: 'h-11 w-11 rounded-xl',
}

export interface IconButtonProps extends Omit<ComponentPropsWithRef<'button'>, 'children'> {
  icon: LucideIcon
  /** Texto acessível (aria-label + title). Obrigatório. */
  label: string
  variant?: ButtonVariant
  size?: ButtonSize
  /** Contador no canto (oculto se 0/ausente). */
  badge?: number
  loading?: boolean
  /** Conteúdo extra (raro). */
  children?: ReactNode
}

export function IconButton({
  icon: Icon,
  label,
  variant = 'ghost',
  size = 'md',
  badge,
  loading,
  disabled,
  className,
  type = 'button',
  title,
  children,
  ...rest
}: IconButtonProps) {
  const px = ICON_PX[size] + (size === 'sm' ? 1 : 2)
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      disabled={disabled || loading}
      className={cn(BASE, VARIANTS[variant], ICON_SIZES[size], 'px-0', className)}
      {...rest}
    >
      {loading ? <Spinner size={px - 2} /> : <Icon size={px} aria-hidden strokeWidth={1.9} />}
      {!!badge && badge > 0 && (
        <span
          key={badge}
          aria-hidden
          className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] animate-pop place-items-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums leading-none text-primary-fg ring-2 ring-surface"
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
      {children}
    </button>
  )
}
