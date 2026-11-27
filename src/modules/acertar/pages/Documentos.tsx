import { useMemo, useState, type CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Copy, Download, FolderOpen, HardDrive, Layers, RefreshCw, Sheet, Files } from 'lucide-react'
import { DimensaoBars } from '../components/dados/SerieCharts'
import { DocumentoDrawer } from '../components/documentos/DocumentoDrawer'
import { TIPO_INFO, abrirDocumento, nomePasta, tipoDocumento, type TipoDocumento } from '../components/documentos/arquivo'
import {
  Badge,
  ChartCard,
  ChartLegend,
  DataTable,
  EmptyState,
  IconButton,
  KpiCard,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  TONE_SOFT,
  useChartTheme,
  useToast,
  type Column,
} from '../components/ui'
import { api, type AcervoResumo, type BuscaDocumento, type Documento } from '../lib/api'
import { cn } from '../lib/cn'
import { fmtBytes, fmtInt, normalize, pluralize } from '../lib/format'
import { MESES_CURTOS } from '../lib/series'
import { useDebounced } from '../lib/useDebounced'
import { errorMessage, useFetch } from '../lib/useFetch'

type FiltroTipo = 'todos' | TipoDocumento

const stagger = (i: number): CSSProperties => ({ animationDelay: `${i * 60}ms` })

export default function Documentos() {
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const docs = useFetch(() => api.documentos(), [])
  const resumo = useFetch(() => api.acervoResumo(), [])

  const [tipo, setTipo] = useState<FiltroTipo>('todos')
  const [busca, setBusca] = useState('')
  // ?doc=ID abre o documento (links da página de Indicadores)
  const [abertoId, setAbertoId] = useState<number | null>(() => Number(params.get('doc')) || null)
  const [baixandoId, setBaixandoId] = useState<number | null>(null)

  // filtros vindos da URL (links do Dashboard): ?ano=2021&processo=3&pasta=Pagina01
  const ano = params.get('ano') ?? ''
  const processo = params.get('processo') ?? ''
  const pasta = params.get('pasta') ?? ''
  const setFiltro = (k: string, v: string) =>
    setParams(
      (p) => {
        const n = new URLSearchParams(p)
        if (v) n.set(k, v)
        else n.delete(k)
        return n
      },
      { replace: true },
    )

  // busca no conteúdo (servidor) a partir de 3 letras; nome/categoria/processo filtram na hora
  const q = useDebounced(busca.trim(), 400)
  const conteudo = useFetch<Map<number, BuscaDocumento> | null>(
    async () => (q.length >= 3 ? new Map((await api.buscarDocumentos(q)).map((r) => [r.documento_id, r])) : null),
    [q],
  )

  const lista = docs.data
  const opcoes = useMemo(() => {
    const anos = new Set<number>()
    const procs = new Map<string, string>()
    const pastas = new Set<string>()
    for (const d of lista ?? []) {
      d.anos.forEach((a) => anos.add(a))
      procs.set(String(d.processo_id ?? 0), d.processo ?? 'Sem processo')
      d.pastas.forEach((p) => pastas.add(p))
    }
    return {
      anos: [...anos].sort((a, b) => b - a).map((a) => ({ value: String(a), label: String(a) })),
      processos: [...procs].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR')).map(([value, label]) => ({ value, label })),
      pastas: [...pastas].sort().map((p) => ({ value: p, label: nomePasta(p) })),
    }
  }, [lista])

  const contagemTipo = useMemo(() => {
    const c: Record<FiltroTipo, number> = { todos: 0, pdf: 0, planilha: 0, imagem: 0, outro: 0 }
    for (const d of lista ?? []) {
      c.todos++
      c[tipoDocumento(d)]++
    }
    return c
  }, [lista])

  const filtrados = useMemo(() => {
    if (!lista) return null
    const tokens = normalize(busca).split(/\s+/).filter(Boolean)
    return lista.filter((d) => {
      if (tipo !== 'todos' && tipoDocumento(d) !== tipo) return false
      if (ano && !d.anos.includes(Number(ano))) return false
      if (processo && String(d.processo_id ?? 0) !== processo) return false
      if (pasta && !d.pastas.includes(pasta)) return false
      if (!tokens.length) return true
      const texto = normalize([d.nome, d.categoria, d.processo, d.indicadores.join(' '), d.anos.join(' ')].join(' '))
      return tokens.every((t) => texto.includes(t)) || !!conteudo.data?.has(d.id)
    })
  }, [lista, tipo, ano, processo, pasta, busca, conteudo.data])

  const baixar = async (d: Documento) => {
    setBaixandoId(d.id)
    try {
      await abrirDocumento(d, 'baixar')
    } catch (e) {
      toast.error('Não foi possível baixar', { description: errorMessage(e) })
    } finally {
      setBaixandoId(null)
    }
  }

  const columns: Column<Documento>[] = [
    {
      key: 'nome',
      header: 'Documento',
      render: (d) => {
        const info = TIPO_INFO[tipoDocumento(d)]
        const achado = conteudo.data?.get(d.id)
        return (
          <div className="flex min-w-0 max-w-[560px] items-start gap-3">
            <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ring-1 ring-inset', TONE_SOFT[info.tone])}>
              <info.icon size={16} strokeWidth={1.9} aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block break-words font-medium leading-snug text-fg">{d.nome}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">{d.categoria}</span>
              {achado && achado.onde !== 'nome' && (
                <span className="mt-1 line-clamp-2 block text-xs italic text-subtle">
                  {achado.onde === 'texto' ? 'No texto: ' : 'Na planilha: '}…{achado.trecho}…
                </span>
              )}
            </span>
          </div>
        )
      },
      value: (d) => d.nome,
    },
    { key: 'processo', header: 'Processo', hideBelow: 'lg', value: (d) => d.processo ?? '', render: (d) => d.processo ?? <span className="text-subtle">—</span> },
    {
      key: 'anos',
      header: 'Ano',
      value: (d) => (d.anos.length ? d.anos[0] * 100 + (d.mes ?? 0) : null),
      render: (d) =>
        d.anos.length ? (
          <span className="whitespace-nowrap tabular-nums">
            {d.mes ? `${MESES_CURTOS[d.mes - 1]}/` : ''}
            {d.anos.length > 2 ? `${d.anos[0]}–${d.anos[d.anos.length - 1]}` : d.anos.join(', ')}
          </span>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    {
      key: 'tamanho',
      header: 'Tamanho',
      align: 'right',
      hideBelow: 'md',
      value: (d) => d.tamanho_bytes,
      render: (d) => (
        <span className="whitespace-nowrap tabular-nums text-muted">
          {fmtBytes(d.tamanho_bytes)}
          {d.paginas ? <span className="block text-xs">{pluralize(d.paginas, 'página')}</span> : null}
          {d.abas ? <span className="block text-xs">{pluralize(d.abas, 'aba')}</span> : null}
        </span>
      ),
    },
    {
      key: 'copias',
      header: 'Cópias',
      align: 'center',
      value: (d) => d.copias,
      render: (d) => (
        <span title={`Encontrado em: ${d.pastas.map(nomePasta).join(', ')}`}>
          <Badge tone={d.copias > 1 ? 'warning' : 'neutral'}>{`${fmtInt(d.copias)}×`}</Badge>
        </span>
      ),
    },
    {
      key: 'pastas',
      header: 'Pastas',
      hideBelow: 'xl',
      value: (d) => d.pastas.join(' '),
      render: (d) => <span className="whitespace-nowrap text-xs text-muted">{d.pastas.map((p) => p.replace(/^pagina0*/i, 'P')).join(' · ')}</span>,
    },
  ]

  const aberto = abertoId !== null ? (lista?.find((d) => d.id === abertoId) ?? null) : null
  const filtrosAtivos = !!(ano || processo || pasta || tipo !== 'todos')

  return (
    <>
      <PageHeader
        title="Documentos"
        icon={FolderOpen}
        description="Acervo importado das pastas Página 1 a 6 — cada conteúdo é guardado uma única vez, com todas as cópias registradas."
        actions={
          <IconButton
            icon={RefreshCw}
            label="Atualizar"
            variant="outline"
            loading={docs.refreshing || resumo.refreshing}
            onClick={() => {
              void docs.reload()
              void resumo.reload()
            }}
          />
        }
      />

      <ResumoAcervo r={resumo.data} loading={resumo.loading} />

      <DataTable
        className="mt-6"
        rows={filtrados}
        columns={columns}
        rowKey={(d) => d.id}
        loading={docs.loading}
        error={docs.error}
        onRetry={() => void docs.reload()}
        search={false}
        onRowClick={(d) => setAbertoId(d.id)}
        initialSort={{ key: 'nome', dir: 'asc' }}
        exportName="documentos"
        rowActions={(d) => (
          <IconButton icon={Download} label={`Baixar ${d.nome}`} size="sm" variant="ghost" loading={baixandoId === d.id} onClick={() => void baixar(d)} />
        )}
        filters={
          <>
            <SearchInput
              value={busca}
              onChange={setBusca}
              placeholder="Buscar por nome ou dentro dos arquivos…"
              className="w-full sm:w-80"
            />
            <SegmentedControl<FiltroTipo>
              size="sm"
              aria-label="Tipo de arquivo"
              value={tipo}
              onChange={setTipo}
              options={[
                { value: 'todos', label: 'Todos', count: contagemTipo.todos },
                { value: 'pdf', label: 'PDF', count: contagemTipo.pdf },
                { value: 'planilha', label: 'Planilhas', count: contagemTipo.planilha },
                { value: 'imagem', label: 'Imagens', count: contagemTipo.imagem },
              ]}
            />
            <Select size="sm" aria-label="Ano" value={ano} onChange={(e) => setFiltro('ano', e.target.value)} options={[{ value: '', label: 'Todos os anos' }, ...opcoes.anos]} className="w-auto" />
            <Select
              size="sm"
              aria-label="Processo"
              value={processo}
              onChange={(e) => setFiltro('processo', e.target.value)}
              options={[{ value: '', label: 'Todos os processos' }, ...opcoes.processos]}
              className="w-auto max-w-[220px]"
            />
            <Select size="sm" aria-label="Pasta" value={pasta} onChange={(e) => setFiltro('pasta', e.target.value)} options={[{ value: '', label: 'Todas as pastas' }, ...opcoes.pastas]} className="w-auto" />
            {conteudo.loading && q.length >= 3 && <span className="text-xs text-muted">Buscando no conteúdo…</span>}
          </>
        }
        empty={
          <EmptyState
            icon={FolderOpen}
            title="Nenhum documento importado"
            description='Rode no servidor: npm run acertar:importar -- "<pasta com Pagina01…Pagina06>"'
            compact
          />
        }
      />
      {filtrosAtivos && filtrados && lista && (
        <p className="mt-2 text-xs text-muted">
          {fmtInt(filtrados.length)} de {pluralize(lista.length, 'documento')} com os filtros aplicados.
        </p>
      )}

      <DocumentoDrawer
        doc={aberto}
        onClose={() => {
          setAbertoId(null)
          if (params.has('doc')) setFiltro('doc', '')
        }}
      />
    </>
  )
}

// ---------------------------------------------------------------------------

function ResumoAcervo({ r, loading }: { r: AcervoResumo | null; loading: boolean }) {
  const chart = useChartTheme()
  const descartadas = r ? r.copias - r.documentos : 0
  return (
    <div className="space-y-4">
      <section aria-label="Resumo do acervo" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          className="animate-fade-up"
          style={stagger(0)}
          label="Documentos únicos"
          icon={Files}
          loading={loading}
          value={r?.documentos ?? null}
          hint={r ? `${pluralize(r.paginas, 'página')} de PDF com texto pesquisável` : undefined}
        />
        <KpiCard
          className="animate-fade-up"
          style={stagger(1)}
          label="Arquivos lidos nas pastas"
          icon={Copy}
          tone="warning"
          loading={loading}
          value={r?.copias ?? null}
          hint={r ? `${fmtInt(r.arquivos_soltos)} soltos + ${fmtInt(r.copias - r.arquivos_soltos)} em ${pluralize(r.zips, 'zip', 'zips')} · ${fmtInt(descartadas)} cópias descartadas` : undefined}
        />
        <KpiCard
          className="animate-fade-up"
          style={stagger(2)}
          label="Espaço dos documentos"
          icon={HardDrive}
          tone="accent"
          loading={loading}
          value={r?.bytes_unicos ?? null}
          format={(n) => fmtBytes(n)}
          hint={r ? `${fmtBytes(r.bytes_recebidos)} recebidos com as cópias` : undefined}
        />
        <KpiCard
          className="animate-fade-up"
          style={stagger(3)}
          label="Abas de planilha"
          icon={Sheet}
          tone="success"
          loading={loading}
          value={r?.abas ?? null}
          hint={r ? `${fmtInt(r.linhas)} linhas · ${fmtInt(r.valores)} valores em séries` : undefined}
        />
      </section>

      <section aria-label="Distribuição do acervo" className="grid gap-4 lg:grid-cols-12">
        <ChartCard
          className="animate-fade-up lg:col-span-5"
          title="Por pasta"
          subtitle="Arquivos encontrados × documentos únicos"
          icon={Layers}
          legend={
            <ChartLegend
              items={[
                { label: 'Arquivos (com cópias)', color: chart.series[1] },
                { label: 'Documentos únicos', color: chart.primary },
              ]}
            />
          }
        >
          {loading || !r ? (
            <div className="space-y-3 pt-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-6" />
              ))}
            </div>
          ) : (
            <ul className="space-y-3 pt-1">
              {r.por_pasta.map((p, i) => {
                const max = Math.max(...r.por_pasta.map((x) => x.copias), 1)
                return (
                  <li key={p.pasta}>
                    <div className="flex items-baseline justify-between text-[13px]">
                      <span className="font-medium text-fg">{nomePasta(p.pasta)}</span>
                      <span className="tabular-nums text-muted">
                        <span className="font-semibold text-fg">{fmtInt(p.copias)}</span> arquivos ·{' '}
                        <span className="font-semibold text-fg">{fmtInt(p.documentos)}</span> únicos
                      </span>
                    </div>
                    <div className="relative mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
                      <div
                        className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full"
                        style={{ width: `${(p.copias / max) * 100}%`, background: chart.series[1], opacity: 0.35, animationDelay: `${i * 50}ms` }}
                      />
                      <div
                        className="absolute inset-y-0 left-0 origin-left animate-grow-x rounded-full"
                        style={{ width: `${(p.documentos / max) * 100}%`, background: chart.primary, animationDelay: `${i * 50}ms` }}
                      />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </ChartCard>
        <ChartCard className="animate-fade-up lg:col-span-7" title="Por processo" subtitle="Documentos únicos por processo da auditoria" icon={FolderOpen}>
          {loading || !r ? (
            <div className="space-y-3 pt-2">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-6" />
              ))}
            </div>
          ) : (
            <DimensaoBars
              unidade="documentos"
              max={8}
              itens={r.por_processo.map((p) => ({ dimensao: p.processo ?? 'Geral / sem processo', valor: p.documentos }))}
            />
          )}
        </ChartCard>
      </section>
    </div>
  )
}
