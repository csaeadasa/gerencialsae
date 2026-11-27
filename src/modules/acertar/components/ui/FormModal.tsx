import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CircleAlert, type LucideIcon } from 'lucide-react'
import { fmtDec, parseNumberBR } from '../../lib/format'
import { errorMessage } from '../../lib/useFetch'
import { Button } from './Button'
import { Combobox } from './Combobox'
import { Field } from './Field'
import { Input, Select, Textarea } from './Input'
import { Modal } from './Modal'
import { SegmentedControl } from './SegmentedControl'
import { Switch } from './Switch'
import { useToast } from './context'

export type FieldType = 'text' | 'textarea' | 'number' | 'int' | 'percent' | 'select' | 'combobox' | 'switch' | 'date' | 'segmented'

export interface FieldOption {
  value: string | number
  label: string
  hint?: string
}

export interface FormField {
  name: string
  label: string
  type: FieldType
  required?: boolean
  placeholder?: string
  help?: string
  options?: FieldOption[]
  min?: number
  max?: number
  step?: number
  maxLength?: number
  /** Colunas no grid de 2 (padrão 1; textarea 2). */
  colSpan?: 1 | 2
  disabled?: boolean
  /** Vazio → null (padrão: true se não for obrigatório). */
  nullable?: boolean
  /** Combobox: cria opção a partir do texto digitado. */
  onCreateOption?: (input: string) => Promise<FieldOption>
  createLabel?: string
  /** Texto em maiúsculas (siglas, CT, TS, UF). */
  uppercase?: boolean
  validate?: (value: any, values: Record<string, any>) => string | null
}

export interface FormModalProps {
  open: boolean
  onClose: () => void
  title: string
  description?: ReactNode
  icon?: LucideIcon
  fields: FormField[]
  initial?: Record<string, any>
  submitLabel?: string
  /** Recebe os valores já convertidos (number/null/boolean…). Lance erro para mostrar no topo do modal. */
  onSubmit: (values: Record<string, any>) => Promise<void>
  successMessage?: string
  size?: 'md' | 'lg' | 'xl'
}

const NUMERIC: FieldType[] = ['number', 'int', 'percent']

function initValue(f: FormField, v: any): any {
  switch (f.type) {
    case 'switch':
      return !!v
    case 'combobox':
      return v ?? null
    case 'segmented':
      return v ?? f.options?.[0]?.value ?? null
    case 'number':
    case 'int':
    case 'percent':
      return v === null || v === undefined || v === '' ? '' : String(v).replace('.', ',')
    default:
      return v === null || v === undefined ? '' : String(v)
  }
}

/** Converte o valor bruto do campo para o tipo final; retorna erro de validação se houver. */
function convert(f: FormField, raw: any): { value: any; error: string | null } {
  const nullable = f.nullable ?? !f.required
  const emptyResult = () =>
    f.required ? { value: null, error: 'Campo obrigatório' } : { value: nullable ? null : '', error: null }

  switch (f.type) {
    case 'switch':
      return { value: !!raw, error: null }
    case 'segmented':
      return raw === null || raw === undefined ? emptyResult() : { value: raw, error: null }
    case 'combobox':
      return raw === null || raw === undefined || raw === '' ? emptyResult() : { value: raw, error: null }
    case 'select': {
      if (raw === null || raw === undefined || raw === '') return emptyResult()
      const opt = f.options?.find((o) => String(o.value) === String(raw))
      return { value: opt ? opt.value : raw, error: null }
    }
    case 'number':
    case 'int':
    case 'percent': {
      const s = String(raw ?? '').trim()
      if (!s) return f.required || !nullable ? { value: null, error: 'Campo obrigatório' } : { value: null, error: null }
      const n = parseNumberBR(s)
      if (n === null || Number.isNaN(n)) return { value: null, error: 'Informe um número válido' }
      if (f.type === 'int' && !Number.isInteger(n)) return { value: n, error: 'Informe um número inteiro' }
      const min = f.min ?? (f.type === 'percent' ? 0 : undefined)
      const max = f.max ?? (f.type === 'percent' ? 100 : undefined)
      if (min !== undefined && n < min) return { value: n, error: `Mínimo ${fmtDec(min, 2)}` }
      if (max !== undefined && n > max) return { value: n, error: `Máximo ${fmtDec(max, 2)}` }
      return { value: n, error: null }
    }
    case 'date': {
      const s = String(raw ?? '').trim()
      if (!s) return emptyResult()
      return /^\d{4}-\d{2}-\d{2}$/.test(s) ? { value: s, error: null } : { value: s, error: 'Data inválida' }
    }
    default: {
      let s = String(raw ?? '').trim()
      if (f.uppercase) s = s.toUpperCase()
      if (!s) return emptyResult()
      if (f.maxLength && s.length > f.maxLength) return { value: s, error: `Máximo de ${f.maxLength} caracteres` }
      return { value: s, error: null }
    }
  }
}

function validateAll(fields: FormField[], values: Record<string, any>) {
  const converted: Record<string, any> = {}
  const errors: Record<string, string | null> = {}
  for (const f of fields) {
    const r = convert(f, values[f.name])
    converted[f.name] = r.value
    errors[f.name] = r.error
  }
  for (const f of fields) {
    if (!errors[f.name] && f.validate) errors[f.name] = f.validate(converted[f.name], converted)
  }
  return { converted, errors }
}

/** Formulário em modal gerado a partir de `fields` (grid de 2 colunas). */
export function FormModal(props: FormModalProps) {
  // nova sessão a cada abertura → estado do formulário reinicia a partir de `initial`
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(props.open)
  if (props.open !== wasOpen) {
    setWasOpen(props.open)
    if (props.open) setSession((s) => s + 1)
  }
  return <FormModalInner key={session} {...props} />
}

function FormModalInner({
  open,
  onClose,
  title,
  description,
  icon,
  fields,
  initial,
  submitLabel = 'Salvar',
  onSubmit,
  successMessage,
  size = 'lg',
}: FormModalProps) {
  const toast = useToast()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const [values, setValues] = useState<Record<string, any>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, initValue(f, initial?.[f.name])])),
  )
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const apiErrorRef = useRef<HTMLDivElement>(null)

  // erro da API fica no topo: garante que esteja visível mesmo com o formulário rolado
  useEffect(() => {
    if (apiError) apiErrorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [apiError])

  const revalidate = (next: Record<string, any>, name: string) => {
    const { errors: errs } = validateAll(fields, next)
    setErrors((e) => ({ ...e, [name]: errs[name] }))
  }

  const setValue = (name: string, v: any) => {
    const next = { ...values, [name]: v }
    setValues(next)
    if (touched[name] || errors[name]) revalidate(next, name)
  }

  const onBlur = (name: string) => {
    setTouched((t) => ({ ...t, [name]: true }))
    revalidate(values, name)
  }

  const savingRef = useRef(false)

  const submit = async (e?: FormEvent) => {
    e?.preventDefault()
    // ref (não só o estado): impede envio duplo disparado no mesmo instante (Enter + Ctrl+Enter, duplo clique)
    if (savingRef.current) return
    const { converted, errors: errs } = validateAll(fields, values)
    setErrors(errs)
    setTouched(Object.fromEntries(fields.map((f) => [f.name, true])))
    if (Object.values(errs).some(Boolean)) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus({ preventScroll: false }),
      )
      return
    }
    savingRef.current = true
    setSaving(true)
    setApiError(null)
    try {
      await onSubmit(converted)
      toast.success(successMessage ?? 'Salvo com sucesso')
      onClose()
    } catch (err) {
      setApiError(errorMessage(err))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const renderControl = (f: FormField) => {
    const v = values[f.name]
    const err = !!errors[f.name]
    switch (f.type) {
      case 'textarea':
        return (
          <Textarea
            value={v}
            placeholder={f.placeholder}
            maxLength={f.maxLength}
            disabled={f.disabled || saving}
            invalid={err}
            onChange={(e) => setValue(f.name, e.target.value)}
            onBlur={() => onBlur(f.name)}
          />
        )
      case 'select':
        return (
          <Select
            value={v}
            options={f.options ?? []}
            placeholder={f.placeholder ?? 'Selecione…'}
            disabled={f.disabled || saving}
            invalid={err}
            onChange={(e) => {
              setValue(f.name, e.target.value)
              setTouched((t) => ({ ...t, [f.name]: true }))
            }}
            onBlur={() => onBlur(f.name)}
          />
        )
      case 'combobox':
        return (
          <Combobox
            value={v}
            options={f.options ?? []}
            placeholder={f.placeholder}
            onCreate={f.onCreateOption}
            createLabel={f.createLabel}
            clearable={!f.required}
            disabled={f.disabled || saving}
            invalid={err}
            onChange={(val) => {
              setValue(f.name, val)
              setTouched((t) => ({ ...t, [f.name]: true }))
            }}
          />
        )
      case 'switch':
        return (
          <Switch
            checked={!!v}
            disabled={f.disabled || saving}
            onChange={(c) => setValue(f.name, c)}
            label={v ? 'Sim' : 'Não'}
          />
        )
      case 'segmented':
        return (
          <SegmentedControl
            aria-label={f.label}
            value={v}
            options={(f.options ?? []).map((o) => ({ value: o.value, label: o.label, disabled: f.disabled || saving }))}
            onChange={(val) => setValue(f.name, val)}
          />
        )
      case 'date':
        return (
          <Input
            type="date"
            value={v}
            disabled={f.disabled || saving}
            invalid={err}
            onChange={(e) => setValue(f.name, e.target.value)}
            onBlur={() => onBlur(f.name)}
          />
        )
      default: {
        const numeric = NUMERIC.includes(f.type)
        return (
          <Input
            type="text"
            value={v}
            placeholder={f.placeholder}
            maxLength={f.maxLength}
            inputMode={f.type === 'int' ? 'numeric' : numeric ? 'decimal' : undefined}
            autoComplete="off"
            suffix={f.type === 'percent' ? '%' : undefined}
            disabled={f.disabled || saving}
            invalid={err}
            className={f.uppercase ? 'uppercase placeholder:normal-case' : numeric ? 'tabular-nums' : undefined}
            onChange={(e) => setValue(f.name, f.uppercase ? e.target.value.toUpperCase() : e.target.value)}
            onBlur={() => onBlur(f.name)}
          />
        )
      }
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      icon={icon}
      size={size}
      dismissible={!saving}
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault()
          void submit()
        }
      }}
      footer={
        <>
          <span className="mr-auto hidden items-center gap-1 text-xs text-subtle md:inline-flex">
            <kbd className="kbd">Ctrl</kbd>+<kbd className="kbd">Enter</kbd> para salvar
          </span>
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={saving}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id={formId} ref={formRef} onSubmit={submit} noValidate>
        {apiError && (
          <div
            key={apiError}
            ref={apiErrorRef}
            role="alert"
            className="mb-5 flex animate-shake items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-ink"
          >
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden />
            <div className="min-w-0">
              <p className="font-semibold">Não foi possível salvar</p>
              <p className="mt-0.5 break-words">{apiError}</p>
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
          {fields.map((f) => {
            const span = f.colSpan ?? (f.type === 'textarea' ? 2 : 1)
            const len = typeof values[f.name] === 'string' ? values[f.name].length : 0
            return (
              <Field
                key={f.name}
                label={f.label}
                required={f.required}
                help={f.help}
                error={touched[f.name] || errors[f.name] ? errors[f.name] : null}
                hint={f.maxLength && (f.type === 'textarea' || len > f.maxLength * 0.8) ? `${len}/${f.maxLength}` : undefined}
                className={span === 2 ? 'sm:col-span-2' : undefined}
              >
                {renderControl(f)}
              </Field>
            )
          })}
        </div>
      </form>
    </Modal>
  )
}
