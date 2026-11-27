import { useCallback, useRef, useState } from 'react'
import type { RefMap, RefTipo } from '../../lib/api'
import type { FieldOption } from '../ui'
import { REF_CONFIG } from './refConfig'
import { RefFormModal } from './RefFormModal'

type RefLists = Partial<{ [K in RefTipo]: readonly RefMap[K][] | null }>

interface Pending {
  tipo: RefTipo
  defaults: Record<string, unknown>
  resolve: (row: RefMap[RefTipo]) => void
  reject: (e: Error) => void
}

/**
 * A lista do Combobox é um Popover (z-70) acima dos modais (z-60): fecha-a (Esc vai só para a camada do topo)
 * antes de abrir o formulário de cadastro por cima do formulário atual.
 */
function closeComboboxList() {
  const el = document.activeElement
  if (el instanceof HTMLElement && el.getAttribute('role') === 'searchbox' && !document.getElementById('root')?.contains(el)) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  }
}

/**
 * Criação rápida de cadastros a partir de um combobox: abre um formulário secundário (pré-preenchido com o texto
 * digitado) e resolve com o registro criado. Renderize `element` uma vez no componente.
 *
 *   const quick = useRefQuickCreate({ prestadoras })
 *   { type: 'combobox', onCreateOption: quick.optionCreator('prestadoras', () => reloadRefs()) }
 */
export function useRefQuickCreate(existing?: RefLists) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [open, setOpen] = useState(false)
  const settled = useRef(false)

  const create = useCallback(<K extends RefTipo>(tipo: K, text: string): Promise<RefMap[K]> => {
    closeComboboxList()
    settled.current = false
    return new Promise<RefMap[K]>((resolve, reject) => {
      setPending({
        tipo,
        defaults: REF_CONFIG[tipo].fromText(text),
        resolve: resolve as (row: RefMap[RefTipo]) => void,
        reject,
      })
      setOpen(true)
    })
  }, [])

  /** `onCreateOption` de um FormField: cria o cadastro e devolve a opção (value = id). */
  const optionCreator = useCallback(
    <K extends RefTipo>(tipo: K, after?: (row: RefMap[K]) => void) =>
      async (text: string): Promise<FieldOption> => {
        const row = await create(tipo, text)
        after?.(row)
        return REF_CONFIG[tipo].option(row)
      },
    [create],
  )

  const element = pending ? (
    <RefFormModal
      tipo={pending.tipo}
      open={open}
      defaults={pending.defaults}
      rows={existing?.[pending.tipo]}
      onClose={() => {
        if (!settled.current) {
          settled.current = true
          pending.reject(new Error('Cadastro cancelado'))
        }
        setOpen(false)
      }}
      onSaved={(row) => {
        settled.current = true
        pending.resolve(row)
      }}
    />
  ) : null

  return { create, optionCreator, element }
}
