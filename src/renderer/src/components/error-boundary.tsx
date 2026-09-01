import { Component, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-6">
          <div className="w-full max-w-md space-y-4 rounded-lg border bg-card p-6 text-center shadow-sm">
            <AlertTriangle className="mx-auto h-10 w-10 text-destructive" />
            <h1 className="text-xl font-semibold">Ein Fehler ist aufgetreten</h1>
            <p className="break-words text-sm text-muted-foreground">
              {this.state.error.message || String(this.state.error)}
            </p>
            <Button
              onClick={() => {
                this.setState({ error: null })
              }}
            >
              Erneut versuchen
            </Button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}