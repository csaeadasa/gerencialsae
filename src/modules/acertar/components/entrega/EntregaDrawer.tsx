import type { ReactNode } from 'react'
import {
  ChevronDown,
  ChevronUp,
  CircleDashed,
  Download,
  ExternalLink,
  File as FileIcon,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Pencil,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { api, anexoUrl, type Anexo, type StatusEntrega } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtBytes } from '../../lib/format'
import { useFetch } from '../../lib/useFetch'
import { Badge, BoolBadge, Button, Drawer, ErrorState, IconButton, Skeleton, StatusSelect, TONE_SOFT, type Tone } from '../ui'
import type { EntregaConfig, EntregaRow, GrupoOption } from './types'

interface Props<R extends EntregaRow> {
  config: EntregaConfig<R>
  row: R | null
  open: boolean
  grupo: GrupoOption | null
  /** Muda quando os anexos são alterados (recarrega a lista). */
  anexosVersion: number
  posicao: { index: number; total: number }
  onPrev?: () => void
  onNext?: () => void
  onClose: () => void
  onEdit: (row: R) => void
  onDelete: (row: R) => void
  onStatus: (row: R, status: StatusEntrega) => Promise<unknown>
  onAnexos: (row: R) => void
}

function tipoArquivo(a: Anexo): { icon: LucideIcon; tone: Tone } {
  const nome = a.nome_original.toLowerCase()
  const mime = a.mime_type ?? ''
  if (mime.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg|bmp|tiff?)$/.test(nome)) return { icon: FileImage, tone: 'accent' }
  if (mime === 'application/pdf' || nome.endsWith('.pdf')) return { icon: FileText, tone: 'danger' }
  if (/\.(xlsx?|xlsm|csv|ods)$/.test(nome)) return { icon: FileSpreadsheet, tone: 'success' }
  if (/\.(docx?|odt|rtf|txt|md)$/.test(nome)) return { icon: FileText, tone: 'primary' }
  return { icon: FileIcon, tone: 'neutral' }
}

function Secao({ title, actions, children }: { title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-subtle">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface px-3.5 py-2.5">
      <dt className="text-xs font-medium text-muted">{label}</dt>
      <dd className="mt-1 min-w-0 text-sm text-fg">{children}</dd>
    </div>
  )
}

/** Detalhes completos de uma solicitação/evidência, com anexos e ações. */
export function EntregaDrawer<R extends EntregaRow>({
  config,
  row,
  open,
  grupo,
  anexosVersion,
  posicao,
  onPrev,
  onNext,
  onClose,
  onEdit,
  onDelete,
  onStatus,
  onAnexos,
}: Props<R>) {
  const id = row?.id ?? null
  const anexos = useFetch<Anexo[]>(
    () => (id ? api.anexos(config.anexoTipo, id) : Promise.resolve([])),
    [id, row?.anexos, anexosVersion, config.anexoTipo],
  )

  const codigo = row ? config.codigo(row) : ''
  const grupoNome = row ? config.grupoNome(row) : null
  const grupoDesc = row ? config.grupoDescricao?.(row) : null

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={600}
      icon={config.icon}
      title={
        <span className="flex items-center gap-2">
          <span className="tabular-nums">{codigo}</span>
          <span className="font-normal text-subtle">·</span>
          <span className="truncate font-medium text-muted">{config.textoLabel}</span>
        </span>
      }
      description={row ? `Atualizado em ${row.atualizado_em}` : undefined}
      footer={
        row && (
          <>
            <Button
              variant="ghost"
              icon={Trash2}
              onClick={() => onDelete(row)}
              className="mr-auto text-danger-ink hover:bg-danger/10 hover:text-danger-ink"
            >
              Excluir
            </Button>
            <Button variant="outline" icon={Paperclip} onClick={() => onAnexos(row)}>
              Anexos
            </Button>
            <Button icon={Pencil} onClick={() => onEdit(row)}>
              Editar
            </Button>
          </>
        )
      }
    >
      {row && (
        <div key={row.id} className="animate-fade-in space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusSelect size="md" value={row.status} onChange={(s) => onStatus(row, s)} />
            {row.inexistente && (
              <Badge tone="neutral" icon={CircleDashed} size="md">
                Inexistente
              </Badge>
            )}
            {posicao.index >= 0 && posicao.total > 1 && (
              <div className="ml-auto flex items-center gap-1">
                <IconButton icon={ChevronUp} label={`${config.codigoLabel} anterior`} size="sm" disabled={!onPrev} onClick={onPrev} />
                <span className="min-w-[4.5rem] text-center text-xs tabular-nums text-muted">
                  {posicao.index + 1} de {posicao.total}
                </span>
                <IconButton icon={ChevronDown} label={`Próximo ${config.codigoLabel}`} size="sm" disabled={!onNext} onClick={onNext} />
              </div>
            )}
          </div>

          <dl className="grid grid-cols-2 gap-2.5">
            <Info label={config.grupo.label}>
              {grupoNome ? (
                <span className="block min-w-0">
                  <span className="block truncate font-medium">{grupoNome}</span>
                  {grupoDesc && <span className="mt-0.5 block text-xs leading-snug text-muted">{grupoDesc}</span>}
                  {grupo?.hint && <span className="mt-0.5 block text-xs text-subtle">Grupo {grupo.hint}</span>}
                </span>
              ) : (
                <span className="text-subtle">Não informado</span>
              )}
            </Info>
            <Info label="Inexistente?">
              <BoolBadge value={row.inexistente} />
            </Info>
          </dl>

          <Secao title={config.textoLabel}>
            <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-fg">{config.texto(row)}</p>
          </Secao>

          <Secao title="Observação">
            {row.observacao ? (
              <p className="whitespace-pre-line break-words rounded-xl border border-border bg-surface-2/60 px-3.5 py-3 text-sm leading-relaxed text-fg">
                {row.observacao}
              </p>
            ) : (
              <p className="text-sm text-subtle">Sem observação.</p>
            )}
          </Secao>

          <Secao
            title={`Anexos (${row.anexos})`}
            actions={
              <Button variant="ghost" size="sm" icon={Paperclip} onClick={() => onAnexos(row)}>
                Gerenciar
              </Button>
            }
          >
            {anexos.loading ? (
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <Skeleton key={i} className="h-14 rounded-xl" />
                ))}
              </div>
            ) : anexos.error ? (
              <ErrorState message={anexos.error} onRetry={() => void anexos.reload()} compact />
            ) : !anexos.data?.length ? (
              <button
                type="button"
                onClick={() => onAnexos(row)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted outline-hidden transition-colors hover:border-primary/50 hover:bg-surface-2/60 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Paperclip size={16} aria-hidden />
                Nenhum arquivo — anexar documentos
              </button>
            ) : (
              <ul className="space-y-1.5">
                {anexos.data.map((a, i) => {
                  const t = tipoArquivo(a)
                  return (
                    <li
                      key={a.id}
                      className="flex animate-fade-up items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
                      style={{ animationDelay: `${Math.min(i * 30, 240)}ms` }}
                    >
                      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset', TONE_SOFT[t.tone])}>
                        <t.icon size={17} strokeWidth={1.9} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <a
                          href={anexoUrl(a)}
                          target="_blank"
                          rel="noreferrer"
                          title={a.nome_original}
                          className="block truncate text-sm font-medium text-fg outline-hidden hover:text-primary-ink hover:underline focus-visible:underline"
                        >
                          {a.nome_original}
                        </a>
                        <p className="mt-0.5 text-xs text-muted">
                          {fmtBytes(a.tamanho_bytes)} · {a.enviado_em}
                        </p>
                      </div>
                      <a
                        href={anexoUrl(a)}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Abrir ${a.nome_original}`}
                        title="Abrir"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted outline-hidden transition-colors hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/45"
                      >
                        <ExternalLink size={16} aria-hidden />
                      </a>
                      <a
                        href={anexoUrl(a)}
                        download={a.nome_original}
                        aria-label={`Baixar ${a.nome_original}`}
                        title="Baixar"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted outline-hidden transition-colors hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/45"
                      >
                        <Download size={16} aria-hidden />
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </Secao>
        </div>
      )}
    </Drawer>
  )
}
