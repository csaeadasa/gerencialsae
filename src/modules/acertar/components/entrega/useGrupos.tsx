import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { Tag } from 'lucide-react'
import { api, type Indicador, type Processo } from '../../lib/api'
import { useFetch } from '../../lib/useFetch'
import { FormModal, useToast, type FieldOption, type FormField } from '../ui'
import type { GrupoOption, GrupoTipo } from './types'

const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' })

const processoOption = (p: Processo): GrupoOption => ({ value: p.id, label: p.nome, short: p.nome })
const indicadorOption = (i: Indicador): GrupoOption => ({
  value: i.id,
  label: `${i.sigla} — ${i.descricao}`,
  short: i.sigla,
  hint: i.grupo ?? undefined,
})

async function carregar(tipo: GrupoTipo): Promise<GrupoOption[]> {
  if (tipo === 'processos') return (await api.ref.listar('processos')).map(processoOption)
  return (await api.ref.listar('indicadores')).map(indicadorOption)
}

const ordenar = (list: GrupoOption[]) => [...list].sort((a, b) => collator.compare(a.short, b.short))

/** Texto digitado no combobox → valores iniciais do mini-formulário de indicador. */
function palpiteIndicador(texto: string): Record<string, string> {
  const t = texto.trim()
  return /^[a-z]{2,4}\s?\d{2,4}$/i.test(t) ? { sigla: t.replace(/\s/g, '').toUpperCase() } : { descricao: t }
}

interface Pendente {
  resolve: (o: FieldOption) => void
  reject: (e: Error) => void
}

export interface GruposApi {
  options: GrupoOption[]
  byId: Map<number, GrupoOption>
  /** Cria a opção a partir do texto do combobox (processo direto; indicador abre um mini-formulário). */
  criar: (texto: string) => Promise<FieldOption>
  /** Mini-formulário de indicador (renderize na página). */
  modal: ReactNode
}

/** Processos ou indicadores para o formulário/filtro, com criação inline. */
export function useGrupos(tipo: GrupoTipo): GruposApi {
  const toast = useToast()
  const { data, setData } = useFetch<GrupoOption[]>(() => carregar(tipo), [tipo])
  const [miniForm, setMiniForm] = useState<{ open: boolean; initial: Record<string, string> }>({ open: false, initial: {} })
  const pendente = useRef<Pendente | null>(null)

  const options = useMemo(() => data ?? [], [data])
  const byId = useMemo(() => new Map(options.map((o) => [o.value, o])), [options])

  const adicionar = useCallback((o: GrupoOption) => setData((d) => ordenar([...(d ?? []), o])), [setData])

  const criar = useCallback(
    async (texto: string): Promise<FieldOption> => {
      if (tipo === 'processos') {
        const p = await api.ref.criar('processos', { nome: texto.trim() })
        const o = processoOption(p)
        adicionar(o)
        toast.success(`Processo “${p.nome}” cadastrado`)
        return o
      }
      // fecha a lista do combobox (ela ficaria por cima do mini-formulário) e espera o cadastro
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
      pendente.current?.reject(new Error('Cadastro cancelado'))
      return new Promise<FieldOption>((resolve, reject) => {
        pendente.current = { resolve, reject }
        setMiniForm({ open: true, initial: palpiteIndicador(texto) })
      })
    },
    [tipo, adicionar, toast],
  )

  const grupos = useMemo(
    () =>
      [...new Set(options.map((o) => o.hint).filter((g): g is string => !!g))]
        .sort(collator.compare)
        .map((g) => ({ value: g, label: g })),
    [options],
  )

  const fields = useMemo<FormField[]>(
    () => [
      {
        name: 'sigla',
        label: 'Sigla',
        type: 'text',
        required: true,
        uppercase: true,
        maxLength: 20,
        placeholder: 'Ex.: AG012',
        validate: (v: string) =>
          options.some((o) => o.short.toUpperCase() === v) ? `O indicador ${v} já está cadastrado` : null,
      },
      {
        name: 'grupo',
        label: 'Grupo',
        type: 'combobox',
        options: grupos,
        placeholder: 'Selecione ou digite…',
        createLabel: 'Usar',
        onCreateOption: async (t: string) => ({ value: t.trim(), label: t.trim() }),
      },
      {
        name: 'descricao',
        label: 'Descrição',
        type: 'textarea',
        required: true,
        colSpan: 2,
        maxLength: 300,
        placeholder: 'Ex.: VOLUME DE ÁGUA PRODUZIDO',
      },
    ],
    [options, grupos],
  )

  const fechar = () => {
    pendente.current?.reject(new Error('Cadastro cancelado'))
    pendente.current = null
    setMiniForm((m) => ({ ...m, open: false }))
  }

  const modal =
    tipo === 'indicadores' ? (
      <FormModal
        open={miniForm.open}
        onClose={fechar}
        title="Novo indicador"
        description="Cadastre o dado (indicador) para vinculá-lo à evidência. Ele também fica disponível em Cadastros."
        icon={Tag}
        size="md"
        fields={fields}
        initial={miniForm.initial}
        submitLabel="Cadastrar indicador"
        successMessage="Indicador cadastrado"
        onSubmit={async (v) => {
          const ind = await api.ref.criar('indicadores', {
            sigla: v.sigla,
            descricao: v.descricao,
            grupo: v.grupo ?? null,
          })
          const o = indicadorOption(ind)
          adicionar(o)
          pendente.current?.resolve(o)
          pendente.current = null
        }}
      />
    ) : null

  return { options, byId, criar, modal }
}
