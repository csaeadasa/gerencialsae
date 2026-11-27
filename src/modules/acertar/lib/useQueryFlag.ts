import { useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Lê uma flag da URL (ex.: `?novo=1`, `?importar=1`) usada pelos atalhos.
 * `active` é true quando o parâmetro existe e não é "0"/"false"; `clear()` remove-o (sem novo item no histórico).
 *
 *   const novo = useQueryFlag('novo')
 *   useEffect(() => { if (novo.active) { setFormOpen(true); novo.clear() } }, [novo.active])
 */
export function useQueryFlag(name: string): { active: boolean; value: string | null; clear: () => void } {
  const [params, setParams] = useSearchParams()
  const value = params.get(name)
  const active = value !== null && value !== '0' && value !== 'false'

  const clear = useCallback(() => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete(name)
        return next
      },
      { replace: true },
    )
  }, [name, setParams])

  return { active, value, clear }
}
