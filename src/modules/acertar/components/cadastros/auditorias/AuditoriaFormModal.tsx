import { useEffect, useMemo, useState } from 'react'
import { FolderKanban, FolderPlus } from 'lucide-react'
import { api, STATUS_AUDITORIA, type Auditoria, type AuditoriaInput, type MembroEquipe } from '../../../lib/api'
import { FAIXAS_EXATIDAO_PADRAO, METODOLOGIAS, VERSOES_GUIA, type Metodologia, type VersaoGuia } from '../../../lib/metodologia'
import { useFetch } from '../../../lib/useFetch'
import { FormModal, type FormField } from '../../ui'
import { REF_CONFIG } from '../refConfig'
import { useRefQuickCreate } from '../useRefQuickCreate'

export interface AuditoriaFormModalProps {
  open: boolean
  onClose: () => void
  /** Auditoria em edição (null = criação). */
  editing: Auditoria | null
  /** Valores iniciais na criação (ex.: "nova a partir desta"). */
  preset?: Partial<AuditoriaInput> | null
  /** Todas as auditorias (opções de "copiar de"). */
  auditorias: Auditoria[]
  onSaved: (a: Auditoria, created: boolean, copiouDe: number | null) => void | Promise<void>
}

async function loadRefs() {
  const [prestadoras, municipios, agencias] = await Promise.all([
    api.ref.listar('prestadoras'),
    api.ref.listar('municipios'),
    api.ref.listar('agencias'),
  ])
  return { prestadoras, municipios, agencias }
}

/** Equipe ↔ texto "Nome — Função" (uma pessoa por linha). */
const equipeTexto = (l: MembroEquipe[]) => l.map((p) => (p.funcao ? `${p.nome} — ${p.funcao}` : p.nome)).join('\n')

function lerEquipe(texto: string | null): MembroEquipe[] {
  return (texto ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [nome, ...resto] = l.split(/\s+[—–-]\s+/)
      return { nome: nome.trim(), funcao: resto.join(' - ').trim() }
    })
}

/** Ano atual e data de hoje (YYYY-MM-DD, fuso local) — padrões da criação. */
function hoje() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return { ano: d.getFullYear(), iso: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}` }
}

/** Formulário de auditoria: prestadora/município/agência com cadastro rápido, ano, status, data e cópia de CTs/TSs. */
export function AuditoriaFormModal({ open, onClose, editing, preset, auditorias, onSaved }: AuditoriaFormModalProps) {
  const refs = useFetch(loadRefs, [])
  const [padrao] = useState(hoje)
  const { reload: reloadRefs } = refs
  const quick = useRefQuickCreate(refs.data ?? undefined)
  const { optionCreator } = quick

  // listas sempre frescas ao abrir (podem ter mudado em Cadastros)
  useEffect(() => {
    if (open) void reloadRefs()
  }, [open, reloadRefs])

  const fields = useMemo<FormField[]>(() => {
    const r = refs.data
    const after = () => void reloadRefs()
    const fonte = auditorias.filter((a) => a.total_solicitacoes + a.total_evidencias > 0)
    const list: FormField[] = [
      {
        name: 'prestadora_id',
        label: 'Prestadora',
        type: 'combobox',
        required: true,
        colSpan: 2,
        placeholder: r ? 'Selecione a prestadora' : 'Carregando…',
        options: (r?.prestadoras ?? []).map(REF_CONFIG.prestadoras.option),
        onCreateOption: optionCreator('prestadoras', after),
        createLabel: 'Cadastrar prestadora',
      },
      {
        name: 'municipio_id',
        label: 'Município',
        type: 'combobox',
        required: true,
        placeholder: r ? 'Selecione o município' : 'Carregando…',
        options: (r?.municipios ?? []).map(REF_CONFIG.municipios.option),
        onCreateOption: optionCreator('municipios', after),
        createLabel: 'Cadastrar município',
      },
      {
        name: 'agencia_id',
        label: 'Agência reguladora',
        type: 'combobox',
        required: true,
        placeholder: r ? 'Selecione a agência' : 'Carregando…',
        options: (r?.agencias ?? []).map(REF_CONFIG.agencias.option),
        onCreateOption: optionCreator('agencias', after),
        createLabel: 'Cadastrar agência',
      },
      {
        name: 'ano',
        label: 'Ano de referência',
        type: 'int',
        required: true,
        min: 1900,
        max: 2100,
        placeholder: 'Ex.: 2024',
      },
      { name: 'iniciada_em', label: 'Iniciada em', type: 'date', required: true },
      {
        name: 'status',
        label: 'Status',
        type: 'segmented',
        colSpan: 2,
        options: STATUS_AUDITORIA.map((s) => ({ value: s, label: s })),
      },
      // ---- metodologia (Guia de Auditoria e Certificação, out/2023) ----
      {
        name: 'metodologia',
        label: 'Metodologia',
        type: 'select',
        colSpan: 2,
        placeholder: editing ? undefined : 'Padrão pelo ano (2023 a 2025: transição SNIS → SINISA)',
        options: METODOLOGIAS.map((m) => ({ value: m.value, label: m.label })),
        help: 'Na transição SNIS → SINISA (anos de referência 2023 a 2025) a exatidão não é avaliada e a certificação é 1, 2 ou 3.',
      },
      {
        name: 'versao_guia',
        label: 'Numeração dos CTs',
        type: 'select',
        colSpan: 2,
        options: VERSOES_GUIA.map((v) => ({ value: v.value, label: v.label })),
        help: 'Auditorias importadas da plataforma Acertar usam a numeração anterior (120 CTs); as novas, a do Guia 2023.',
      },
      {
        name: 'exatidao_alto_max',
        label: 'Exatidão alta: desvio até (%)',
        type: 'number',
        min: 0,
        max: 10,
        help: 'Guia, Figura 12: padrão 2%',
      },
      {
        name: 'exatidao_medio_max',
        label: 'Exatidão média: desvio até (%)',
        type: 'number',
        min: 0,
        max: 10,
        help: 'Padrão 5%; o Guia permite até 10%',
        validate: (v, all) =>
          v !== null && all.exatidao_alto_max !== null && Number(v) <= Number(all.exatidao_alto_max)
            ? 'Deve ser maior que o limite da exatidão alta'
            : null,
      },
      {
        name: 'df_auditadas',
        label: 'Demonstrações financeiras auditadas por auditor independente',
        type: 'switch',
        colSpan: 2,
      },
      { name: 'parecer_com_ressalvas', label: 'Parecer do auditor com ressalvas', type: 'switch' },
      { name: 'usa_auditoria_interna', label: 'Usa trabalhos da auditoria interna (NBC TA 610)', type: 'switch' },
      {
        name: 'equipe',
        label: 'Equipe de auditoria (relatório)',
        type: 'textarea',
        colSpan: 2,
        placeholder: 'Uma pessoa por linha: Nome — Função',
        help: 'Ex.: Maria Silva — Auditora',
      },
      { name: 'relatorio_em', label: 'Data do relatório', type: 'date' },
      {
        name: 'observacoes',
        label: 'Observações para o relatório',
        type: 'textarea',
        colSpan: 2,
        help: 'Justificativas e limitações (ex.: não uso do parecer do auditor independente, testes fora do Guia).',
      },
    ]
    if (!editing && fonte.length) {
      list.push({
        name: 'copiar_de',
        label: 'Copiar CTs e TSs de',
        type: 'select',
        colSpan: 2,
        placeholder: 'Não copiar — começar com a auditoria vazia',
        options: fonte.map((a) => ({
          value: a.id,
          label: `${a.prestadora_sigla} · ${a.municipio}/${a.uf} · ${a.ano} — ${a.total_solicitacoes} CTs, ${a.total_evidencias} TSs`,
        })),
        help: 'Copia a lista de solicitações e evidências com status Pendente (sem observações nem anexos).',
      })
    }
    return list
  }, [refs.data, auditorias, editing, optionCreator, reloadRefs])

  const initial = useMemo<Record<string, unknown>>(() => {
    if (editing) {
      return {
        prestadora_id: editing.prestadora_id,
        municipio_id: editing.municipio_id,
        agencia_id: editing.agencia_id,
        ano: editing.ano,
        status: editing.status,
        iniciada_em: editing.iniciada_em_iso,
        metodologia: editing.metodologia,
        versao_guia: editing.versao_guia,
        exatidao_alto_max: editing.exatidao_alto_max,
        exatidao_medio_max: editing.exatidao_medio_max,
        df_auditadas: editing.df_auditadas,
        parecer_com_ressalvas: editing.parecer_com_ressalvas,
        usa_auditoria_interna: editing.usa_auditoria_interna,
        equipe: equipeTexto(editing.equipe),
        relatorio_em: editing.relatorio_em_iso,
        observacoes: editing.observacoes,
      }
    }
    // cadastro único → já vem selecionado
    const unico = <T extends { id: number }>(l?: T[]) => (l?.length === 1 ? l[0].id : null)
    return {
      prestadora_id: unico(refs.data?.prestadoras),
      municipio_id: unico(refs.data?.municipios),
      agencia_id: unico(refs.data?.agencias),
      ano: padrao.ano,
      status: 'Em execução',
      iniciada_em: padrao.iso,
      copiar_de: null,
      metodologia: '',
      versao_guia: '2023',
      exatidao_alto_max: FAIXAS_EXATIDAO_PADRAO.altoMax,
      exatidao_medio_max: FAIXAS_EXATIDAO_PADRAO.medioMax,
      df_auditadas: false,
      parecer_com_ressalvas: false,
      usa_auditoria_interna: false,
      equipe: '',
      relatorio_em: null,
      observacoes: null,
      ...preset,
    }
  }, [editing, preset, refs.data, padrao])

  return (
    <>
      <FormModal
        open={open}
        onClose={onClose}
        size="lg"
        icon={editing ? FolderKanban : FolderPlus}
        title={editing ? 'Editar auditoria' : 'Nova auditoria'}
        description={
          editing
            ? `${editing.prestadora_sigla} · ${editing.municipio}/${editing.uf} · ${editing.ano}`
            : 'Escolha a prestadora, o município, a agência e o ano de referência. Não encontrou na lista? Digite para cadastrar.'
        }
        fields={fields}
        initial={initial}
        submitLabel={editing ? 'Salvar alterações' : 'Criar auditoria'}
        successMessage={editing ? 'Auditoria atualizada' : 'Auditoria criada e selecionada'}
        onSubmit={async (v) => {
          const body: AuditoriaInput = {
            prestadora_id: v.prestadora_id,
            municipio_id: v.municipio_id,
            agencia_id: v.agencia_id,
            ano: v.ano,
            status: v.status,
            iniciada_em: v.iniciada_em,
            metodologia: (v.metodologia as Metodologia) || undefined,
            // copiando de outra auditoria, o servidor mantém a numeração de CTs da origem
            versao_guia: !editing && v.copiar_de ? undefined : (v.versao_guia as VersaoGuia) || undefined,
            exatidao_alto_max: v.exatidao_alto_max ?? FAIXAS_EXATIDAO_PADRAO.altoMax,
            exatidao_medio_max: v.exatidao_medio_max ?? FAIXAS_EXATIDAO_PADRAO.medioMax,
            df_auditadas: !!v.df_auditadas,
            parecer_com_ressalvas: !!v.parecer_com_ressalvas,
            usa_auditoria_interna: !!v.usa_auditoria_interna,
            equipe: lerEquipe(v.equipe as string | null),
            relatorio_em: (v.relatorio_em as string | null) ?? null,
            observacoes: (v.observacoes as string | null) ?? null,
          }
          if (editing) {
            await onSaved(await api.atualizarAuditoria(editing.id, body), false, null)
          } else {
            const copiar = (v.copiar_de as number | null) ?? null
            await onSaved(await api.criarAuditoria({ ...body, copiar_de: copiar }), true, copiar)
          }
        }}
      />
      {quick.element}
    </>
  )
}
