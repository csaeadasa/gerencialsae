// Registro de um teste substantivo de exatidão (Guia, Etapa 4): valor declarado × apurado (ou % de desvio
// apurado direto), se o teste pôde ser executado e o plano de amostragem (materialidade e tamanho da amostra,
// Figuras 13 e 14). O desvio e o nível resultante aparecem enquanto o auditor digita.
import { useMemo, useState, type FormEvent } from 'react'
import { Calculator, FlaskConical } from 'lucide-react'
import { api, type TesteExatidao, type TesteExatidaoInput } from '../../lib/api'
import { fmtDec, fmtInt, parseNumberBR } from '../../lib/format'
import {
  BENCHMARKS_MATERIALIDADE,
  amostraSubstantiva,
  desvioPercentual,
  nivelExatidao,
  rotuloNivelF,
  type FaixasExatidao,
  type Nivel,
} from '../../lib/metodologia'
import { Badge, Button, Field, Input, Modal, Select, Switch, Textarea } from '../ui'
import { errorMessage, useFetch } from '../../lib/useFetch'

interface Props {
  open: boolean
  onClose: () => void
  /** Informação avaliada (sigla — descrição). */
  informacao: string
  auditoriaId: number
  indicadorId: number
  /** AC da informação (define o % de redução e a coluna da amostra). */
  ac: number | null
  faixas: FaixasExatidao
  /** Teste em edição (null = novo). */
  teste: TesteExatidao | null
  proximaOrdem: number
  onSubmit: (body: TesteExatidaoInput) => Promise<void>
}

type Campos = {
  ordem: string
  ts: string
  procedimento: string
  executado: boolean
  valor_declarado: string
  valor_apurado: string
  desvio_informado: string
  benchmark: string
  benchmark_valor: string
  populacao: string
  amostra: string
  segunda_amostra: boolean
  observacao: string
}

const txt = (n: number | null | undefined) => (n === null || n === undefined ? '' : String(n).replace('.', ','))

function inicial(t: TesteExatidao | null, ordem: number): Campos {
  return {
    ordem: String(t?.ordem ?? ordem),
    ts: t?.ts ?? '',
    procedimento: t?.procedimento ?? '',
    executado: t?.executado ?? true,
    valor_declarado: txt(t?.valor_declarado),
    valor_apurado: txt(t?.valor_apurado),
    desvio_informado: txt(t?.desvio_informado),
    benchmark: t?.benchmark ?? '',
    benchmark_valor: txt(t?.benchmark_valor),
    populacao: txt(t?.populacao),
    amostra: t?.amostra === null || t?.amostra === undefined ? '' : String(t.amostra),
    segunda_amostra: t?.segunda_amostra ?? false,
    observacao: t?.observacao ?? '',
  }
}

const TONE_NIVEL: Record<Nivel, 'success' | 'primary' | 'warning'> = { 3: 'success', 2: 'primary', 1: 'warning' }

export function TesteExatidaoModal(props: Props) {
  // remonta a cada abertura para começar com os valores do teste
  if (!props.open) return null
  return <TesteExatidaoForm key={props.teste?.id ?? 'novo'} {...props} />
}

function TesteExatidaoForm({ open, onClose, informacao, auditoriaId, indicadorId, ac, faixas, teste, proximaOrdem, onSubmit }: Props) {
  const [v, setV] = useState<Campos>(() => inicial(teste, proximaOrdem))
  const catalogo = useFetch(() => api.catalogoTestes(auditoriaId, indicadorId), [auditoriaId, indicadorId])
  const sugerido = catalogo.data?.find((t) => t.ts === v.ts.trim()) ?? null
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const set = <K extends keyof Campos>(k: K, val: Campos[K]) => setV((x) => ({ ...x, [k]: val }))

  const declarado = parseNumberBR(v.valor_declarado)
  const apurado = parseNumberBR(v.valor_apurado)
  const desvioCalc = desvioPercentual(declarado, apurado)
  const desvio = desvioCalc ?? parseNumberBR(v.desvio_informado)
  const nivel = v.executado ? nivelExatidao(desvio, faixas) : null
  const acNivel = ac === 2 || ac === 3 ? (ac as Nivel) : null
  const calc = useMemo(
    () => amostraSubstantiva(parseNumberBR(v.benchmark_valor), parseNumberBR(v.populacao), acNivel, v.segunda_amostra),
    [v.benchmark_valor, v.populacao, acNivel, v.segunda_amostra],
  )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErro(null)
    const ordem = Number(v.ordem)
    if (!Number.isInteger(ordem) || ordem < 1 || ordem > 99) return setErro('Ordem deve ser um número de 1 a 99')
    if (v.executado && (v.valor_declarado.trim() !== '') !== (v.valor_apurado.trim() !== '')) {
      return setErro('Informe o valor declarado E o valor apurado (ou deixe os dois vazios e informe o desvio %)')
    }
    for (const [campo, rotulo] of [
      ['valor_declarado', 'Valor declarado'],
      ['valor_apurado', 'Valor apurado'],
      ['desvio_informado', 'Desvio (%)'],
      ['benchmark_valor', 'Valor do benchmark'],
      ['populacao', 'População'],
    ] as const) {
      const n = parseNumberBR(v[campo])
      if (v[campo].trim() !== '' && (n === null || Number.isNaN(n))) return setErro(`${rotulo}: número inválido`)
    }
    const amostra = v.amostra.trim() === '' ? null : Number(v.amostra)
    if (amostra !== null && (!Number.isInteger(amostra) || amostra < 0)) return setErro('Amostra deve ser um número inteiro')
    setEnviando(true)
    try {
      await onSubmit({
        indicador_id: indicadorId,
        ordem,
        ts: v.ts.trim() || null,
        procedimento: v.procedimento.trim() || null,
        executado: v.executado,
        valor_declarado: v.executado ? declarado : null,
        valor_apurado: v.executado ? apurado : null,
        desvio_informado: v.executado && desvioCalc === null ? parseNumberBR(v.desvio_informado) : null,
        benchmark: v.benchmark.trim() || null,
        benchmark_valor: parseNumberBR(v.benchmark_valor),
        populacao: parseNumberBR(v.populacao),
        amostra,
        segunda_amostra: v.segunda_amostra,
        observacao: v.observacao.trim() || null,
      })
      onClose()
    } catch (e2) {
      setErro(errorMessage(e2))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!enviando}
      size="lg"
      icon={FlaskConical}
      title={teste ? `Editar teste de exatidão${teste.ts ? ` · ${teste.ts}` : ''}` : 'Novo teste de exatidão'}
      description={informacao}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={enviando}>
            Cancelar
          </Button>
          <Button type="submit" form="form-teste-exatidao" loading={enviando}>
            {teste ? 'Salvar teste' : 'Adicionar teste'}
          </Button>
        </>
      }
    >
      <form id="form-teste-exatidao" onSubmit={submit} className="space-y-5">
        {erro && <p className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger-ink">{erro}</p>}

        {!!catalogo.data?.length && (
          <Field
            label="Teste do Guia (Anexo IX)"
            help={
              sugerido
                ? [sugerido.condicao, sugerido.confianca ? `aplica-se à confiança ${sugerido.confianca.replace('media', 'média')}` : null]
                    .filter(Boolean)
                    .join(' · ') || 'Preenche o código e o procedimento'
                : 'Escolha um teste previsto no Guia para preencher o código e o procedimento'
            }
          >
            <Select
              value={sugerido?.ts ?? ''}
              onChange={(e) => {
                const t = catalogo.data?.find((x) => x.ts === e.target.value)
                if (!t) return
                setV((x) => ({ ...x, ts: t.ts, procedimento: x.procedimento.trim() ? x.procedimento : (t.descricao ?? '') }))
              }}
              placeholder="Selecione…"
              options={catalogo.data.map((t) => ({
                value: t.ts,
                label: `${t.ts} — ${(t.descricao ?? t.grupo ?? '').slice(0, 90)}${(t.descricao ?? '').length > 90 ? '…' : ''}`,
              }))}
            />
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-[6rem_8rem_1fr]">
          <Field label="Ordem" help="Posição no fluxo">
            <Input inputMode="numeric" value={v.ordem} onChange={(e) => set('ordem', e.target.value)} />
          </Field>
          <Field label="Teste (TS)" help="Ex.: TS36">
            <Input value={v.ts} onChange={(e) => set('ts', e.target.value.toUpperCase())} maxLength={30} />
          </Field>
          <Field label="Executado?" help="Sem dados para o teste → desligue (exatidão baixa se nenhum for executado)">
            <Switch checked={v.executado} onChange={(c) => set('executado', c)} label={v.executado ? 'Sim' : 'Não foi possível executar'} />
          </Field>
        </div>

        <Field label="Procedimento executado" help="Descreva o teste (obrigatório no relatório quando diferente do Guia)">
          <Textarea value={v.procedimento} onChange={(e) => set('procedimento', e.target.value)} minRows={2} />
        </Field>

        {v.executado && (
          <fieldset className="space-y-3 rounded-xl border border-border p-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-subtle">Resultado (Guia, Tabela 11)</legend>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Valor declarado ao SNIS/SINISA">
                <Input inputMode="decimal" value={v.valor_declarado} onChange={(e) => set('valor_declarado', e.target.value)} />
              </Field>
              <Field label="Valor apurado / recalculado">
                <Input inputMode="decimal" value={v.valor_apurado} onChange={(e) => set('valor_apurado', e.target.value)} />
              </Field>
              <Field label="Ou desvio apurado (%)" help="Ex.: desvio da amostra sobre o valor testado">
                <Input
                  inputMode="decimal"
                  suffix="%"
                  value={desvioCalc !== null ? fmtDec(desvioCalc, 2) : v.desvio_informado}
                  disabled={desvioCalc !== null}
                  onChange={(e) => set('desvio_informado', e.target.value)}
                />
              </Field>
            </div>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              Desvio: <strong className="tabular-nums text-fg">{desvio === null ? '—' : `${fmtDec(desvio, 2)}%`}</strong>
              {nivel && (
                <Badge tone={TONE_NIVEL[nivel]}>
                  Exatidão {rotuloNivelF(nivel).toLowerCase()} ({nivel})
                </Badge>
              )}
              <span className="text-xs text-subtle">
                Faixas da auditoria: alta até {fmtDec(faixas.altoMax, 1)}% · média até {fmtDec(faixas.medioMax, 1)}%
              </span>
            </p>
          </fieldset>
        )}

        <fieldset className="space-y-3 rounded-xl border border-border p-4">
          <legend className="flex items-center gap-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-subtle">
            <Calculator size={13} aria-hidden /> Amostragem (Guia, Figuras 13 e 14)
          </legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Benchmark (Tabela 12)">
              <Select
                value={v.benchmark}
                onChange={(e) => set('benchmark', e.target.value)}
                placeholder="Selecione…"
                options={BENCHMARKS_MATERIALIDADE.map((b) => ({ value: `${b.codigo} - ${b.descricao}`, label: `${b.grupo}: ${b.codigo}` }))}
              />
            </Field>
            <Field label="Valor do benchmark">
              <Input inputMode="decimal" value={v.benchmark_valor} onChange={(e) => set('benchmark_valor', e.target.value)} />
            </Field>
            <Field label="População (soma dos registros)">
              <Input inputMode="decimal" value={v.populacao} onChange={(e) => set('populacao', e.target.value)} />
            </Field>
          </div>
          {acNivel === null ? (
            <p className="text-xs text-subtle">Disponível quando a confiança da informação for 2 ou 3.</p>
          ) : calc ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-surface-2/70 px-3 py-2 text-sm">
              <span>
                Redução <strong>{calc.reducao}%</strong> (confiança {acNivel})
              </span>
              <span>
                Materialidade <strong className="tabular-nums">{fmtDec(calc.materialidade, 2)}</strong>
              </span>
              <span>
                Múltiplo <strong className="tabular-nums">{fmtDec(calc.multiplo, 1)}</strong> → {calc.multiploTabela}x
              </span>
              <span>
                Amostra <strong className="tabular-nums">{fmtInt(calc.amostra)}</strong>
              </span>
              <Button size="sm" variant="outline" type="button" onClick={() => set('amostra', String(calc.amostra))}>
                Usar
              </Button>
            </div>
          ) : (
            <p className="text-xs text-subtle">Informe o valor do benchmark e a população para calcular a amostra.</p>
          )}
          <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
            <Field label="Amostra testada">
              <Input inputMode="numeric" value={v.amostra} onChange={(e) => set('amostra', e.target.value)} />
            </Field>
            <Field label="Segunda amostra?" help="Ampliação única: dobra a amostra e descarta o resultado da primeira">
              <Switch checked={v.segunda_amostra} onChange={(c) => set('segunda_amostra', c)} label={v.segunda_amostra ? 'Sim' : 'Não'} />
            </Field>
          </div>
        </fieldset>

        <Field label="Observação / conclusão">
          <Textarea value={v.observacao} onChange={(e) => set('observacao', e.target.value)} minRows={2} />
        </Field>
      </form>
    </Modal>
  )
}
