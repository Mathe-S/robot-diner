import { Component, type ReactNode } from 'react'

/** A crash in one screen leaves a way out instead of an empty page. Code is safe: it is saved on disk. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null }
  static getDerivedStateFromError(error: Error) { return { error } }
  override render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="center">
        <h1>Something fell off the shelf</h1><p>{this.state.error.message}</p>
        <div className="row"><button className="button main" onClick={() => location.reload()}>Load the page again</button><a className="button" href="/">Back to town</a></div>
      </main>
    )
  }
}
