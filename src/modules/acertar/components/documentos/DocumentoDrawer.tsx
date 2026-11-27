import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChartLine, ChevronLeft, ChevronRight, Download, ExternalLink, FolderArchive, Sheet } from 'lucide-react'
import { api, type Celula, type Documento, type DocumentoDetalhe, type PlanilhaAba } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtBytes, fmtDec, fmtInt, pluralize } from '../../lib/format'
import { MESES_CURTOS } from '../../lib/series'
import { useDebounced } from '../../lib/useDebounced'
import { errorMessage, useFetch } from '../../lib/useFetch'
import { Badge, Button, Drawer, EmptyState, ErrorState, IconButton, SearchInput, Skeleton, Tabs, TONE_SOFT, useToast } from '../ui'
import { TIPO_INFO, abrirDocumento, nomePasta, tipoDocumento } from './arquivo'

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

/** Detalhes de um documento do acervo: cópias encontradas, planilha, séries, texto e download. */
export function DocumentoDrawer({ doc, onClose }: { doc: Documento | null; onClose: () => void }) {
  const toast = useToast()
  const id = doc?.id ?? null
  const det = useFetch<DocumentoDetalhe | null>(() => (id ? api.documento(id) : Promise.resolve(null)), [id])
  const [aba, setAba] = useState<PlanilhaAba | null>(null)
  const [baixando, setBaixando] = useState<{ modo: 'abrir' | 'baixar'; feitas: number; total: number } | null>(null)
  const [imagem, setImagem] = useState<string | null>(null)

  // volta para os detalhes ao trocar de documento
  const [docAnterior, setDocAnterior] = useState(id)
  if (docAnterior !== id) {
    setDocAnterior(id)
    setAba(null)
    setImagem(null)
  }

  const d = det.data && det.data.id === id ? det.data : null
  const tipo = doc ? tipoDocumento(doc) : 'outro'
  const info = TIPO_INFO[tipo]

  // pré-visualização das imagens (são pequenas)
  useEffect(() => {
    if (!doc || tipo !== 'imagem') return
    let url: string | null = null
    let vivo = true
    api
      .baixarDocumento(doc.id)
      .then((b) => {
        if (!vivo) return
        url = URL.createObjectURL(b)
        setImagem(url)
      })
      .catch(() => {})
    return () => {
      vivo = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [doc, tipo])

  const baixar = async (modo: 'abrir' | 'baixar') => {
    if (!doc || baixando) return
    setBaixando({ modo, feitas: 0, total: d?.partes ?? 1 })
    try {
      await abrirDocumento(doc, modo, (feitas, total) => setBaixando({ modo, feitas, total }))
    } catch (e) {
      toast.error('Não foi possível obter o arquivo', { description: errorMessage(e) })
    } finally {
      setBaixando(null)
    }
  }
  const progresso = baixando && baixando.total > 1 ? ` ${Math.round((baixando.feitas / baixando.total) * 100)}%` : ''
  const visualizavel = tipo === 'pdf' || tipo === 'imagem'

  return (
    <Drawer
      open={!!doc}
      onClose={onClose}
      width={aba ? 'min(1180px, 100vw)' : 640}
      icon={info.icon}
      title={<span className="break-words">{doc?.nome}</span>}
      description={doc?.categoria}
      footer={
        doc && (
          <>
            {visualizavel && (
              <Button
                variant="outline"
                icon={ExternalLink}
                loading={baixando?.modo === 'abrir'}
                disabled={!!baixando}
                onClick={() => void baixar('abrir')}
              >
                Abrir{baixando?.modo === 'abrir' ? progresso : ''}
              </Button>
            )}
            <Button icon={Download} loading={baixando?.modo === 'baixar'} disabled={!!baixando} onClick={() => void baixar('baixar')}>
              Baixar{baixando?.modo === 'baixar' ? progresso : ''}
            </Button>
          </>
        )
      }
    >
      {doc && aba ? (
        <PlanilhaViewer key={aba.id} abas={d?.abas_lista ?? [aba]} aba={aba} onAba={setAba} onVoltar={() => setAba(null)} />
      ) : (
        doc && (
          <div key={doc.id} className="animate-fade-in space-y-6">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={info.tone} icon={info.icon} size="md">
                {doc.extensao.toUpperCase()}
              </Badge>
              {doc.processo && <Badge size="md">{doc.processo}</Badge>}
              {doc.anos.map((a) => (
                <Badge key={a} tone="primary" size="md">
                  {doc.mes ? `${MESES_CURTOS[doc.mes - 1]}/${a}` : a}
                </Badge>
              ))}
              {doc.indicadores.map((s) => (
                <Badge key={s} tone="info" size="md">
                  {s}
                </Badge>
              ))}
            </div>

            {imagem && (
              <button
                type="button"
                onClick={() => void baixar('abrir')}
                className="block w-full overflow-hidden rounded-xl border border-border bg-surface-2 outline-hidden focus-visible:ring-2 focus-visible:ring-primary/45"
                title="Abrir imagem"
              >
                <img src={imagem} alt={doc.nome} className="max-h-80 w-full object-contain" />
              </button>
            )}

            <dl className="grid gap-2.5 sm:grid-cols-2">
              <Info label="Tamanho">
                {fmtBytes(doc.tamanho_bytes)}
                {d && d.armazenado_bytes < doc.tamanho_bytes * 0.95 && (
                  <span className="text-muted"> · {fmtBytes(d.armazenado_bytes)} guardados</span>
                )}
              </Info>
              <Info label={doc.paginas ? 'Páginas' : doc.abas ? 'Abas da planilha' : 'Tipo'}>
                {doc.paginas ? fmtInt(doc.paginas) : doc.abas ? fmtInt(doc.abas) : info.label}
              </Info>
              <Info label="Cópias encontradas nas pastas">{pluralize(doc.copias, 'arquivo')} → 1 documento</Info>
              <Info label="Importado em">{d ? d.importado_em : <Skeleton className="h-4 w-28" />}</Info>
            </dl>

            {det.error && !d ? (
              <ErrorState message={det.error} onRetry={() => void det.reload()} compact />
            ) : !d ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-10" />
                ))}
              </div>
            ) : (
              <>
                {d.abas_lista.length > 0 && (
                  <Secao title={`Planilha · ${pluralize(d.abas_lista.length, 'aba')}`}>
                    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                      {d.abas_lista.map((a) => (
                        <li key={a.id}>
                          <button
                            type="button"
                            onClick={() => setAba(a)}
                            className="flex w-full items-center gap-3 px-3.5 py-2.5 text-left text-sm outline-hidden transition-colors hover:bg-surface-2/70 focus-visible:bg-surface-2"
                          >
                            <Sheet size={16} aria-hidden className="shrink-0 text-success-ink" />
                            <span className="min-w-0 flex-1 truncate font-medium text-fg">{a.nome}</span>
                            <span className="shrink-0 text-xs tabular-nums text-muted">
                              {pluralize(a.linhas, 'linha')} · {pluralize(a.colunas, 'coluna')}
                            </span>
                            <ChevronRight size={15} aria-hidden className="shrink-0 text-subtle" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </Secao>
                )}

                {d.series.length > 0 && (
                  <Secao title="Dados extraídos para os indicadores">
                    <ul className="space-y-1.5">
                      {d.series.map((s) => (
                        <li key={s.codigo}>
                          <Link
                            to={`/indicadores?serie=${encodeURIComponent(s.codigo)}`}
                            className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-hidden transition-colors hover:border-primary/30 hover:bg-surface-2/60 focus-visible:ring-2 focus-visible:ring-primary/45"
                          >
                            <ChartLine size={16} aria-hidden className="shrink-0 text-primary-ink" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium text-fg">{s.nome}</span>
                              <span className="text-xs text-muted">
                                {s.codigo} · {s.unidade} · {s.ano_inicio === s.ano_fim ? s.ano_inicio : `${s.ano_inicio}–${s.ano_fim}`}
                              </span>
                            </span>
                            <span className="shrink-0 text-xs tabular-nums text-muted">{pluralize(s.valores, 'valor', 'valores')}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Secao>
                )}

                <Secao title={`Onde foi encontrado · ${pluralize(d.origens.length, 'cópia')}`}>
                  <ul className="space-y-1.5">
                    {d.origens.map((o) => (
                      <li key={o.caminho} className="flex items-start gap-2.5 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm">
                        <span className={cn('mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset', TONE_SOFT.primary)}>
                          {nomePasta(o.pasta)}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-fg">
                          {o.caminho.split('/').slice(1).join(' / ')}
                          {o.zip && (
                            <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
                              <FolderArchive size={12} aria-hidden /> dentro de {o.zip}
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted">{fmtBytes(o.tamanho_bytes)}</span>
                      </li>
                    ))}
                  </ul>
                </Secao>

                {d.texto_inicio && (
                  <Secao title="Texto extraído">
                    <div className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-surface-2/50 px-3.5 py-3 font-mono text-[12px] leading-relaxed text-muted">
                      {d.texto_inicio.replace(/\f/g, '\n— — —\n')}
                      {d.texto_tamanho > d.texto_inicio.length && (
                        <p className="mt-2 font-sans text-xs italic">
                          … mais {fmtInt(d.texto_tamanho - d.texto_inicio.length)} caracteres. Abra o arquivo para ver tudo.
                        </p>
                      )}
                    </div>
                  </Secao>
                )}
              </>
            )}
          </div>
        )
      )}
    </Drawer>
  )
}

// ---------------------------------------------------------------------------

const POR_PAGINA = 100

function fmtCelula(v: Celula): string {
  if (v === null) return ''
  if (typeof v === 'number') return Number.isInteger(v) ? fmtInt(v) : fmtDec(v, 2)
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO'
  return v
}

/** "A", "B", … "Z", "AA"… */
function letraColuna(i: number): string {
  let s = ''
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

function PlanilhaViewer({
  abas,
  aba,
  onAba,
  onVoltar,
}: {
  abas: PlanilhaAba[]
  aba: PlanilhaAba
  onAba: (a: PlanilhaAba) => void
  onVoltar: () => void
}) {
  const [pagina, setPagina] = useState(0)
  const [busca, setBusca] = useState('')
  const q = useDebounced(busca.trim(), 350)
  const filtro = q.length >= 3 ? q : ''
  const res = useFetch(() => api.planilhaLinhas(aba.id, pagina * POR_PAGINA, POR_PAGINA, filtro || undefined), [aba.id, pagina, filtro])
  const dados = res.data
  const total = dados?.total ?? 0
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA))
  const colunas = Math.max(aba.colunas, ...(dados?.linhas.map(([, c]) => c.length) ?? [0]))

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onVoltar}>
          Detalhes
        </Button>
        <SearchInput
          value={busca}
          onChange={(v) => {
            setBusca(v)
            setPagina(0)
          }}
          placeholder="Filtrar linhas (mín. 3 letras)…"
          size="sm"
          className="w-full sm:ml-auto sm:w-72"
        />
      </div>
      {abas.length > 1 && (
        <Tabs
          aria-label="Abas da planilha"
          tabs={abas.map((a) => ({ key: String(a.id), label: a.nome, count: a.linhas }))}
          value={String(aba.id)}
          onChange={(k) => {
            const nova = abas.find((a) => String(a.id) === k)
            if (nova) onAba(nova)
          }}
        />
      )}

      <div className="relative min-h-0 flex-1 overflow-auto rounded-xl border border-border">
        {res.error && !dados ? (
          <ErrorState message={res.error} onRetry={() => void res.reload()} compact />
        ) : !dados || res.loading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 10 }, (_, i) => (
              <Skeleton key={i} className="h-5" />
            ))}
          </div>
        ) : !dados.linhas.length ? (
          <EmptyState compact title={filtro ? 'Nenhuma linha encontrada' : 'Aba vazia'} description={filtro ? `Nada contém “${filtro}”.` : undefined} />
        ) : (
          <table className={cn('w-max min-w-full border-separate border-spacing-0 text-[12.5px]', res.refreshing && 'opacity-70')}>
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="sticky left-0 z-20 border-b border-r border-border bg-surface-2 px-2 py-1.5 text-right font-medium text-subtle">#</th>
                {Array.from({ length: colunas }, (_, j) => (
                  <th key={j} className="min-w-[72px] border-b border-r border-border bg-surface-2 px-2 py-1.5 text-center font-medium text-subtle">
                    {letraColuna(j)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {dados.linhas.map(([n, cel]) => (
                <tr key={n} className="hover:bg-surface-2/60">
                  <td className="sticky left-0 border-b border-r border-border bg-surface px-2 py-1 text-right tabular-nums text-subtle">{n}</td>
                  {Array.from({ length: colunas }, (_, j) => {
                    const v = cel[j] ?? null
                    return (
                      <td
                        key={j}
                        title={typeof v === 'string' && v.length > 40 ? v : undefined}
                        className={cn(
                          'max-w-[320px] truncate border-b border-r border-border/70 px-2 py-1 text-fg',
                          typeof v === 'number' && 'text-right tabular-nums',
                        )}
                      >
                        {fmtCelula(v)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span className="tabular-nums">
          {total
            ? `Linhas ${fmtInt(pagina * POR_PAGINA + 1)}–${fmtInt(Math.min(total, (pagina + 1) * POR_PAGINA))} de ${fmtInt(total)}${filtro ? ' encontradas' : ''}`
            : '—'}
        </span>
        <span className="flex items-center gap-1">
          <IconButton icon={ChevronLeft} label="Página anterior" size="sm" variant="outline" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)} />
          <span className="px-2 tabular-nums">
            {fmtInt(pagina + 1)} / {fmtInt(paginas)}
          </span>
          <IconButton
            icon={ChevronRight}
            label="Próxima página"
            size="sm"
            variant="outline"
            disabled={pagina + 1 >= paginas}
            onClick={() => setPagina((p) => p + 1)}
          />
        </span>
      </div>
    </div>
  )
}
