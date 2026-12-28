import { Component, useRef, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { ChevronDown, Plus } from 'lucide-react'
import { HingeMark } from '../illustrations/HingeMark.tsx'
import { exportPrivateReview } from '../io/portable.ts'
import { useSession } from '../state/commands.ts'
import { ConfirmationDialog } from './ConfirmationDialog.tsx'
import { Toast } from './Toast.tsx'

export class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    return
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-xl px-6 py-16 text-center">
          <h1 className="page-title mb-3">Something went wrong</h1>
          <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
            This screen hit an unexpected error. You can return home and start a fresh review without losing your original message.
          </p>
          <a href="/" className="btn-primary">
            Return home
          </a>
        </div>
      )
    }
    return this.props.children
  }
}

export function Shell({ children }: { children: ReactNode }) {
  const { state, dispatch, hasUnsavedWork } = useSession()
  const navigate = useNavigate()
  const [confirmNewOpen, setConfirmNewOpen] = useState(false)
  const detailsRef = useRef<HTMLDetailsElement | null>(null)
  const hasSession = state.session !== null

  function handleNewRequest() {
    if (hasUnsavedWork || hasSession) {
      setConfirmNewOpen(true)
    } else {
      navigate('/')
    }
  }

  function exportReview() {
    if (!state.session) return
    const result = exportPrivateReview(state.session)
    if (!result.ok) dispatch({ type: 'NOTIFY', message: result.error, tone: 'warning' })
  }

  function closeMore() {
    if (detailsRef.current) detailsRef.current.open = false
  }

  return (
    <div className="min-h-dvh flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary"
      >
        Skip to content
      </a>

      <header
        className="sticky top-0 z-40 border-b bg-white no-print"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="mx-auto flex h-[58px] md:h-[72px] max-w-[1280px] items-center justify-between gap-3 px-4 md:px-6 lg:px-10">
          <Link
            to="/"
            className="hinge-mark-link shrink-0 rounded-lg py-1"
            aria-label="ScopeHinge home"
          >
            <HingeMark size={32} />
          </Link>

          {hasSession ? (
            <nav
              aria-label="Review sections"
              className="hidden md:flex items-center gap-6 lg:gap-8 h-full"
            >
              {[
                { to: '/review', label: 'Review' },
                { to: '/brief', label: 'Brief & checklist' },
                { to: '/questions', label: 'Client questions' },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex h-full items-center border-b-[3px] px-1 text-[14px] font-semibold transition-colors ${
                      isActive ? 'border-[var(--color-brand)] text-[var(--color-ink)]' : 'border-transparent text-[var(--color-secondary)] hover:text-[var(--color-ink)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          ) : (
            <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
              <Link to="/demo" className="text-[14px] font-medium text-[var(--color-secondary)] hover:text-[var(--color-ink)]">
                Try an example
              </Link>
              <Link to="/create" className="text-[14px] font-medium text-[var(--color-secondary)] hover:text-[var(--color-ink)]">
                Describe a project
              </Link>
              <Link to="/privacy" className="text-[14px] font-medium text-[var(--color-secondary)] hover:text-[var(--color-ink)]">
                Privacy
              </Link>
            </nav>
          )}

          <div className="flex items-center gap-2">
            {hasSession ? (
              <>
                <button
                  type="button"
                  onClick={handleNewRequest}
                  aria-label="New request"
                  className="btn-secondary min-h-[44px] px-3 md:px-4 text-sm"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">New request</span>
                </button>
                <details
                  ref={detailsRef}
                  className="relative"
                  onKeyDown={(e) => {
                    if (e.key !== 'Escape' || !detailsRef.current?.open) return
                    closeMore()
                    detailsRef.current.querySelector('summary')?.focus()
                  }}
                >
                  <summary className="btn-secondary min-h-[44px] px-3 list-none cursor-pointer">
                    <span>More</span>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </summary>
                  <div
                    className="surface-panel-active absolute right-0 mt-2 w-52 p-1.5 z-50"
                  >
                    {[
                      { to: '/agreement', label: 'Agreement' },
                      { to: '/delivery', label: 'Delivery' },
                      { to: '/demo', label: 'Examples' },
                      { to: '/privacy', label: 'Privacy' },
                    ].map((link) => (
                      <Link
                        key={link.to}
                        to={link.to}
                        onClick={closeMore}
                        className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-selected)]"
                      >
                        {link.label}
                      </Link>
                    ))}
                    {state.session && (
                      <button
                        type="button"
                        onClick={() => {
                          exportReview()
                          closeMore()
                        }}
                        className="flex w-full min-h-[44px] items-center rounded-xl px-3 text-left text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-selected)] cursor-pointer"
                      >
                        Export private review
                      </button>
                    )}
                  </div>
                </details>
              </>
            ) : (
              <Link to="/create" className="btn-secondary min-h-[44px] px-3 text-sm md:hidden">
                Compose
              </Link>
            )}
          </div>
        </div>

        {hasSession && (
          <nav
            aria-label="Mobile review sections"
            className="flex md:hidden border-t justify-around bg-white"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {[
              { to: '/review', label: 'Review' },
              { to: '/brief', label: 'Brief' },
              { to: '/questions', label: 'Questions' },
            ].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `flex-1 text-center py-3 text-[13px] font-semibold border-b-2 ${
                    isActive ? 'border-[var(--color-brand)] text-[var(--color-brand)]' : 'border-transparent text-[var(--color-secondary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-[1280px] px-4 py-6 md:px-6 md:py-8 lg:px-10"
      >
        <RouteErrorBoundary>{children}</RouteErrorBoundary>
      </main>

      <footer className="mx-auto w-full max-w-[1280px] px-4 pb-8 pt-4 text-xs md:px-6 lg:px-10 no-print" style={{ color: 'var(--color-secondary)' }}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: 'var(--color-border)' }}>
          <span>ScopeHinge · Review runs in this browser. Nothing is saved unless you choose to.</span>
          <div className="flex items-center gap-4">
            <Link to="/demo" className="hover:underline">Examples</Link>
            <Link to="/privacy" className="hover:underline">Privacy & limits</Link>
          </div>
        </div>
      </footer>

      <ConfirmationDialog
        open={confirmNewOpen}
        title="Start a new request?"
        description="Starting a new request clears your current session in this tab. Export your private review first if you want to keep it."
        confirmLabel="Discard and start new"
        danger
        secondaryAction={
          state.session
            ? {
                label: 'Export first',
                onClick: exportReview,
              }
            : undefined
        }
        onCancel={() => setConfirmNewOpen(false)}
        onConfirm={() => {
          dispatch({ type: 'CLEAR' })
          setConfirmNewOpen(false)
          navigate('/')
        }}
      />

      <Toast toast={state.toast} onDismiss={() => dispatch({ type: 'CLEAR_TOAST' })} />
    </div>
  )
}
