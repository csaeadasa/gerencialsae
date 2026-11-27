import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Database, Plus, Upload } from 'lucide-react'
import { api, REF_TIPOS, type RefMap, type RefTipo } from '../lib/api'
import { useFetch } from '../lib/useFetch'
import { useQueryFlag } from '../lib/useQueryFlag'
import { Button, PageHeader, Tabs } from '../components/ui'
import { REF_CONFIG, novoLabel } from '../components/cadastros/refConfig'
import { RefFormModal } from '../components/cadastros/RefFormModal'
import { RefImportModal } from '../components/cadastros/RefImportModal'
import { RefTable } from '../components/cadastros/RefTable'

async function loadRefs() {
  const [indicadores, processos, prestadoras, municipios, agencias] = await Promise.all([
    api.ref.listar('indicadores'),
    api.ref.listar('processos'),
    api.ref.listar('prestadoras'),
    api.ref.listar('municipios'),
    api.ref.listar('agencias'),
  ])
  return { indicadores, processos, prestadoras, municipios, agencias }
}

const isTipo = (v: string | null): v is RefTipo => !!v && (REF_TIPOS as string[]).includes(v)

interface FormState {
  tipo: RefTipo
  row: RefMap[RefTipo] | null
  open: boolean
}

export default function Cadastros() {
  const [params, setParams] = useSearchParams()
  const raw = params.get('aba')
  const aba: RefTipo = isTipo(raw) ? raw : 'indicadores'
  const cfg = REF_CONFIG[aba]
  const Icon = cfg.icon

  const refs = useFetch(loadRefs, [])
  const [form, setForm] = useState<FormState | null>(null)
  const [imp, setImp] = useState<{ tipo: RefTipo; open: boolean } | null>(null)
  const [highlight, setHighlight] = useState<{ tipo: RefTipo; id: number } | null>(null)

  // atalhos ?novo=1 / ?importar=1 (com ?aba=…): abrem o formulário/importação da aba e limpam a URL
  const { active: novoAtivo, clear: limparNovo } = useQueryFlag('novo')
  const { active: importarAtivo, clear: limparImportar } = useQueryFlag('importar')
  const [flagsVistas, setFlagsVistas] = useState({ novo: false, importar: false })
  if (flagsVistas.novo !== novoAtivo || flagsVistas.importar !== importarAtivo) {
    setFlagsVistas({ novo: novoAtivo, importar: importarAtivo })
    if (novoAtivo && !flagsVistas.novo) setForm({ tipo: aba, row: null, open: true })
    if (importarAtivo && !flagsVistas.importar) setImp({ tipo: aba, open: true })
  }
  useEffect(() => {
    if (novoAtivo) limparNovo()
  }, [novoAtivo, limparNovo])
  useEffect(() => {
    if (importarAtivo) limparImportar()
  }, [importarAtivo, limparImportar])

  const setAba = (k: RefTipo) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.set('aba', k)
        return next
      },
      { replace: true },
    )

  const abrirNovo = () => setForm({ tipo: aba, row: null, open: true })
  const abrirImportar = () => setImp({ tipo: aba, open: true })

  return (
    <>
      <PageHeader
        title="Cadastros"
        description="Tabelas de referência usadas nas auditorias."
        icon={Database}
        actions={
          <>
            <Button variant="outline" icon={Upload} onClick={abrirImportar}>
              Importar
            </Button>
            <Button icon={Plus} onClick={abrirNovo}>
              {novoLabel(cfg)}
            </Button>
          </>
        }
      />

      <Tabs<RefTipo>
        aria-label="Tipos de cadastro"
        value={aba}
        onChange={setAba}
        className="mb-4"
        tabs={REF_TIPOS.map((k) => ({
          key: k,
          label: REF_CONFIG[k].label,
          icon: REF_CONFIG[k].icon,
          count: refs.data ? refs.data[k].length : null,
        }))}
      />

      <div key={aba} role="tabpanel" aria-label={cfg.label} className="animate-fade-up">
        <p className="mb-4 flex items-start gap-2 text-sm leading-relaxed text-muted">
          <Icon size={16} aria-hidden className="mt-0.5 shrink-0 text-primary-ink" />
          <span>
            {cfg.description}{' '}
            <span className="text-subtle">Clique numa linha para editar; itens em uso não podem ser excluídos.</span>
          </span>
        </p>
        <RefTable
          tipo={aba}
          rows={refs.data?.[aba]}
          loading={refs.loading}
          error={refs.error}
          onRetry={() => void refs.reload()}
          onNew={abrirNovo}
          onImport={abrirImportar}
          onEdit={(row) => setForm({ tipo: aba, row, open: true })}
          onChanged={refs.reload}
          highlightId={highlight?.tipo === aba ? highlight.id : null}
        />
      </div>

      {form && (
        <RefFormModal
          tipo={form.tipo}
          open={form.open}
          editing={form.row}
          defaults={REF_CONFIG[form.tipo].fromText('')}
          rows={refs.data?.[form.tipo]}
          onClose={() => setForm((f) => f && { ...f, open: false })}
          onSaved={async (row) => {
            setHighlight({ tipo: form.tipo, id: row.id })
            await refs.reload()
          }}
        />
      )}

      {imp && (
        <RefImportModal
          tipo={imp.tipo}
          open={imp.open}
          onClose={() => setImp((s) => s && { ...s, open: false })}
          onDone={() => void refs.reload()}
        />
      )}
    </>
  )
}
