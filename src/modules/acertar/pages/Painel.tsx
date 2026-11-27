import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CircleCheck, CirclePlay, FilterX, FolderKanban, LayoutGrid, Plus, Rows3, SearchX, TrendingUp } from 'lucide-react'
import { api, STATUS_AUDITORIA, type Auditoria, type AuditoriaInput, type StatusAuditoria } from '../lib/api'
import { useAuditoria } from '../lib/auditoria'
import { fmtInt, fmtPct, normalize, pluralize } from '../lib/format'
import { errorMessage } from '../lib/useFetch'
import { useLocalStorage } from '../lib/useLocalStorage'
import { useQueryFlag } from '../lib/useQueryFlag'
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  KpiCard,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
  Spinner,
  useConfirm,
  useToast,
} from '../components/ui'
import { AuditoriaCard } from '../components/cadastros/auditorias/AuditoriaCard'
import { AuditoriaFormModal } from '../components/cadastros/auditorias/AuditoriaFormModal'
import { AuditoriasTable } from '../components/cadastros/auditorias/AuditoriasTable'

type Filtro = 'todas' | StatusAuditoria
type Vista = 'cards' | 'tabela'

interface FormState {
  open: boolean
  editing: Auditoria | null
  preset: Partial<AuditoriaInput> | null
}

/** Rótulo com versão curta no celular (os KPIs ficam em 2 colunas estreitas). */
function Curto({ curto, children }: { curto: string; children: string }) {
  return (
    <>
      <span className="sm:hidden">{curto}</span>
      <span className="max-sm:hidden">{children}</span>
    </>
  )
}

const haystack = (a: Auditoria) =>
  normalize(
    `${a.prestadora_sigla} ${a.prestadora} ${a.municipio} ${a.uf} ${a.municipio}/${a.uf} ${a.agencia_sigla} ${a.agencia} ${a.ano} ${a.status}`,
  )

export default function Painel() {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const { auditorias, selectedId, setSelectedId, loading, refreshing, error, reload } = useAuditoria()

  const [vista, setVista] = useLocalStorage<Vista>('acertar_painel_vista', 'cards')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<Filtro>('todas')
  const [ano, setAno] = useState('')
  const [form, setForm] = useState<FormState>({ open: false, editing: null, preset: null })
  const [deletingId, setDeletingId] = useState<number | null>(null)
  const [highlightId, setHighlightId] = useState<number | null>(null)

  // atalho ?novo=1 (Início, "Nova auditoria" de outras páginas): abre o formulário e limpa a URL
  const { active: novoAtivo, clear: limparNovo } = useQueryFlag('novo')
  const [novoVisto, setNovoVisto] = useState(false)
  if (novoAtivo !== novoVisto) {
    setNovoVisto(novoAtivo)
    if (novoAtivo) setForm({ open: true, editing: null, preset: null })
  }
  useEffect(() => {
    if (novoAtivo) limparNovo()
  }, [novoAtivo, limparNovo])

  // o realce some depois de alguns segundos
  useEffect(() => {
    if (highlightId === null) return
    const t = setTimeout(() => setHighlightId(null), 2600)
    return () => clearTimeout(t)
  }, [highlightId])

  // ---- números ----
  const porStatus = useMemo(() => {
    const m = new Map<StatusAuditoria, number>(STATUS_AUDITORIA.map((s) => [s, 0]))
    for (const a of auditorias) m.set(a.status, (m.get(a.status) ?? 0) + 1)
    return m
  }, [auditorias])
  const anos = useMemo(() => [...new Set(auditorias.map((a) => a.ano))].sort((x, y) => y - x), [auditorias])
  const mediaProgresso = auditorias.length
    ? Math.round(auditorias.reduce((s, a) => s + a.progresso, 0) / auditorias.length)
    : null
  const prestadoras = new Set(auditorias.map((a) => a.prestadora_id)).size

  // ---- filtros ----
  const filtradas = useMemo(() => {
    const tokens = normalize(q).split(/\s+/).filter(Boolean)
    return auditorias.filter(
      (a) =>
        (status === 'todas' || a.status === status) &&
        (!ano || a.ano === Number(ano)) &&
        (!tokens.length || tokens.every((t) => haystack(a).includes(t))),
    )
  }, [auditorias, q, status, ano])
  const filtrando = !!q || status !== 'todas' || !!ano
  const limparFiltros = () => {
    setQ('')
    setStatus('todas')
    setAno('')
  }
  const alternarStatus = (s: StatusAuditoria) => setStatus((cur) => (cur === s ? 'todas' : s))

  // ---- ações ----
  const abrir = (a: Auditoria) => {
    setSelectedId(a.id)
    navigate('/dashboard')
  }
  const nova = () => setForm({ open: true, editing: null, preset: null })
  const editar = (a: Auditoria) => setForm({ open: true, editing: a, preset: null })
  const aPartirDe = (a: Auditoria) =>
    setForm({
      open: true,
      editing: null,
      preset: {
        prestadora_id: a.prestadora_id,
        municipio_id: a.municipio_id,
        agencia_id: a.agencia_id,
        ano: a.ano + 1,
        copiar_de: a.total_solicitacoes + a.total_evidencias > 0 ? a.id : null,
      },
    })

  const salvo = async (a: Auditoria, created: boolean, copiouDe: number | null) => {
    if (created) setSelectedId(a.id)
    await reload()
    setHighlightId(a.id)
    if (created && copiouDe !== null) {
      toast.info(
        `${pluralize(a.total_solicitacoes, 'solicitação copiada', 'solicitações copiadas')} e ${pluralize(a.total_evidencias, 'evidência copiada', 'evidências copiadas')}`,
        { description: 'Todas começam com status Pendente.' },
      )
    }
  }

  const excluir = async (a: Auditoria) => {
    const ok = await confirm({
      title: `Excluir a auditoria ${a.prestadora_sigla} ${a.ano}?`,
      description: (
        <>
          Isso apaga <strong className="font-semibold text-fg">tudo</strong> desta auditoria ({a.municipio}/{a.uf}):{' '}
          {pluralize(a.total_avaliacoes, 'avaliação', 'avaliações')}, {pluralize(a.total_solicitacoes, 'solicitação', 'solicitações')}{' '}
          (CT), {pluralize(a.total_evidencias, 'evidência')} (TS), o autodiagnóstico e todos os anexos com seus arquivos. Esta
          ação não pode ser desfeita.
        </>
      ),
      confirmLabel: 'Excluir auditoria',
      tone: 'danger',
    })
    if (!ok) return
    setDeletingId(a.id)
    try {
      await api.excluirAuditoria(a.id)
      toast.success(`Auditoria ${a.prestadora_sigla} ${a.ano} excluída`)
      await reload()
    } catch (e) {
      toast.error('Não foi possível excluir a auditoria', { description: errorMessage(e) })
    } finally {
      setDeletingId(null)
    }
  }

  // ---- estados ----
  const primeiraCarga = loading && !auditorias.length
  const vazio = !loading && !error && !auditorias.length

  const emptyFiltro = (
    <EmptyState
      icon={SearchX}
      title="Nenhuma auditoria encontrada"
      description={q ? `Nada corresponde a “${q}” com os filtros atuais.` : 'Nenhuma auditoria corresponde aos filtros.'}
      action={
        <Button variant="outline" size="sm" icon={FilterX} onClick={limparFiltros}>
          Limpar filtros
        </Button>
      }
    />
  )

  let conteudo
  if (primeiraCarga) {
    conteudo = (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label="Carregando auditorias">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-[318px] rounded-2xl" style={{ animationDelay: `${i * 90}ms` }} />
        ))}
      </div>
    )
  } else if (error && !auditorias.length) {
    conteudo = (
      <Card>
        <ErrorState message={error} onRetry={() => void reload()} />
      </Card>
    )
  } else if (vazio) {
    conteudo = (
      <Card>
        <EmptyState
          icon={FolderKanban}
          title="Nenhuma auditoria cadastrada"
          description="Crie a primeira auditoria para começar a registrar avaliações, solicitações (CT) e evidências (TS)."
          action={
            <Button icon={Plus} onClick={nova}>
              Nova auditoria
            </Button>
          }
        />
      </Card>
    )
  } else if (vista === 'tabela') {
    conteudo = (
      <AuditoriasTable
        rows={filtradas}
        selectedId={selectedId}
        highlightId={highlightId}
        deletingId={deletingId}
        empty={emptyFiltro}
        onOpen={abrir}
        onEdit={editar}
        onDuplicate={aPartirDe}
        onDelete={(a) => void excluir(a)}
      />
    )
  } else if (!filtradas.length) {
    conteudo = <Card>{emptyFiltro}</Card>
  } else {
    conteudo = (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtradas.map((a, i) => (
          <AuditoriaCard
            key={a.id}
            a={a}
            selected={a.id === selectedId}
            highlighted={a.id === highlightId}
            deleting={a.id === deletingId}
            onOpen={() => abrir(a)}
            onEdit={() => editar(a)}
            onDuplicate={() => aPartirDe(a)}
            onDelete={() => void excluir(a)}
            style={{ animationDelay: `${Math.min(i * 50, 400)}ms` }}
          />
        ))}
      </div>
    )
  }

  const kpiDelay = (i: number) => ({ animationDelay: `${i * 70}ms` })

  return (
    <>
      <PageHeader
        title="Auditorias"
        description="Crie, acompanhe e gerencie as auditorias por prestadora, município e ano de referência."
        icon={FolderKanban}
        actions={
          <Button icon={Plus} onClick={nova}>
            Nova auditoria
          </Button>
        }
      />

      <section aria-label="Indicadores das auditorias" className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label="Auditorias"
          value={primeiraCarga ? null : auditorias.length}
          icon={FolderKanban}
          tone="primary"
          loading={primeiraCarga}
          hint={`${pluralize(prestadoras, 'prestadora')} · ${pluralize(anos.length, 'ano')}`}
          className="animate-fade-up"
          style={kpiDelay(0)}
        />
        <KpiCard
          label={<Curto curto="Ativas">Em execução</Curto>}
          value={porStatus.get('Em execução') ?? 0}
          icon={CirclePlay}
          tone="info"
          loading={primeiraCarga}
          onClick={() => alternarStatus('Em execução')}
          active={status === 'Em execução'}
          hint={status === 'Em execução' ? 'Filtro ativo — clique para limpar' : 'Clique para filtrar'}
          className="animate-fade-up"
          style={kpiDelay(1)}
        />
        <KpiCard
          label="Concluídas"
          value={porStatus.get('Concluída') ?? 0}
          icon={CircleCheck}
          tone="success"
          loading={primeiraCarga}
          onClick={() => alternarStatus('Concluída')}
          active={status === 'Concluída'}
          hint={`${pluralize(porStatus.get('Cancelada') ?? 0, 'cancelada')}`}
          className="animate-fade-up"
          style={kpiDelay(2)}
        />
        <KpiCard
          label={<Curto curto="Progresso">Progresso médio</Curto>}
          value={mediaProgresso}
          format={(n) => fmtPct(n)}
          icon={TrendingUp}
          tone="accent"
          loading={primeiraCarga}
          progress={mediaProgresso ?? 0}
          hint="Itens com dados entregues"
          className="animate-fade-up"
          style={kpiDelay(3)}
        />
      </section>

      {!vazio && !primeiraCarga && !(error && !auditorias.length) && (
        <div className="mb-5 flex animate-fade-up flex-wrap items-center gap-2.5" style={{ animationDelay: '200ms' }}>
          <SearchInput
            value={q}
            onChange={setQ}
            placeholder="Buscar prestadora, município, ano…"
            className="w-full md:w-auto md:min-w-[15rem] md:max-w-sm md:flex-1"
          />
          <SegmentedControl<Filtro>
            aria-label="Filtrar por status"
            size="sm"
            value={status}
            onChange={setStatus}
            options={[
              { value: 'todas', label: 'Todas', count: auditorias.length },
              ...STATUS_AUDITORIA.map((s) => ({ value: s, label: s, count: porStatus.get(s) ?? 0 })),
            ]}
          />
          <Select
            aria-label="Filtrar por ano"
            value={ano}
            onChange={(e) => setAno(e.target.value)}
            placeholder="Todos os anos"
            options={anos.map((y) => ({ value: String(y), label: String(y) }))}
            className="w-36"
          />
          {filtrando && (
            <div className="flex animate-fade-in items-center gap-1.5">
              <span className="text-xs tabular-nums text-muted" aria-live="polite">
                {fmtInt(filtradas.length)} de {fmtInt(auditorias.length)}
              </span>
              <Button variant="ghost" size="sm" icon={FilterX} onClick={limparFiltros}>
                Limpar
              </Button>
            </div>
          )}
          <div className="ml-auto flex items-center gap-2.5">
            {refreshing && <Spinner size="sm" className="text-subtle" label="Atualizando" />}
            <SegmentedControl<Vista>
              aria-label="Visualização"
              size="sm"
              value={vista}
              onChange={setVista}
              options={[
                { value: 'cards', label: <span className="max-sm:sr-only">Cards</span>, icon: LayoutGrid },
                { value: 'tabela', label: <span className="max-sm:sr-only">Tabela</span>, icon: Rows3 },
              ]}
            />
          </div>
        </div>
      )}

      {conteudo}

      <AuditoriaFormModal
        open={form.open}
        editing={form.editing}
        preset={form.preset}
        auditorias={auditorias}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
        onSaved={salvo}
      />
    </>
  )
}
