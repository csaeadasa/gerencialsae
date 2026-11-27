import { Link2 } from 'lucide-react'
import { pluralize } from '../../lib/format'
import { Badge } from '../ui'

/** Nº de registros que usam um cadastro ("Livre" quando pode ser excluído). */
export function EmUsoBadge({ n, usoEm }: { n: number; usoEm: string }) {
  return n > 0 ? (
    <Badge tone="primary" icon={Link2} title={`Usado em ${pluralize(n, 'registro')} (${usoEm})`}>
      {n}
    </Badge>
  ) : (
    <Badge tone="neutral" title="Sem uso — pode ser excluído">
      Livre
    </Badge>
  )
}
