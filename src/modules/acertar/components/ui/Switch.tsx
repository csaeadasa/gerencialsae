import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label?: ReactNode
  description?: ReactNode
  disabled?: boolean
  size?: 'sm' | 'md'
  id?: string
  className?: string
  'aria-label'?: string
  'aria-describedby'?: string
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled,
  size = 'md',
  id,
  className,
  ...aria
}: SwitchProps) {
  const sm = size === 'sm'
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'group inline-flex items-center gap-3 rounded-lg text-left outline-hidden disabled:cursor-not-allowed disabled:opacity-55',
        className,
      )}
      {...aria}
    >
      <span
        className={cn(
          'relative inline-flex shrink-0 items-center rounded-full transition-colors duration-200',
          'group-focus-visible:ring-2 group-focus-visible:ring-primary/45 group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-surface',
          sm ? 'h-5 w-9' : 'h-6 w-11',
          checked ? 'bg-primary' : 'bg-border group-hover:bg-subtle/50',
        )}
      >
        <span
          className={cn(
            'rounded-full bg-white shadow-ac-sm ring-1 ring-black/5 transition-transform duration-200 ease-spring',
            sm ? 'h-4 w-4' : 'h-5 w-5',
            checked ? (sm ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-0.5',
          )}
        />
      </span>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-sm font-medium text-fg">{label}</span>}
          {description && <span className="mt-0.5 block text-xs text-muted">{description}</span>}
        </span>
      )}
    </button>
  )
}
