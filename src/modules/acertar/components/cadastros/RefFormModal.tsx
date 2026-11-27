import { useMemo } from 'react'
import { api, type RefMap, type RefTipo } from '../../lib/api'
import { FormModal } from '../ui'
import { REF_CONFIG, novoLabel, type RefConfig } from './refConfig'

export interface RefFormModalProps<K extends RefTipo> {
  tipo: K
  open: boolean
  onClose: () => void
  /** Registro em edição (ausente/null = criação). */
  editing?: RefMap[K] | null
  /** Valores iniciais na criação (ex.: texto digitado num combobox). */
  defaults?: Record<string, unknown>
  /** Registros existentes — valida duplicados antes de enviar. */
  rows?: readonly RefMap[K][] | null
  /** Chamado com o registro salvo (já no formato do GET). */
  onSaved: (row: RefMap[K], created: boolean) => void | Promise<void>
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Formulário de criação/edição de um cadastro de referência (campos vindos de REF_CONFIG). */
export function RefFormModal<K extends RefTipo>({ tipo, open, onClose, editing, defaults, rows, onSaved }: RefFormModalProps<K>) {
  const cfg: RefConfig<K> = REF_CONFIG[tipo]
  const fields = useMemo(() => cfg.fields(rows ?? [], editing ?? null), [cfg, rows, editing])
  const fim = cfg.feminino ? 'a' : 'o'

  return (
    <FormModal
      open={open}
      onClose={onClose}
      icon={cfg.icon}
      size="md"
      title={editing ? `Editar ${cfg.singular}` : novoLabel(cfg)}
      description={
        editing
          ? `${cap(cfg.singular)} ${cfg.nomeDe(editing)} — as alterações valem para todos os registros que ${fim} usam.`
          : cfg.description
      }
      fields={fields}
      initial={editing ? cfg.initial(editing) : defaults}
      submitLabel={editing ? 'Salvar alterações' : 'Cadastrar'}
      successMessage={`${cap(cfg.singular)} ${editing ? `atualizad${fim}` : `cadastrad${fim}`}`}
      onSubmit={async (values) => {
        const body = cfg.toInput(values)
        const row = editing ? await api.ref.atualizar(tipo, editing.id, body) : await api.ref.criar(tipo, body)
        await onSaved(row, !editing)
      }}
    />
  )
}
