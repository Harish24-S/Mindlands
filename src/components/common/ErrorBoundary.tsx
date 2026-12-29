import { Component, type ErrorInfo, type ReactNode } from 'react'

/** A page file that couldn't be downloaded: offline, or the connection dropped. Each browser words it differently. */
const isLoadError = (e: Error) => /dynamically imported module|importing a module script|module script failed|loading chunk/i.test(e.message)

interface Props {
  children: ReactNode
  /** When this changes (another page), an earlier error is forgotten. */
  resetKey?: string
}
interface State {
  error: Error | null
  at: string | undefined
}

/**
 * Catches a crash and offers a way out. One wraps the whole app; another wraps just the page, so a page
 * that fails leaves the header and menus working and moving to another page clears the error.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, at: this.props.resetKey }
  /** Not a `key` on the element: remounting would drop the old page before the next one has loaded. */
  static getDerivedStateFromProps(props: Props, state: State): State | null {
    return props.resetKey === state.at ? null : { error: null, at: props.resetKey }
  }
  static getDerivedStateFromError(error: Error) {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Mindlands crashed:', error, info.componentStack)
  }
  render() {
    const { error } = this.state
    if (!error) return this.props.children
    const offline = isLoadError(error)
    return (
      <div className="flex items-center justify-center p-6 min-h-[50svh]" role="alert">
        <div className="card p-8 phone:p-6 max-w-md text-center">
          <h1 className="text-2xl font-bold text-white">{offline ? 'This page didn’t load' : 'Something went wrong'}</h1>
          <p className="text-ink-200 mt-2">
            {offline
              ? 'Check your connection, then try again. Your progress is saved on this device.'
              : 'Your progress is saved on this device. Reloading usually fixes it.'}
          </p>
          {!offline && (
            <details className="mt-4 text-left text-sm text-ink-300">
              <summary className="cursor-pointer min-h-11 flex items-center">Technical details</summary>
              <pre className="text-xs bg-black/30 rounded-xl p-3 overflow-auto max-h-32">{error.message}</pre>
            </details>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-2.5">
            <button type="button" className="btn-primary" onClick={() => window.location.reload()}>
              {offline ? 'Try again' : 'Reload'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => window.location.assign(import.meta.env.BASE_URL)}>
              Back to the dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }
}
