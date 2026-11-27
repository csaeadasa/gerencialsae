import { cloneElement, isValidElement, useId, type ReactElement, type ReactNode } from 'react'
import { CircleAlert } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface FieldProps {
  label: ReactNode
  required?: boolean
  help?: ReactNode
  error?: string | null
  /** Conteúdo à direita do rótulo (ex.: contador de caracteres). */
  hint?: ReactNode
  /** id do controle; se omitido, é gerado e aplicado ao filho. */
  htmlFor?: string
  className?: string
  children: ReactNode
}

/** Rótulo + controle + ajuda/erro, já associados (id, aria-describedby, aria-invalid). */
export function Field({ label, required, help, error, hint, htmlFor, className, children }: FieldProps) {
  const autoId = useId()
  const child = isValidElement(children) ? (children as ReactElement<Record<string, unknown>>) : null
  const id = htmlFor ?? (child?.props.id as string | undefined) ?? autoId
  const msgId = `${id}-msg`
  const hasMsg = !!error || !!help

  const control = child
    ? cloneElement(child, {
        id,
        'aria-describedby': hasMsg ? msgId : undefined,
        'aria-invalid': error ? true : child.props['aria-invalid'],
      })
    : children

  return (
    <div className={cn('min-w-0', className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium text-fg">
          {label}
          {required && (
            <span className="ml-0.5 text-danger-ink" aria-hidden>
              *
            </span>
          )}
        </label>
        {hint && <span className="text-xs tabular-nums text-subtle">{hint}</span>}
      </div>
      {control}
      {error ? (
        <p key={error} id={msgId} className="mt-1.5 flex animate-shake items-start gap-1.5 text-xs font-medium text-danger-ink">
          <CircleAlert size={13} className="mt-px shrink-0" aria-hidden />
          {error}
        </p>
      ) : help ? (
        <p id={msgId} className="mt-1.5 text-xs leading-relaxed text-muted">
          {help}
        </p>
      ) : null}
    </div>
  )
}
