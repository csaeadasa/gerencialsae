import { useId, useState, type DragEvent } from 'react'
import {
  CloudUpload,
  ExternalLink,
  File as FileIcon,
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  Trash2,
  type LucideIcon,
} from 'lucide-react'
import { api, anexoUrl, type Anexo, type AnexoTipo } from '../lib/api'
import { cn } from '../lib/cn'
import { fmtBytes, pluralize } from '../lib/format'
import { errorMessage, useFetch } from '../lib/useFetch'
import { Badge, Button, EmptyState, ErrorState, IconButton, Modal, Skeleton, Spinner, useConfirm, useToast } from './ui'
import { TONE_SOFT, type Tone } from './ui/tones'

interface Props {
  tipo: AnexoTipo
  id: number
  titulo: string
  onClose: () => void
  /** Chamado após enviar/remover (ex.: recarregar contadores). */
  onChange?: () => void
}

const MAX_FILES = 20
const MAX_BYTES = 4 * 1024 * 1024 // limite da Vercel por requisição (4,5 MB)

function fileKind(a: { nome_original: string; mime_type?: string | null }): { icon: LucideIcon; tone: Tone; ext: string } {
  const ext = (a.nome_original.includes('.') ? a.nome_original.split('.').pop() ?? '' : '').toLowerCase()
  const mime = a.mime_type ?? ''
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'tif', 'tiff'].includes(ext))
    return { icon: FileImage, tone: 'accent', ext }
  if (ext === 'pdf' || mime === 'application/pdf') return { icon: FileText, tone: 'danger', ext }
  if (['xls', 'xlsx', 'xlsm', 'csv', 'ods'].includes(ext)) return { icon: FileSpreadsheet, tone: 'success', ext }
  if (['doc', 'docx', 'odt', 'rtf', 'txt', 'md'].includes(ext)) return { icon: FileText, tone: 'primary', ext }
  if (['zip', 'rar', '7z', 'gz', 'tar'].includes(ext)) return { icon: FileArchive, tone: 'warning', ext }
  return { icon: FileIcon, tone: 'neutral', ext }
}

/** Anexos de uma solicitação/evidência/auditoria (renderize condicionalmente). */
export default function AnexosModal({ tipo, id, titulo, onClose, onChange }: Props) {
  const toast = useToast()
  const confirm = useConfirm()
  const inputId = useId()
  const [open, setOpen] = useState(true)
  const { data, loading, error, reload, setData } = useFetch<Anexo[]>(() => api.anexos(tipo, id), [tipo, id])
  const [uploading, setUploading] = useState<File[] | null>(null)
  const [drag, setDrag] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)
  const [fresh, setFresh] = useState<Set<number>>(() => new Set())

  // fecha com animação e só então avisa o pai
  const close = () => {
    setOpen(false)
    setTimeout(onClose, 180)
  }

  const enviar = async (files: FileList | File[] | null | undefined) => {
    const list = Array.from(files ?? [])
    if (!list.length || uploading) return
    if (list.length > MAX_FILES) {
      toast.error(`Envie no máximo ${MAX_FILES} arquivos por vez`)
      return
    }
    const big = list.find((f) => f.size > MAX_BYTES)
    if (big) {
      toast.error('Arquivo acima de 4 MB', { description: big.name })
      return
    }
    setUploading(list)
    try {
      const novos = await api.uploadAnexos(tipo, id, list)
      setFresh(new Set(novos.map((a) => a.id)))
      await reload()
      onChange?.()
      toast.success(pluralize(novos.length, 'arquivo enviado', 'arquivos enviados'))
    } catch (e) {
      toast.error('Falha no envio', { description: errorMessage(e) })
    } finally {
      setUploading(null)
    }
  }

  const remover = async (a: Anexo) => {
    const ok = await confirm({
      title: 'Remover anexo?',
      description: `“${a.nome_original}” será excluído definitivamente.`,
      confirmLabel: 'Remover',
    })
    if (!ok) return
    setRemoving(a.id)
    try {
      await api.excluirAnexo(a.id)
      setData((d) => (d ? d.filter((x) => x.id !== a.id) : d))
      onChange?.()
      toast.success('Anexo removido')
    } catch (e) {
      toast.error('Não foi possível remover', { description: errorMessage(e) })
    } finally {
      setRemoving(null)
    }
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    void enviar(e.dataTransfer.files)
  }

  const count = data?.length ?? 0

  return (
    <Modal
      open={open}
      onClose={close}
      size="lg"
      icon={Paperclip}
      title={
        <span className="flex items-center gap-2">
          Anexos
          {!loading && <Badge tone={count ? 'primary' : 'neutral'}>{count}</Badge>}
        </span>
      }
      description={titulo}
      footer={
        <>
          <span className="mr-auto text-xs text-muted">Até {MAX_FILES} arquivos por envio · 4 MB cada</span>
          <Button variant="outline" onClick={close}>
            Fechar
          </Button>
        </>
      }
    >
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        className={cn(
          'group mb-5 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-8 text-center',
          'transition-[border-color,background-color,transform,translate,scale,rotate] duration-200 focus-within:ring-2 focus-within:ring-primary/40',
          drag ? 'scale-[1.01] border-primary bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-surface-2/60',
          uploading && 'pointer-events-none opacity-70',
        )}
      >
        <span
          className={cn(
            'grid h-12 w-12 place-items-center rounded-2xl bg-primary/10 text-primary-ink ring-1 ring-inset ring-primary/20 transition-transform duration-300 ease-spring',
            drag ? '-translate-y-1 scale-110' : 'group-hover:-translate-y-0.5',
          )}
        >
          <CloudUpload size={24} strokeWidth={1.75} aria-hidden className={drag ? 'animate-float' : undefined} />
        </span>
        <div>
          <p className="text-sm font-medium text-fg">
            {drag ? 'Solte para enviar' : 'Arraste arquivos aqui ou '}
            {!drag && <span className="text-primary-ink underline-offset-2 group-hover:underline">escolha no computador</span>}
          </p>
          <p className="mt-1 text-xs text-muted">PDF, imagens, planilhas, documentos…</p>
        </div>
        <input
          id={inputId}
          type="file"
          multiple
          className="sr-only"
          disabled={!!uploading}
          onChange={(e) => {
            void enviar(e.target.files)
            e.target.value = ''
          }}
        />
      </label>

      {uploading && (
        <ul className="mb-4 space-y-2" aria-live="polite">
          {uploading.map((f, i) => {
            const k = fileKind({ nome_original: f.name, mime_type: f.type })
            return (
              <li
                key={`${f.name}-${i}`}
                className="flex animate-fade-up items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5"
                style={{ animationDelay: `${i * 40}ms` }}
              >
                <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset', TONE_SOFT[k.tone])}>
                  <k.icon size={17} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-fg">{f.name}</p>
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border/60">
                    <div className="h-full w-2/5 animate-indeterminate rounded-full bg-primary" />
                  </div>
                </div>
                <span className="shrink-0 text-xs tabular-nums text-muted">{fmtBytes(f.size)}</span>
                <Spinner size={15} className="text-primary" />
              </li>
            )
          })}
        </ul>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={() => void reload()} compact />
      ) : !count ? (
        !uploading && (
          <EmptyState icon={Paperclip} compact title="Nenhum arquivo anexado" description="Os arquivos enviados aparecem aqui." />
        )
      ) : (
        <ul className="-mx-1 space-y-1">
          {data!.map((a, i) => {
            const k = fileKind(a)
            const isFresh = fresh.has(a.id)
            return (
              <li
                key={a.id}
                className={cn(
                  'group flex animate-fade-up items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface-2/70',
                  isFresh && 'bg-success/5 ring-1 ring-inset ring-success/20',
                  removing === a.id && 'opacity-50',
                )}
                style={{ animationDelay: `${Math.min(i * 30, 240)}ms` }}
              >
                <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset', TONE_SOFT[k.tone])}>
                  <k.icon size={18} strokeWidth={1.9} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <a
                    href={anexoUrl(a)}
                    target="_blank"
                    rel="noreferrer"
                    className="block truncate text-sm font-medium text-fg outline-hidden hover:text-primary-ink hover:underline focus-visible:underline"
                    title={a.nome_original}
                  >
                    {a.nome_original}
                  </a>
                  <p className="mt-0.5 text-xs text-muted">
                    {k.ext && <span className="font-medium uppercase">{k.ext} · </span>}
                    {fmtBytes(a.tamanho_bytes)} · {a.enviado_em}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-70 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <a
                    href={anexoUrl(a)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Abrir ${a.nome_original}`}
                    title="Abrir"
                    className="grid h-8 w-8 place-items-center rounded-lg text-muted outline-hidden transition-colors hover:bg-surface-2 hover:text-fg focus-visible:ring-2 focus-visible:ring-primary/45"
                  >
                    <ExternalLink size={16} aria-hidden />
                  </a>
                  <IconButton
                    icon={Trash2}
                    label={`Remover ${a.nome_original}`}
                    title="Remover"
                    size="sm"
                    loading={removing === a.id}
                    onClick={() => void remover(a)}
                    className="hover:bg-danger/10 hover:text-danger-ink"
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Modal>
  )
}
