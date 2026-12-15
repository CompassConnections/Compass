import * as Sentry from '@sentry/nextjs'
import {Component, ErrorInfo, ReactNode} from 'react'
import {Button} from 'web/components/buttons/button'
import WhackABug from 'web/components/game/whack-a-bug'
import {buildLabel} from 'web/lib/build-label'

interface Props {
  children?: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error?: Error
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = {hasError: false}
  }

  static getDerivedStateFromError(error: Error): State {
    return {hasError: true, error}
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    })
    console.error('ErrorBoundary caught an error:', error, errorInfo)
  }

  handleReset = () => {
    this.setState({hasError: false, error: undefined})
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback
      }

      return (
        <div className="flex min-h-screen flex-col items-center justify-center p-4">
          {/* `w-full`, so the column is as wide as the screen allows and no wider: left to its content,
              a long error line widened it past a phone's screen, and the text was cut off on the left
              in the very screenshot that was meant to show it. */}
          <div className="w-full max-w-md text-center">
            <h1 className="mb-4 text-title font-bold text-fg">Something went wrong</h1>
            <p className="mb-6 text-fg-muted">
              We apologize for the inconvenience. An unexpected error occurred.
            </p>
            {this.state.error && (
              <details className="mb-6 text-left">
                <summary className="cursor-pointer text-small text-fg-subtle hover:text-fg-muted">
                  Error details
                </summary>
                <pre className="mt-2 overflow-auto rounded-detail p-2 text-caption break-words whitespace-pre-wrap">
                  {this.state.error.message}
                </pre>
              </details>
            )}
            <div className="flex gap-3 justify-center">
              <Button color="secondary" onClick={this.handleReset}>
                Reload page
              </Button>
              <Button color="secondary" onClick={() => window.location.replace('/')}>
                Go home
              </Button>
            </div>
            {/* Which build this is, outside the folded details: a member's screenshot of this screen
                then says which code crashed. An installed app keeps the code of its release, and the
                crash of 2026-12-13 could not be told apart from a later one by its screenshot. Not
                translated: it is read by whoever gets the screenshot. */}
            <p className="mt-4 text-caption text-fg-subtle" data-testid="error-build-label">
              {buildLabel()}
            </p>
            <div className="max-w-lg mx-auto mt-4">
              <WhackABug />
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
