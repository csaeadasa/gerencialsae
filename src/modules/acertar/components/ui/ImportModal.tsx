import { useId, useMemo, useState, type DragEvent, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  RefreshCw,
  TriangleAlert,
  Upload,
  X,
} from 'lucide-react'
import { ApiError, type ImportErro, type ImportModo, type ImportResult } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtInt, pluralize } from '../../lib/format'
import {
  MAX_IMPORT_ROWS,
  autoMap,
  buildPreview,
  describeColumn,
  downloadTemplate,
  parseDelimitedText,
  readTableFromFile,
  splitSheet,
  toImportPayload,
  type ImportColumn,
  type ParsedSheet,
  type PreviewRow,
  type RawTable,
} from '../../lib/importer'
import { errorMessage } from '../../lib/useFetch'
import { Badge } from './Badge'
import { Button } from './Button'
import { CountUp } from './CountUp'
import { Select, Textarea } from './Input'
import { Spinner } from './Loading'
import { Modal } from './Modal'
import { SegmentedControl } from './SegmentedControl'
import { Switch } from './Switch'
import { TONE_SOFT, type Tone } from './tones'

export type { ImportColumn, ImportParse } from '../../lib/importer'

export interface ImportModalProps {
  open: boolean
  onClose: () => void
  title: string
  /** Nome do que é importado, no plural (ex.: "solicitações"). */
  entityLabel: string
  columns: ImportColumn[]
  /** Colunas que identificam o registro (detecta duplicadas no arquivo). */
  keyColumns: string[]
  /** Nome do arquivo de modelo (sem extensão). */
  templateName: string
  onImport: (rows: Record<string, unknown>[], modo: ImportModo) => Promise<ImportResult>
  /** Chamado após importar com sucesso (recarregue os dados aqui). */
  onDone?: (r: ImportResult) => void
  description?: ReactNode
}

const STEPS = ['Origem', 'Colunas', 'Revisão', 'Resultado']
const PREVIEW_LIMIT = 300

const MODOS: { value: ImportModo; label: string; desc: string }[] = [
  {
    value: 'upsert',
    label: 'Inserir novos e atualizar existentes',
    desc: 'Registros com a mesma chave são atualizados — só nas colunas mapeadas.',
  },
  { value: 'inserir', label: 'Somente inserir novos', desc: 'Registros que já existem são ignorados.' },
]

export function ImportModal(props: ImportModalProps) {
  // nova sessão a cada abertura → assistente reinicia
  const [session, setSession] = useState(0)
  const [wasOpen, setWasOpen] = useState(props.open)
  if (props.open !== wasOpen) {
    setWasOpen(props.open)
    if (props.open) setSession((s) => s + 1)
  }
  return <ImportModalInner key={session} {...props} />
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="mb-6 flex items-center gap-2" aria-label="Etapas">
      {STEPS.map((s, i) => {
        const done = i < step
        const current = i === step
        return (
          <li key={s} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={current ? 'step' : undefined}>
            <span
              className={cn(
                'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold ring-1 ring-inset transition-all duration-300',
                done && 'bg-primary text-primary-fg ring-primary',
                current && 'bg-primary/10 text-primary-ink ring-2 ring-primary/50',
                !done && !current && 'bg-surface-2 text-subtle ring-border',
              )}
            >
              {done ? <Check size={14} strokeWidth={3} className="animate-pop" aria-hidden /> : i + 1}
            </span>
            <span className={cn('hidden text-[13px] font-medium sm:block', current ? 'text-fg' : 'text-muted')}>{s}</span>
            {i < STEPS.length - 1 && (
              <span className="relative mx-1 h-0.5 min-w-4 flex-1 overflow-hidden rounded-full bg-border">
                <span
                  className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-500 ease-out-expo"
                  style={{ width: done ? '100%' : '0%' }}
                />
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function Stat({ label, value, tone, active, onClick }: { label: string; value: number; tone: Tone; active?: boolean; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-pressed={onClick ? active : undefined}
      className={cn(
        'flex flex-col rounded-xl px-3.5 py-2.5 text-left ring-1 ring-inset transition-shadow',
        TONE_SOFT[tone],
        active && 'ring-2',
        onClick && 'cursor-pointer hover:ring-2',
      )}
    >
      <span className="text-xs font-medium opacity-90">{label}</span>
      <span className="mt-0.5 text-xl font-semibold tabular-nums text-fg">
        <CountUp value={value} duration={600} />
      </span>
    </Comp>
  )
}

function displayValue(v: unknown): ReactNode {
  if (v === null || v === undefined || v === '') return <span className="text-subtle">—</span>
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não'
  if (typeof v === 'number') return <span className="tabular-nums">{v.toLocaleString('pt-BR')}</span>
  return String(v)
}

function ImportModalInner({
  open,
  onClose,
  title,
  entityLabel,
  columns,
  keyColumns,
  templateName,
  onImport,
  onDone,
  description,
}: ImportModalProps) {
  const inputId = useId()
  const [step, setStep] = useState(0)
  const [source, setSource] = useState<'arquivo' | 'colar'>('arquivo')
  const [fileName, setFileName] = useState<string | null>(null)
  const [pasted, setPasted] = useState('')
  const [parsing, setParsing] = useState(false)
  const [readError, setReadError] = useState<string | null>(null)
  const [drag, setDrag] = useState(false)
  const [sheet, setSheet] = useState<ParsedSheet | null>(null)
  const [mapping, setMapping] = useState<(string | null)[]>([])
  const [auto, setAuto] = useState<boolean[]>([])
  const [onlyErrors, setOnlyErrors] = useState(false)
  const [modo, setModo] = useState<ImportModo>('upsert')
  const [ignoreErrors, setIgnoreErrors] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const [serverErrors, setServerErrors] = useState<ImportErro[] | null>(null)
  const [serverMessage, setServerMessage] = useState<string | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const colByKey = useMemo(() => new Map(columns.map((c) => [c.key, c])), [columns])
  const keySet = useMemo(() => new Set(keyColumns), [keyColumns])

  const preview = useMemo(
    () => (sheet ? buildPreview(sheet, mapping, columns, keyColumns) : []),
    [sheet, mapping, columns, keyColumns],
  )
  const serverByLinha = useMemo(() => {
    const m = new Map<number, string[]>()
    for (const e of serverErrors ?? []) m.set(e.linha, [...(m.get(e.linha) ?? []), e.mensagem])
    return m
  }, [serverErrors])

  // linha OK = válida no cliente e não recusada pelo servidor (422 anterior)
  const isOk = (r: PreviewRow) => r.valid && !serverByLinha.has(r.linha)
  const total = preview.length
  const clientInvalid = preview.filter((r) => !r.valid).length
  const invalid = preview.filter((r) => !isOk(r)).length
  const valid = total - invalid
  const dups = preview.filter((r) => r.duplicate).length
  const mappedCols = columns.filter((c) => mapping.includes(c.key))
  const missingKeys = keyColumns.filter((k) => !mapping.includes(k))
  const missingRequired = columns.filter((c) => c.required && !keySet.has(c.key) && !mapping.includes(c.key))
  // sem "ignorar", erros do cliente bloqueiam; recusas do servidor não (dá para tentar de novo após cadastrar o que faltava)
  const toSend = ignoreErrors ? valid : clientInvalid ? 0 : total

  // -------------------------------------------------------------- leitura
  const loadTable = (table: RawTable, name: string | null) => {
    const sh = splitSheet(table)
    if (!sh.headers.length) return setReadError('O conteúdo está vazio.')
    if (!sh.rows.length) return setReadError('Nenhuma linha de dados encontrada abaixo do cabeçalho.')
    if (sh.rows.length > MAX_IMPORT_ROWS) {
      return setReadError(
        `São ${fmtInt(sh.rows.length)} linhas; o máximo por importação é ${fmtInt(MAX_IMPORT_ROWS)}. Divida o arquivo em partes.`,
      )
    }
    const m = autoMap(sh.headers, columns)
    setReadError(null)
    setFileName(name)
    setSheet(sh)
    setMapping(m)
    setAuto(m.map(Boolean))
    setServerErrors(null)
    setOnlyErrors(false)
    setStep(1)
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setParsing(true)
    setReadError(null)
    try {
      loadTable(await readTableFromFile(file), file.name)
    } catch (e) {
      setReadError(errorMessage(e))
    } finally {
      setParsing(false)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    void onFile(e.dataTransfer.files?.[0])
  }

  const fromPaste = () => {
    if (!pasted.trim()) return
    loadTable(parseDelimitedText(pasted), null)
  }

  const setMap = (idx: number, key: string | null) => {
    setMapping((m) => m.map((k, i) => (i === idx ? key : key && k === key ? null : k)))
    setAuto((a) => a.map((v, i) => (i === idx ? false : v)))
    setServerErrors(null)
  }

  // -------------------------------------------------------------- envio
  const send = async () => {
    const rows = ignoreErrors ? preview.filter(isOk) : preview
    if (!rows.length || rows.some((r) => !r.valid)) return
    setSending(true)
    setSendError(null)
    setServerErrors(null)
    setServerMessage(null)
    try {
      const r = await onImport(toImportPayload(rows), modo)
      setResult(r)
      setStep(3)
      onDone?.(r)
    } catch (e) {
      if (e instanceof ApiError && e.status === 422 && Array.isArray(e.data?.erros)) {
        setServerErrors(e.data.erros as ImportErro[])
        setServerMessage(e.message)
        setResult(null)
        setStep(3)
      } else {
        setSendError(errorMessage(e))
      }
    } finally {
      setSending(false)
    }
  }

  const restart = () => {
    setStep(0)
    setSheet(null)
    setFileName(null)
    setPasted('')
    setResult(null)
    setServerErrors(null)
    setServerMessage(null)
    setSendError(null)
    setIgnoreErrors(false)
  }

  // -------------------------------------------------------------- etapas
  let body: ReactNode
  let footer: ReactNode

  if (step === 0) {
    body = (
      <div className="space-y-5">
        <SegmentedControl<'arquivo' | 'colar'>
          aria-label="Origem dos dados"
          value={source}
          onChange={setSource}
          options={[
            { value: 'arquivo', label: 'Arquivo', icon: Upload },
            { value: 'colar', label: 'Colar do Excel', icon: ClipboardPaste },
          ]}
        />

        {source === 'arquivo' ? (
          <label
            htmlFor={inputId}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={cn(
              'group relative flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-10 text-center',
              'transition-[border-color,background-color,transform,translate,scale,rotate] duration-200 focus-within:ring-2 focus-within:ring-primary/40',
              drag ? 'scale-[1.01] border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-surface-2/60',
            )}
          >
            <span
              className={cn(
                'grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/20 transition-transform duration-300 ease-spring',
                drag ? '-translate-y-1 scale-110' : 'group-hover:-translate-y-0.5',
              )}
            >
              {parsing ? <Spinner size={24} /> : <FileSpreadsheet size={26} strokeWidth={1.75} aria-hidden />}
            </span>
            <div>
              <p className="text-sm font-medium text-fg">
                {parsing ? 'Lendo arquivo…' : drag ? 'Solte para carregar' : 'Arraste o arquivo aqui ou '}
                {!parsing && !drag && <span className="text-primary-ink underline-offset-2 group-hover:underline">escolha no computador</span>}
              </p>
              <p className="mt-1 text-xs text-muted">CSV, TSV, TXT ou XLSX · até {fmtInt(MAX_IMPORT_ROWS)} linhas · 1ª linha = cabeçalho</p>
              {fileName && sheet && (
                <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-xs font-medium text-success-ink">
                  <CircleCheck size={13} aria-hidden /> {fileName} · {pluralize(sheet.rows.length, 'linha')}
                </p>
              )}
            </div>
            <input
              id={inputId}
              type="file"
              className="sr-only"
              accept=".csv,.tsv,.txt,.xlsx,.xlsm,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                void onFile(e.target.files?.[0])
                e.target.value = ''
              }}
            />
          </label>
        ) : (
          <div>
            <Textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              minRows={7}
              maxRows={14}
              spellCheck={false}
              aria-label="Dados colados"
              placeholder={'Copie as células no Excel (incluindo a linha de cabeçalho) e cole aqui com Ctrl+V.'}
              className="font-mono text-xs leading-5"
            />
            <p className="mt-1.5 text-xs text-muted">Colunas separadas por tabulação, “;” ou “,” são detectadas automaticamente.</p>
          </div>
        )}

        {readError && (
          <div key={readError} role="alert" className="flex animate-shake items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-ink">
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden />
            {readError}
          </div>
        )}

        <div className="rounded-2xl border border-border bg-surface-2/50 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[13px] font-semibold text-fg">Colunas aceitas</p>
              <p className="text-xs text-muted">
                <span className="text-danger-ink">*</span> obrigatória · os nomes não precisam ser exatos
              </p>
            </div>
            <Button variant="outline" size="sm" icon={Download} onClick={() => downloadTemplate(templateName, columns)}>
              Baixar modelo
            </Button>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {columns.map((c) => {
              const isKey = keySet.has(c.key)
              return (
                <li key={c.key} className="rounded-xl bg-surface px-3 py-2 ring-1 ring-inset ring-border">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-fg">{c.label}</span>
                    {(c.required || isKey) && (
                      <span className="text-danger-ink" aria-label="obrigatória">
                        *
                      </span>
                    )}
                    {isKey && (
                      <Badge tone="primary" className="ml-auto">
                        chave
                      </Badge>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs leading-snug text-muted">{c.help ?? describeColumn(c)}</p>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        {source === 'colar' ? (
          <Button iconRight={ArrowRight} onClick={fromPaste} disabled={!pasted.trim()}>
            Continuar
          </Button>
        ) : (
          sheet && (
            <Button iconRight={ArrowRight} onClick={() => setStep(1)}>
              Continuar
            </Button>
          )
        )}
      </>
    )
  } else if (step === 1 && sheet) {
    const mappedCount = mapping.filter(Boolean).length
    body = (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          {fileName ? <span className="font-medium text-fg">{fileName}</span> : 'Dados colados'} ·{' '}
          {pluralize(sheet.rows.length, 'linha')} · {mappedCount} de {sheet.headers.length} colunas mapeadas. Colunas ignoradas
          não alteram nada.
        </p>
        {missingKeys.length > 0 && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-ink">
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden />
            Mapeie a coluna-chave: {missingKeys.map((k) => colByKey.get(k)?.label ?? k).join(', ')}.
          </div>
        )}
        {missingRequired.length > 0 && missingKeys.length === 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-3 text-sm text-warning-ink">
            <TriangleAlert size={17} className="mt-px shrink-0" aria-hidden />
            Sem a coluna {missingRequired.map((c) => c.label).join(', ')}: registros novos não poderão ser criados (só atualizar
            existentes).
          </div>
        )}
        <div className="overflow-hidden rounded-2xl border border-border">
          <div className="hidden grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] items-center gap-3 border-b border-border bg-surface-2 px-4 py-2 text-xs font-medium text-muted sm:grid">
            <span>Coluna no arquivo</span>
            <span />
            <span>Campo no Acertar</span>
          </div>
          <ul className="divide-y divide-border">
            {sheet.headers.map((h, i) => {
              const samples = sheet.rows
                .map((r) => r.cells[i])
                .filter((v) => v !== null && v !== undefined && String(v).trim() !== '')
                .slice(0, 2)
                .map((v) => (v instanceof Date ? v.toLocaleDateString('pt-BR') : String(v)))
              const key = mapping[i]
              return (
                <li
                  key={i}
                  className="grid animate-fade-in grid-cols-1 items-center gap-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_24px_minmax(0,1fr)] sm:gap-3"
                  style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-fg">{h}</p>
                    <p className="truncate text-xs text-subtle">{samples.length ? samples.join(' · ') : 'sem valores'}</p>
                  </div>
                  <ArrowRight size={16} aria-hidden className={cn('hidden sm:block', key ? 'text-primary' : 'text-subtle')} />
                  <div className="flex items-center gap-2">
                    <Select
                      size="sm"
                      aria-label={`Campo para a coluna ${h}`}
                      value={key ?? ''}
                      onChange={(e) => setMap(i, e.target.value || null)}
                      options={[
                        { value: '', label: '— Ignorar coluna —' },
                        ...columns.map((c) => ({
                          value: c.key,
                          label: `${c.label}${c.required || keySet.has(c.key) ? ' *' : ''}`,
                        })),
                      ]}
                      className="min-w-0 flex-1"
                    />
                    {key && auto[i] && <Badge tone="success">auto</Badge>}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" icon={ArrowLeft} onClick={() => setStep(0)} className="mr-auto">
          Voltar
        </Button>
        <Button iconRight={ArrowRight} onClick={() => setStep(2)} disabled={missingKeys.length > 0 || !mappedCols.length}>
          Revisar dados
        </Button>
      </>
    )
  } else if (step === 2 && sheet) {
    const list = onlyErrors ? preview.filter((r) => !isOk(r)) : preview
    const shown = list.slice(0, PREVIEW_LIMIT)
    body = (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="Linhas" value={total} tone="neutral" active={!onlyErrors} onClick={() => setOnlyErrors(false)} />
          <Stat label="Válidas" value={valid} tone="success" />
          <Stat label="Com erro" value={invalid} tone="danger" active={onlyErrors} onClick={invalid ? () => setOnlyErrors(true) : undefined} />
          <Stat label="Chave repetida" value={dups} tone="warning" />
        </div>

        {serverErrors && serverErrors.length > 0 && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-ink">
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden />
            O servidor recusou {pluralize(serverByLinha.size, 'linha')} ({serverByLinha.size === 1 ? 'marcada' : 'marcadas'} abaixo).
            Corrija e tente de novo, ou ative “Ignorar linhas com erro” para importar só as demais.
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Switch size="sm" checked={onlyErrors} onChange={setOnlyErrors} disabled={!invalid} label="Só linhas com erro" />
          {list.length > PREVIEW_LIMIT && (
            <span className="text-xs text-muted">
              Mostrando {fmtInt(PREVIEW_LIMIT)} de {fmtInt(list.length)}
            </span>
          )}
        </div>

        <div className="max-h-[42vh] overflow-auto rounded-2xl border border-border">
          <table className="w-full border-separate border-spacing-0 text-[13px]">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="border-b border-border bg-surface-2 px-3 py-2 text-left text-xs font-medium text-muted">Linha</th>
                {mappedCols.map((c) => (
                  <th key={c.key} className="whitespace-nowrap border-b border-border bg-surface-2 px-3 py-2 text-left text-xs font-medium text-muted">
                    {c.label}
                  </th>
                ))}
                <th className="min-w-[200px] border-b border-border bg-surface-2 px-3 py-2 text-left text-xs font-medium text-muted">
                  Situação
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const server = serverByLinha.get(r.linha)
                const ok = r.valid && !server
                const msgs = [
                  ...Object.entries(r.errors).map(([k, m]) => `${colByKey.get(k)?.label ?? k}: ${m}`),
                  ...r.rowErrors,
                  ...(server ?? []),
                ]
                return (
                  <tr key={r.linha} className={cn(!ok && (r.duplicate ? 'bg-warning/[0.06]' : 'bg-danger/[0.04]'))}>
                    <td className="border-b border-border/60 px-3 py-2 tabular-nums text-muted">{r.linha}</td>
                    {mappedCols.map((c) => {
                      const err = r.errors[c.key]
                      return (
                        <td
                          key={c.key}
                          title={err}
                          className={cn(
                            'max-w-[260px] border-b border-border/60 px-3 py-2 align-top',
                            err ? 'bg-danger/10 font-medium text-danger-ink' : 'text-fg',
                          )}
                        >
                          <span className="line-clamp-2 break-words">
                            {err && <CircleAlert size={12} className="mr-1 inline -translate-y-px" aria-hidden />}
                            {c.key in r.values ? displayValue(r.values[c.key]) : <span className="text-subtle">(mantém)</span>}
                          </span>
                        </td>
                      )
                    })}
                    <td className="border-b border-border/60 px-3 py-2 align-top">
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-success-ink">
                          <CircleCheck size={13} aria-hidden /> OK
                        </span>
                      ) : (
                        <ul className="space-y-0.5 text-xs text-danger-ink">
                          {msgs.map((m, i) => (
                            <li key={i}>{m}</li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!shown.length && (
                <tr>
                  <td colSpan={mappedCols.length + 2} className="px-3 py-10 text-center text-sm text-muted">
                    Nenhuma linha com erro.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-fg">Como importar</p>
          <div role="radiogroup" aria-label="Modo de importação" className="grid gap-2 sm:grid-cols-2">
            {MODOS.map((m) => {
              const active = modo === m.value
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setModo(m.value)}
                  className={cn(
                    'flex items-start gap-3 rounded-xl border p-3 text-left outline-hidden transition-[border-color,background-color,box-shadow] duration-150',
                    'focus-visible:ring-2 focus-visible:ring-primary/40',
                    active ? 'border-primary/60 bg-primary/5 ring-2 ring-primary/15' : 'border-border hover:border-subtle/60 hover:bg-surface-2/50',
                  )}
                >
                  <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-[1.5px]', active ? 'border-primary' : 'border-subtle')}>
                    {active && <span className="h-2 w-2 animate-pop rounded-full bg-primary" />}
                  </span>
                  <span>
                    <span className="block text-sm font-medium text-fg">{m.label}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{m.desc}</span>
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {invalid > 0 && (
          <div className="rounded-xl border border-border bg-surface-2/50 px-3.5 py-3">
            <Switch
              checked={ignoreErrors}
              onChange={setIgnoreErrors}
              label="Ignorar linhas com erro"
              description={
                valid
                  ? `Importa só ${valid === 1 ? 'a linha válida' : `as ${fmtInt(valid)} linhas válidas`}; ${
                      invalid === 1 ? 'a linha com erro fica' : `as ${fmtInt(invalid)} com erro ficam`
                    } de fora.`
                  : 'Nenhuma linha válida para importar.'
              }
            />
          </div>
        )}

        {sendError && (
          <div key={sendError} role="alert" className="flex animate-shake items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-3 text-sm text-danger-ink">
            <CircleAlert size={17} className="mt-px shrink-0" aria-hidden />
            {sendError}
          </div>
        )}
      </div>
    )
    footer = (
      <>
        <Button variant="ghost" icon={ArrowLeft} onClick={() => setStep(1)} disabled={sending} className="mr-auto">
          Voltar
        </Button>
        {clientInvalid > 0 && !ignoreErrors && (
          <span className="hidden text-xs text-danger-ink sm:inline">Corrija ou ignore as linhas com erro</span>
        )}
        <Button icon={Upload} onClick={() => void send()} loading={sending} disabled={!toSend}>
          {sending ? 'Importando…' : `Importar ${pluralize(toSend, 'linha')}`}
        </Button>
      </>
    )
  } else {
    // resultado
    const failed = !result
    body = failed ? (
      <div className="py-2">
        <div className="flex flex-col items-center text-center">
          <span className="grid h-16 w-16 animate-pop place-items-center rounded-full bg-danger/10 text-danger-ink ring-8 ring-danger/5">
            <X size={30} strokeWidth={2.5} aria-hidden />
          </span>
          <h3 className="mt-4 text-lg font-semibold text-fg">Nada foi importado</h3>
          <p className="mt-1 max-w-md text-sm text-muted">{serverMessage ?? 'O servidor recusou a importação.'}</p>
        </div>
        <ul className="mt-5 max-h-[38vh] divide-y divide-border overflow-auto rounded-2xl border border-border">
          {(serverErrors ?? []).map((e, i) => (
            <li key={i} className="flex gap-3 px-4 py-2.5 text-sm">
              <span className="w-16 shrink-0 font-medium tabular-nums text-muted">Linha {e.linha}</span>
              <span className="text-fg">{e.mensagem}</span>
            </li>
          ))}
        </ul>
      </div>
    ) : (
      <div className="flex flex-col items-center py-4 text-center">
        <span className="relative grid h-16 w-16 animate-pop place-items-center rounded-full bg-success/10 text-success-ink ring-8 ring-success/5">
          <Check size={32} strokeWidth={2.5} aria-hidden />
        </span>
        <h3 className="mt-4 text-lg font-semibold text-fg">Importação concluída</h3>
        <p className="mt-1 text-sm text-muted">Os dados de {entityLabel} já foram atualizados.</p>
        <div className="mt-6 grid w-full max-w-lg grid-cols-3 gap-3">
          <Stat label="Inseridos" value={result.inseridos} tone="success" />
          <Stat label="Atualizados" value={result.atualizados} tone="primary" />
          <Stat label="Ignorados" value={result.ignorados} tone="neutral" />
        </div>
        {(result.erros?.length ?? 0) > 0 && (
          <ul className="mt-5 w-full max-w-lg divide-y divide-border rounded-2xl border border-border text-left">
            {result.erros.map((e, i) => (
              <li key={i} className="flex gap-3 px-4 py-2 text-sm">
                <span className="w-16 shrink-0 tabular-nums text-muted">Linha {e.linha}</span>
                <span>{e.mensagem}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    )
    footer = failed ? (
      <>
        <Button variant="ghost" onClick={onClose} className="mr-auto">
          Fechar
        </Button>
        <Button
          variant="outline"
          icon={ArrowLeft}
          onClick={() => {
            setOnlyErrors(true)
            setStep(2)
          }}
        >
          Voltar e revisar
        </Button>
      </>
    ) : (
      <>
        <Button variant="ghost" icon={RefreshCw} onClick={restart} className="mr-auto">
          Importar outro arquivo
        </Button>
        <Button icon={Check} onClick={onClose}>
          Concluir
        </Button>
      </>
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description ?? `Adicione ou atualize ${entityLabel} em lote a partir de uma planilha.`}
      icon={Upload}
      size="xl"
      dismissible={!sending}
      footer={footer}
    >
      <Stepper step={step} />
      <div key={step} className="animate-fade-up">
        {body}
      </div>
    </Modal>
  )
}
