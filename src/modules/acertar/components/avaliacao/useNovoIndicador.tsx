import { useCallback, useMemo, useRef, useState } from 'react'
import { Database } from 'lucide-react'
import { api, type Indicador } from '../../lib/api'
import { normalize } from '../../lib/format'
import { FormModal, type FieldOption, type FormField } from '../ui'
import { indicadorLabel } from './shared'

interface Pending {
  resolve: (o: FieldOption) => void
  reject: (e: Error) => void
}

const SIGLA_RE = /^[a-z]{1,5}\d{1,5}$/i

/** "AG030" → sigla; qualquer outro texto → descrição. */
function guess(text: string): Record<string, string> {
  const t = text.trim()
  return SIGLA_RE.test(t) ? { sigla: t.toUpperCase() } : { descricao: t }
}

/** Fecha listas suspensas abertas (o Combobox que pediu a criação fica por baixo do novo modal). */
function closeOpenPopovers() {
  document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
}

/**
 * Cadastro rápido de indicador a partir do Combobox do formulário de avaliação:
 * `create(texto)` abre um FormModal secundário e resolve com a nova opção (rejeita se cancelado).
 */
export function useNovoIndicador(indicadores: Indicador[] | null, onCreated: (ind: Indicador) => void) {
  const [initial, setInitial] = useState<Record<string, string> | null>(null)
  const pending = useRef<Pending | null>(null)

  const create = useCallback((text: string) => {
    closeOpenPopovers()
    return new Promise<FieldOption>((resolve, reject) => {
      pending.current?.reject(new Error('Cadastro do indicador cancelado'))
      pending.current = { resolve, reject }
      setInitial(guess(text))
    })
  }, [])

  const close = () => {
    pending.current?.reject(new Error('Cadastro do indicador cancelado'))
    pending.current = null
    setInitial(null)
  }

  const grupos = useMemo(() => {
    const set = new Map<string, string>()
    for (const i of indicadores ?? []) if (i.grupo) set.set(normalize(i.grupo), i.grupo)
    return [...set.values()].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((g) => ({ value: g, label: g }))
  }, [indicadores])

  const fields: FormField[] = [
    {
      name: 'sigla',
      label: 'Sigla',
      type: 'text',
      required: true,
      uppercase: true,
      maxLength: 20,
      placeholder: 'Ex.: AG030',
      validate: (v: string | null) =>
        v && (indicadores ?? []).some((i) => i.sigla.toUpperCase() === v) ? 'Já existe um indicador com esta sigla' : null,
    },
    {
      name: 'grupo',
      label: 'Grupo',
      type: 'combobox',
      options: grupos,
      placeholder: 'Selecione ou digite…',
      onCreateOption: async (t) => ({ value: t.trim(), label: t.trim() }),
      createLabel: 'Usar grupo',
    },
    {
      name: 'descricao',
      label: 'Descrição',
      type: 'textarea',
      required: true,
      colSpan: 2,
      maxLength: 300,
      placeholder: 'Ex.: POPULAÇÃO TOTAL ATENDIDA COM ABASTECIMENTO DE ÁGUA',
    },
  ]

  const modal = (
    <FormModal
      open={initial !== null}
      onClose={close}
      title="Novo indicador"
      description="Fica disponível em Cadastros › Indicadores e já é selecionado nesta avaliação."
      icon={Database}
      size="md"
      fields={fields}
      initial={initial ?? undefined}
      submitLabel="Cadastrar indicador"
      successMessage="Indicador cadastrado"
      onSubmit={async (v) => {
        const ind = await api.ref.criar('indicadores', {
          sigla: v.sigla,
          descricao: v.descricao,
          grupo: v.grupo ?? null,
        })
        onCreated(ind)
        pending.current?.resolve({ value: ind.id, label: indicadorLabel(ind) })
        pending.current = null
      }}
    />
  )

  return { create, modal }
}
