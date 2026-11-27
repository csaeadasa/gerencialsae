import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { FolderKanban, Plus } from 'lucide-react'
import { useAuditoria } from '../../lib/auditoria'
import { Button } from './Button'
import { Card } from './Card'
import { EmptyState, ErrorState } from './Feedback'
import { Skeleton } from './Loading'

/** Renderiza `children` só quando há auditoria selecionada; senão skeleton/erro/CTA para /painel. */
export function RequireAuditoria({ children }: { children: ReactNode }) {
  const { selected, loading, error, reload, auditorias } = useAuditoria()
  const navigate = useNavigate()

  // só bloqueia a página sem lista carregada; falha numa recarga em segundo plano mantém o conteúdo
  if (loading && !auditorias.length) {
    return (
      <div className="space-y-5" aria-busy="true">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[118px] rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    )
  }

  if (error && !auditorias.length) {
    return (
      <Card>
        <ErrorState message={error} onRetry={() => void reload()} />
      </Card>
    )
  }

  if (!selected) {
    const none = !auditorias.length
    return (
      <Card>
        <EmptyState
          icon={FolderKanban}
          title={none ? 'Nenhuma auditoria cadastrada' : 'Selecione uma auditoria'}
          description={
            none
              ? 'Crie a primeira auditoria para começar a registrar avaliações, solicitações e evidências.'
              : 'Escolha a auditoria no seletor do topo da página ou em Auditorias.'
          }
          action={
            none ? (
              <Button icon={Plus} onClick={() => navigate('/painel?novo=1')}>
                Nova auditoria
              </Button>
            ) : (
              <Button variant="outline" icon={FolderKanban} onClick={() => navigate('/painel')}>
                Gerenciar auditorias
              </Button>
            )
          }
        />
      </Card>
    )
  }

  return <>{children}</>
}
