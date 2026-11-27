import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

export interface FetchState<T> {
  data: T | null
  /** true na primeira carga e quando `deps` mudam (mostre skeleton). */
  loading: boolean
  /** true durante `reload()` com dados já carregados (recarrega sem piscar). */
  refreshing: boolean
  error: string | null
  /** Recarrega mantendo os dados atuais na tela. */
  reload: () => Promise<void>
  /** Atualização otimista/local dos dados. */
  setData: Dispatch<SetStateAction<T | null>>
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e ?? 'Erro desconhecido')
}

/** Busca dados com `fn` sempre que `deps` mudam. Respostas antigas (corridas) são descartadas. */
export function useFetch<T>(fn: () => Promise<T>, deps: unknown[] = []): FetchState<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fnRef = useRef(fn)
  const seq = useRef(0)
  const loaded = useRef(false)

  useEffect(() => {
    fnRef.current = fn
  })

  const exec = useCallback(async (soft: boolean) => {
    const id = ++seq.current
    if (soft) {
      setRefreshing(true)
    } else {
      setLoading(true)
      setError(null)
    }
    try {
      const d = await fnRef.current()
      if (id !== seq.current) return
      loaded.current = true
      setData(d)
      setError(null)
    } catch (e) {
      if (id !== seq.current) return
      setError(errorMessage(e))
    } finally {
      if (id === seq.current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    void exec(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  const reload = useCallback(() => exec(loaded.current), [exec])

  return { data, loading, refreshing, error, reload, setData }
}
