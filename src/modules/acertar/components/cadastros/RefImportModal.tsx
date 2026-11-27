import { api, type ImportResult, type RefImportRow, type RefTipo } from '../../lib/api'
import { ImportModal } from '../ui'
import { REF_CONFIG, type RefConfig } from './refConfig'

export interface RefImportModalProps<K extends RefTipo> {
  tipo: K
  open: boolean
  onClose: () => void
  onDone?: (r: ImportResult) => void
}

/** Importação em lote (CSV/XLSX/colar) de um cadastro de referência. */
export function RefImportModal<K extends RefTipo>({ tipo, open, onClose, onDone }: RefImportModalProps<K>) {
  const cfg: RefConfig<K> = REF_CONFIG[tipo]
  const plural = cfg.label.toLowerCase()
  const chave = cfg.keyColumns
    .map((k) => cfg.importColumns.find((c) => c.key === k)?.label ?? k)
    .join(' + ')

  return (
    <ImportModal
      open={open}
      onClose={onClose}
      title={`Importar ${plural}`}
      entityLabel={plural}
      columns={cfg.importColumns}
      keyColumns={cfg.keyColumns}
      templateName={`modelo-${tipo}`}
      description={
        <>
          Identificação pel{cfg.keyColumns.length > 1 ? 'a combinação' : 'a coluna'} <strong className="font-semibold text-fg">{chave}</strong>
          : {cfg.feminino ? 'as' : 'os'} {plural} já cadastrad{cfg.feminino ? 'as' : 'os'} podem ser atualizad{cfg.feminino ? 'as' : 'os'}.
        </>
      }
      onImport={(rows, modo) => api.ref.importar(tipo, rows as unknown as RefImportRow<K>[], modo)}
      onDone={onDone}
    />
  )
}
