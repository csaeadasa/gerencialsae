import { useCallback, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactNode, type Ref } from 'react'
import { Check, ChevronDown, Minus, type LucideIcon } from 'lucide-react'
import { cn } from '../../lib/cn'

/** Classes base de campos (inputs, selects, textarea, gatilhos de combobox). */
export const FIELD_BASE =
  'w-full rounded-xl border border-border bg-surface text-sm text-fg shadow-ac-xs outline-hidden ' +
  'transition-[border-color,box-shadow,background-color] duration-150 placeholder:text-subtle ' +
  'hover:border-subtle/60 focus:border-primary/60 focus:ring-[3px] focus:ring-primary/20 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 ' +
  'aria-[invalid=true]:border-danger/70 aria-[invalid=true]:focus:ring-danger/20'

function setRef<T>(ref: Ref<T> | undefined, value: T) {
  if (typeof ref === 'function') ref(value)
  else if (ref) (ref as { current: T }).current = value
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------

export interface InputProps extends Omit<ComponentPropsWithRef<'input'>, 'size'> {
  icon?: LucideIcon
  /** Conteúdo à direita (ex.: "%"). */
  suffix?: ReactNode
  invalid?: boolean
  size?: 'sm' | 'md'
}

export function Input({
  icon: Icon,
  suffix,
  invalid,
  size = 'md',
  className,
  'aria-invalid': ariaInvalid,
  ...rest
}: InputProps) {
  const input = (
    <input
      {...rest}
      aria-invalid={invalid || ariaInvalid || undefined}
      className={cn(
        FIELD_BASE,
        size === 'sm' ? 'h-8 px-2.5 text-[13px]' : 'h-10 px-3',
        Icon && (size === 'sm' ? 'pl-8' : 'pl-9'),
        suffix != null && 'pr-9',
        !Icon && suffix == null && className,
      )}
    />
  )
  if (!Icon && suffix == null) return input
  return (
    <div className={cn('relative', className)}>
      {Icon && (
        <Icon
          size={16}
          aria-hidden
          className={cn('pointer-events-none absolute top-1/2 -translate-y-1/2 text-subtle', size === 'sm' ? 'left-2.5' : 'left-3')}
        />
      )}
      {input}
      {suffix != null && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">{suffix}</span>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Textarea (cresce com o conteúdo)
// ---------------------------------------------------------------------------

export interface TextareaProps extends ComponentPropsWithRef<'textarea'> {
  invalid?: boolean
  minRows?: number
  maxRows?: number
}

export function Textarea({
  invalid,
  minRows = 3,
  maxRows = 14,
  className,
  ref,
  onInput,
  'aria-invalid': ariaInvalid,
  ...rest
}: TextareaProps) {
  const inner = useRef<HTMLTextAreaElement | null>(null)

  const resize = useCallback(() => {
    const el = inner.current
    if (!el) return
    const cs = getComputedStyle(el)
    const line = parseFloat(cs.lineHeight) || 20
    const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) * 2
    el.style.height = 'auto'
    const h = Math.min(Math.max(el.scrollHeight + parseFloat(cs.borderTopWidth) * 2, minRows * line + pad), maxRows * line + pad)
    el.style.height = `${h}px`
    el.style.overflowY = el.scrollHeight + 2 > h ? 'auto' : 'hidden'
  }, [minRows, maxRows])

  useLayoutEffect(resize, [resize, rest.value])

  return (
    <textarea
      {...rest}
      ref={(el) => {
        inner.current = el
        setRef(ref, el)
      }}
      rows={minRows}
      aria-invalid={invalid || ariaInvalid || undefined}
      onInput={(e) => {
        resize()
        onInput?.(e)
      }}
      className={cn(FIELD_BASE, 'resize-none px-3 py-2.5 leading-relaxed', className)}
    />
  )
}

// ---------------------------------------------------------------------------
// Select (nativo, estilizado)
// ---------------------------------------------------------------------------

export interface SelectOption {
  value: string | number
  label: string
  disabled?: boolean
}

export interface SelectProps extends Omit<ComponentPropsWithRef<'select'>, 'size'> {
  options: SelectOption[]
  placeholder?: string
  invalid?: boolean
  size?: 'sm' | 'md'
}

export function Select({
  options,
  placeholder,
  invalid,
  size = 'md',
  className,
  value,
  'aria-invalid': ariaInvalid,
  ...rest
}: SelectProps) {
  // controlado só quando `value` é passado (null → vazio); senão vale defaultValue
  const controlled = value !== undefined
  const empty = controlled ? value === '' || value === null : !rest.defaultValue
  return (
    <div className={cn('relative', className)}>
      <select
        {...rest}
        {...(controlled ? { value: value ?? '' } : {})}
        aria-invalid={invalid || ariaInvalid || undefined}
        className={cn(
          FIELD_BASE,
          'cursor-pointer appearance-none pr-9',
          size === 'sm' ? 'h-8 pl-2.5 text-[13px]' : 'h-10 pl-3',
          empty && placeholder && 'text-subtle',
        )}
      >
        {placeholder !== undefined && (
          <option value="" disabled={rest.required}>
            {placeholder}
          </option>
        )}
        {options.map((o) => (
          <option key={String(o.value)} value={o.value} disabled={o.disabled} className="text-fg">
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-subtle"
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Checkbox
// ---------------------------------------------------------------------------

export interface CheckboxProps extends Omit<ComponentPropsWithRef<'input'>, 'type' | 'onChange' | 'size'> {
  checked: boolean
  indeterminate?: boolean
  onChange: (checked: boolean) => void
  label?: ReactNode
}

export function Checkbox({ checked, indeterminate, onChange, label, className, disabled, ref, ...rest }: CheckboxProps) {
  return (
    <label
      className={cn(
        'inline-flex items-center gap-2 text-sm text-fg',
        disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
        className,
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="relative inline-grid h-4 w-4 shrink-0 place-items-center">
        <input
          ref={(el) => {
            if (el) el.indeterminate = !!indeterminate
            setRef(ref, el)
          }}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className={cn(
            'peer h-4 w-4 cursor-pointer appearance-none rounded-[5px] border border-subtle/70 bg-surface transition-colors',
            'checked:border-primary checked:bg-primary indeterminate:border-primary indeterminate:bg-primary',
            'hover:border-primary/70 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-1 focus-visible:ring-offset-surface',
            'disabled:cursor-not-allowed',
          )}
          {...rest}
        />
        <Check
          size={12}
          strokeWidth={3.2}
          aria-hidden
          className="pointer-events-none absolute scale-50 text-primary-fg opacity-0 transition-[opacity,transform,translate,scale,rotate] duration-150 peer-checked:scale-100 peer-checked:opacity-100 peer-indeterminate:opacity-0"
        />
        <Minus
          size={12}
          strokeWidth={3.2}
          aria-hidden
          className="pointer-events-none absolute text-primary-fg opacity-0 peer-indeterminate:opacity-100"
        />
      </span>
      {label}
    </label>
  )
}
