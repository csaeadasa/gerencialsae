import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, type Auditoria } from './api'
import { errorMessage } from './useFetch'

interface Ctx {
  auditorias: Auditoria[]
  selected: Auditoria | null
  selectedId: number | null
  setSelectedId: (id: number) => void
  /** true só na primeira carga. */
  loading: boolean
  /** true enquanto `reload()` atualiza a lista já carregada. */
  refreshing: boolean
  error: string | null
  /** Recarrega a lista (contadores/progresso) sem piscar a tela. */
  reload: () => Promise<void>
}

const AuditoriaCtx = createContext<Ctx | null>(null)
const KEY = 'acertar_auditoria'

function readSaved(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY))
    return Number.isInteger(v) && v > 0 ? v : null
  } catch {
    return null
  }
}

/** Auditoria selecionada globalmente (um único provider, no layout). */
export function AuditoriaProvider({ children }: { children: ReactNode }) {
  const [auditorias, setAuditorias] = useState<Auditoria[]>([])
  const [selectedId, setSelectedIdState] = useState<number | null>(readSaved)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const loaded = useRef(false)
  const seq = useRef(0)

  // busca a lista (sem setState síncrono: os estados só mudam após a resposta)
  const fetchList = useCallback((): Promise<void> => {
    const id = ++seq.current
    return api
      .auditorias()
      .then((list) => {
        if (id !== seq.current) return
        loaded.current = true
        setAuditorias(list)
        setError(null)
        setSelectedIdState((cur) => {
          if (cur && list.some((a) => a.id === cur)) return cur
          // padrão: a auditoria em execução mais antiga; senão a mais recente
          const def = [...list].reverse().find((a) => a.status === 'Em execução') ?? list[0]
          return def?.id ?? null
        })
      })
      .catch((e: unknown) => {
        if (id === seq.current) setError(errorMessage(e))
      })
      .finally(() => {
        if (id === seq.current) {
          setLoading(false)
          setRefreshing(false)
        }
      })
  }, [])

  useEffect(() => {
    void fetchList()
  }, [fetchList])

  const load = useCallback(async () => {
    if (loaded.current) {
      setRefreshing(true)
    } else {
      setLoading(true)
      setError(null)
    }
    await fetchList()
  }, [fetchList])

  const setSelectedId = useCallback((id: number) => {
    try {
      localStorage.setItem(KEY, String(id))
    } catch {
      /* armazenamento indisponível */
    }
    setSelectedIdState(id)
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      auditorias,
      selected: auditorias.find((a) => a.id === selectedId) ?? null,
      selectedId,
      setSelectedId,
      loading,
      refreshing,
      error,
      reload: load,
    }),
    [auditorias, selectedId, setSelectedId, loading, refreshing, error, load],
  )

  return <AuditoriaCtx.Provider value={value}>{children}</AuditoriaCtx.Provider>
}

export function useAuditoria(): Ctx {
  const ctx = useContext(AuditoriaCtx)
  if (!ctx) throw new Error('useAuditoria deve ser usado dentro de <AuditoriaProvider>')
  return ctx
}
