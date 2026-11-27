import { Component, type ReactNode } from 'react'
import { Card } from '../ui/Card'
import { ErrorState } from '../ui/Feedback'

interface State {
  error: Error | null
}

/** Isola falhas de uma página (ex.: chunk não carregado após nova versão). */
export class RouteErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const chunk = /dynamically imported module|Failed to fetch|Loading chunk|Importing a module script failed/i.test(error.message)
    return (
      <Card className="mx-auto max-w-2xl">
        <ErrorState
          title="Não foi possível abrir esta página"
          message={chunk ? 'Uma nova versão do sistema pode ter sido publicada. Recarregue a página.' : error.message}
          onRetry={() => window.location.reload()}
        />
      </Card>
    )
  }
}
