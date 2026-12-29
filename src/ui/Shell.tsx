import { Component, useEffect, useRef, useState } from 'react'
import type { ErrorInfo, ReactNode } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { ChevronDown, FileCheck2, ListChecks, MessageCircleQuestion, PackageCheck, Plus, ScanSearch } from 'lucide-react'
import { motion } from 'motion/react'
import { HingeMark } from '../illustrations/HingeMark.tsx'
import { exportPrivateReview } from '../io/portable.ts'
import { useSession } from '../state/commands.ts'
import { selectOpenDecisions } from '../state/selectors.ts'
import { ConfirmationDialog } from './ConfirmationDialog.tsx'
import { Toast } from './Toast.tsx'

const STAGES = [
  { to: '/review', label: 'Review', icon: ScanSearch },
  { to: '/questions', label: 'Questions', icon: MessageCircleQuestion },
  { to: '/brief', label: 'Brief', icon: ListChecks },
  { to: '/agreement', label: 'Agreement', icon: FileCheck2 },
  { to: '/delivery', label: 'Delivery', icon: PackageCheck },
]

const PAGES = [
  { to: '/create', label: 'Describe a project' },
  { to: '/demo', label: 'Examples' },
  { to: '/privacy', label: 'Privacy' },
]

const MENU_ITEM =
  'flex w-full min-h-[44px] items-center rounded-xl px-3 text-left text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-selected)] cursor-pointer'

function Badge({ count }: { count: number }) {
  if (!count) return null
  return (
    <span
      aria-hidden="true"
      className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-[var(--color-brand)] px-1 text-[11px] leading-[18px] text-white"
    >
      {count}
    </span>
  )
}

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
  const openCount = state.session ? selectOpenDecisions(state.session).length : 0

  useEffect(() => {
    function closeOutside(e: PointerEvent) {
      const menu = detailsRef.current
      if (menu?.open && !menu.contains(e.target as Node)) menu.open = false
    }
    document.addEventListener('pointerdown', closeOutside)
    return () => document.removeEventListener('pointerdown', closeOutside)
  }, [])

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
    <div className={`min-h-dvh flex flex-col ${hasSession ? 'pb-[60px] md:pb-0' : ''}`}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 btn-primary"
      >
        Skip to content
      </a>

      <header
        className="sticky top-0 z-40 border-b bg-white/85 backdrop-blur-md no-print"
        style={{ borderColor: 'var(--color-border)' }}
      >
        <div className="mx-auto flex h-[58px] md:h-[72px] max-w-[1600px] items-center justify-between gap-3 px-4 md:px-6 lg:px-10">
          <Link to="/" className="hinge-mark-link shrink-0 rounded-lg py-1" aria-label="ScopeHinge home">
            <HingeMark size={32} />
          </Link>

          <nav
            aria-label={hasSession ? 'Review sections' : 'Primary'}
            className="hidden md:flex items-center gap-1 rounded-full border bg-white p-1"
            style={{ borderColor: 'var(--color-border)' }}
          >
            {(hasSession ? STAGES : PAGES).map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `relative inline-flex min-h-[40px] items-center rounded-full px-2 lg:px-4 text-[13px] lg:text-[14px] font-semibold transition-colors ${
                    isActive ? 'text-white' : 'text-[var(--color-secondary)] hover:bg-[var(--color-selected)] hover:text-[var(--color-ink)]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-pill"
                        aria-hidden="true"
                        className="absolute inset-0 rounded-full bg-[var(--color-brand)]"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <span className="relative inline-flex items-center gap-1.5">
                      {item.label}
                      {item.to === '/questions' && !isActive && <Badge count={openCount} />}
                    </span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {hasSession && (
              <button
                type="button"
                onClick={handleNewRequest}
                aria-label="New request"
                className="btn-secondary min-h-[44px] px-3 text-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden xl:inline">New request</span>
              </button>
            )}
            <details
              ref={detailsRef}
              className={`relative ${hasSession ? '' : 'md:hidden'}`}
              onKeyDown={(e) => {
                if (e.key !== 'Escape' || !detailsRef.current?.open) return
                closeMore()
                detailsRef.current.querySelector('summary')?.focus()
              }}
            >
              <summary className="btn-secondary min-h-[44px] px-3 list-none cursor-pointer">
                <span>{hasSession ? 'More' : 'Menu'}</span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </summary>
              <div className="surface-panel-active absolute right-0 mt-2 w-56 p-1.5 z-50">
                {(hasSession ? [{ to: '/changes', label: 'Scope change check' }, ...PAGES.slice(1)] : PAGES).map((link) => (
                  <Link key={link.to} to={link.to} onClick={closeMore} className={MENU_ITEM}>
                    {link.label}
                  </Link>
                ))}
                {hasSession && (
                  <button
                    type="button"
                    onClick={() => {
                      exportReview()
                      closeMore()
                    }}
                    className={MENU_ITEM}
                  >
                    Export private review
                  </button>
                )}
              </div>
            </details>
          </div>
        </div>
      </header>

      {hasSession && (
        <nav
          aria-label="Mobile review sections"
          className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-white pb-[env(safe-area-inset-bottom)] md:hidden no-print"
          style={{ borderColor: 'var(--color-border)' }}
        >
          {STAGES.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                  isActive ? 'bg-[var(--color-selected)] text-[var(--color-brand)]' : 'text-[var(--color-secondary)]'
                }`
              }
            >
              <span className="relative">
                <Icon className="h-5 w-5" aria-hidden="true" />
                {to === '/questions' && (
                  <span className="absolute -right-3 -top-1">
                    <Badge count={openCount} />
                  </span>
                )}
              </span>
              {label}
            </NavLink>
          ))}
        </nav>
      )}

      <main
        id="main-content"
        className="flex-1 mx-auto w-full max-w-[1600px] px-4 py-4 md:px-6 md:py-5 lg:px-10"
      >
        <RouteErrorBoundary>{children}</RouteErrorBoundary>
      </main>

      <footer className="mx-auto w-full max-w-[1600px] px-4 pb-4 pt-2 text-xs md:px-6 lg:px-10 no-print" style={{ color: 'var(--color-secondary)' }}>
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
