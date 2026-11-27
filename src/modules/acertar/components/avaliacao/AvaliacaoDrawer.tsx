// Memória de cálculo da certificação de uma informação (Guia, Etapas 3 a 5): controles vinculados com o nível
// de implementação de cada um, testes substantivos de exatidão (com cadastro) e a nota pela matriz.
import { useState, type ReactNode } from 'react'
import { FlaskConical, Pencil, Plus, ShieldCheck, Trash2, Award } from 'lucide-react'
import { api, type Auditoria, type Avaliacao, type TesteExatidao, type TesteExatidaoInput } from '../../lib/api'
import { cn } from '../../lib/cn'
import { fmtDec, fmtPct, pluralize } from '../../lib/format'
import {
  PESO_IMPLEMENTACAO,
  descricaoNota,
  faixasExatidaoTexto,
  nivelExatidao,
  type FaixasExatidao,
} from '../../lib/metodologia'
import { errorMessage, useFetch } from '../../lib/useFetch'
import { Badge, Button, Drawer, EmptyState, ErrorState, IconButton, NotaBadge, Skeleton, useConfirm, useToast } from '../ui'
import { FonteBadge, NivelImplementacaoBadge, SituacaoConfiancaBadge, SituacaoExatidaoBadge } from '../metodologia/Badges'
import { ConfiancaMeter, ScoreDots } from './Meters'
import { TesteExatidaoModal } from './TesteExatidaoModal'

interface Props {
  auditoria: Auditoria
  row: Avaliacao | null
  open: boolean
  onClose: () => void
  /** Editar os valores informados (percentual/AE) da informação. */
  onEdit: (row: Avaliacao) => void
  /** Algo mudou (testes): recarregar a lista. */
  onChanged: () => void
}

function Secao({ title, icon: Icon, actions, children }: { title: ReactNode; icon: typeof ShieldCheck; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-subtle">
          <Icon size={14} aria-hidden /> {title}
        </h3>
        {actions}
      </div>
      {children}
    </section>
  )
}

function Valor({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-xl bg-surface-2/70 px-3.5 py-3 ring-1 ring-inset ring-border/60">
      <p className="truncate text-xs font-medium text-muted">{label}</p>
      <div className="mt-1.5">{children}</div>
    </div>
  )
}

export function AvaliacaoDrawer({ auditoria, row, open, onClose, onEdit, onChanged }: Props) {
  return (
    <Drawer
      open={open && !!row}
      onClose={onClose}
      width={720}
      icon={Award}
      title={row ? `${row.sigla} · memória de cálculo` : ''}
      description={row?.descricao}
      footer={
        row && (
          <Button variant="outline" icon={Pencil} onClick={() => onEdit(row)}>
            Valores informados
          </Button>
        )
      }
    >
      {row && <Conteudo key={row.id} auditoria={auditoria} row={row} onChanged={onChanged} />}
    </Drawer>
  )
}

function Conteudo({ auditoria, row, onChanged }: { auditoria: Auditoria; row: Avaliacao; onChanged: () => void }) {
  const toast = useToast()
  const confirm = useConfirm()
  const det = useFetch(() => api.detalheAvaliacao(row.id), [row.id, row.nota, row.percentual, row.ae])
  const [teste, setTeste] = useState<{ t: TesteExatidao | null } | null>(null)
  const faixas: FaixasExatidao = { altoMax: auditoria.exatidao_alto_max, medioMax: auditoria.exatidao_medio_max }
  const transicao = auditoria.metodologia === 'TRANSICAO_SINISA'
  const av = det.data?.avaliacao ?? row
  const testes = det.data?.testes ?? []

  const salvarTeste = async (body: TesteExatidaoInput) => {
    if (teste?.t) await api.atualizarTesteExatidao(teste.t.id, body)
    else await api.criarTesteExatidao(auditoria.id, body)
    toast.success(teste?.t ? 'Teste de exatidão atualizado' : 'Teste de exatidão registrado')
    await det.reload()
    onChanged()
  }

  const excluirTeste = async (t: TesteExatidao) => {
    const ok = await confirm({
      title: `Excluir o teste${t.ts ? ` ${t.ts}` : ''}?`,
      description: 'A exatidão e a nota da informação serão recalculadas.',
      confirmLabel: 'Excluir',
      tone: 'danger',
    })
    if (!ok) return
    try {
      await api.excluirTesteExatidao(t.id)
      await det.reload()
      onChanged()
      toast.success('Teste excluído')
    } catch (e) {
      toast.error('Não foi possível excluir', { description: errorMessage(e) })
    }
  }

  const exatidaoBloqueada = transicao
    ? 'Auditoria na metodologia de transição SNIS → SINISA: a exatidão não é avaliada neste ciclo e a certificação é a própria confiança (1, 2 ou 3).'
    : av.ac === 1
      ? 'Confiança baixa (1): pelo Guia, a exatidão não é avaliada e a certificação é sempre 1.'
      : av.ac === null
        ? 'Calcule a confiança antes de avaliar a exatidão.'
        : null

  return (
    <div className="space-y-7">
      {/* resultado */}
      <section className="space-y-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Valor label="Confiança">
            <ConfiancaMeter value={av.percentual} />
          </Valor>
          <Valor label="AC">
            <ScoreDots value={av.ac} kind="AC" />
          </Valor>
          <Valor label="AE">
            <ScoreDots value={av.ae} kind="AE" />
            {av.desvio !== null && <p className="mt-1 text-xs text-muted">desvio {fmtDec(av.desvio, 2)}%</p>}
          </Valor>
          <Valor label="Certificação">
            <NotaBadge nota={av.nota} />
          </Valor>
        </div>
        <p className="rounded-lg bg-primary/5 px-3 py-2 text-sm text-fg ring-1 ring-inset ring-primary/15">
          <strong className="font-semibold">{av.nota ?? 'NC'} —</strong> {descricaoNota(av.nota, auditoria.metodologia)}
        </p>
        <div className="flex flex-wrap gap-2">
          <SituacaoConfiancaBadge s={av.situacao_confianca} />
          <SituacaoExatidaoBadge s={av.situacao_exatidao} />
        </div>
      </section>

      {/* confiança */}
      <Secao title="Confiança · controles vinculados (Guia, Etapa 3)" icon={ShieldCheck}>
        {det.loading && !det.data ? (
          <Skeleton className="h-32 w-full" />
        ) : det.error ? (
          <ErrorState compact message={det.error} onRetry={() => void det.reload()} />
        ) : !det.data?.controles.length ? (
          <EmptyState
            compact
            icon={ShieldCheck}
            title="Nenhum CT do catálogo vinculado a esta sigla"
            description={
              av.percentual_informado !== null
                ? `Vale o percentual informado (${fmtPct(av.percentual_informado, 1)}).`
                : 'Informe o percentual de confiança ou vincule a informação aos CTs no catálogo.'
            }
          />
        ) : (
          <>
            {av.equivalentes.length > 0 && (
              <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-sm text-fg">
                Informação do SINISA: usa os controles das informações do SNIS equivalentes{' '}
                <strong className="font-mono">{av.equivalentes.join(', ')}</strong> (De-Para SINISA × SNIS do Ministério das Cidades,
                metodologia de transição).
              </p>
            )}
            <p className="text-sm text-muted">
              Média ponderada dos {pluralize(av.controles_total, 'controle vinculado', 'controles vinculados')} — IM 100%, PI 50%, NI 0%;
              N/A fora do cálculo.{' '}
              {av.controles_pendentes > 0 && (
                <strong className="text-warning-ink">{pluralize(av.controles_pendentes, 'controle ainda em auditoria', 'controles ainda em auditoria')}.</strong>
              )}
            </p>
            <ul className="divide-y divide-border overflow-hidden rounded-xl ring-1 ring-inset ring-border">
              {det.data.controles.map((c) => (
                <li key={c.ct} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                  <span className="w-14 font-mono text-[13px] font-semibold">{c.ct}</span>
                  <span className="min-w-0 flex-1 truncate text-muted" title={c.processo ?? ''}>
                    {c.processo ?? '—'}
                    {c.via.some((s) => s !== av.sigla) && <span className="text-subtle"> · via {c.via.join(', ')}</span>}
                  </span>
                  {c.origem === 'classificacao' && c.fonte ? (
                    <FonteBadge fonte={c.fonte} />
                  ) : c.origem === 'atributos' ? (
                    <Badge tone="neutral">{pluralize(c.atributos, 'atributo')}</Badge>
                  ) : null}
                  <NivelImplementacaoBadge nivel={c.nivel} curto />
                  <span className="w-10 text-right text-xs tabular-nums text-subtle">
                    {c.nivel && c.nivel !== 'NA' ? `${PESO_IMPLEMENTACAO[c.nivel]}%` : '—'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Secao>

      {/* exatidão */}
      <Secao
        title="Exatidão · testes substantivos (Guia, Etapa 4)"
        icon={FlaskConical}
        actions={
          !exatidaoBloqueada && (
            <Button size="sm" variant="outline" icon={Plus} onClick={() => setTeste({ t: null })}>
              Novo teste
            </Button>
          )
        }
      >
        {exatidaoBloqueada ? (
          <p className="rounded-lg bg-surface-2/70 px-3 py-2 text-sm text-muted">{exatidaoBloqueada}</p>
        ) : (
          <>
            <ul className="space-y-0.5 text-xs text-muted">
              {faixasExatidaoTexto(faixas).map((f) => (
                <li key={f.nivel}>
                  <strong className="text-fg">{f.nivel}</strong> · {f.label}: {f.range}
                </li>
              ))}
              <li>
                Vale o último teste executado da sequência; um desvio acima de {fmtDec(faixas.medioMax, 1)}% em qualquer teste já
                define exatidão baixa; se nenhum teste puder ser executado, a exatidão é baixa.
              </li>
            </ul>
            {testes.length === 0 ? (
              <EmptyState
                compact
                icon={FlaskConical}
                title="Nenhum teste registrado"
                description={
                  av.ae_informado !== null
                    ? `Vale a AE informada (${av.ae_informado}) até que um teste seja registrado.`
                    : 'Registre os testes substantivos aplicados (Anexo IX do Guia).'
                }
              />
            ) : (
              <ul className="divide-y divide-border overflow-hidden rounded-xl ring-1 ring-inset ring-border">
                {testes.map((t) => {
                  const n = t.executado ? nivelExatidao(t.desvio, faixas) : null
                  return (
                    <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                      <span className="w-6 text-xs tabular-nums text-subtle">{t.ordem}º</span>
                      <span className="w-14 font-mono text-[13px] font-semibold">{t.ts ?? '—'}</span>
                      <span className="min-w-0 flex-1 truncate text-muted" title={t.procedimento ?? ''}>
                        {t.procedimento ?? (t.executado ? 'Teste substantivo' : 'Não executado')}
                      </span>
                      {t.executado ? (
                        <span className={cn('tabular-nums', t.desvio === null && 'text-subtle')}>
                          {t.desvio === null ? 'sem resultado' : `${fmtDec(t.desvio, 2)}%`}
                        </span>
                      ) : (
                        <Badge tone="warning">Não executado</Badge>
                      )}
                      {n && <Badge tone={n === 3 ? 'success' : n === 2 ? 'primary' : 'warning'}>{n}</Badge>}
                      <IconButton icon={Pencil} size="sm" label="Editar teste" onClick={() => setTeste({ t })} />
                      <IconButton
                        icon={Trash2}
                        size="sm"
                        label="Excluir teste"
                        className="hover:bg-danger/10 hover:text-danger-ink"
                        onClick={() => void excluirTeste(t)}
                      />
                    </li>
                  )
                })}
              </ul>
            )}
          </>
        )}
      </Secao>

      <TesteExatidaoModal
        open={teste !== null}
        onClose={() => setTeste(null)}
        informacao={`${row.sigla} — ${row.descricao}`}
        auditoriaId={auditoria.id}
        indicadorId={row.indicador_id}
        ac={av.ac}
        faixas={faixas}
        teste={teste?.t ?? null}
        proximaOrdem={(testes.at(-1)?.ordem ?? 0) + 1}
        onSubmit={salvarTeste}
      />
    </div>
  )
}
