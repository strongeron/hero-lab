import { Component, type ReactNode } from 'react'

/** Last line of defence around the lab. Without it React unmounts the root on
 *  any render error and the visitor gets an empty dark page. The common cause
 *  is a lazy chunk (Design Panel, Recipe) that 404s because the tab outlived a
 *  redeploy, so the recovery is a reload. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: unknown) {
    console.error(error)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main role="alert" className="min-h-dvh flex flex-col items-center justify-center gap-4 p-6 text-center bg-lab-canvas text-lab-fg">
        <h1 className="m-0 text-lab-md font-semibold">Hero Lab stopped working</h1>
        <p className="m-0 max-w-sm text-lab-sm text-lab-fg-muted">
          Something on this page failed to load. If the lab was updated while this tab was open, a reload fetches the new version.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-3 py-1.5 rounded-lg border border-lab-border bg-lab-fill text-lab-xs font-medium text-lab-fg hover:bg-lab-fill-hover cursor-pointer transition-colors lab-focus"
        >
          Reload the lab
        </button>
      </main>
    )
  }
}
