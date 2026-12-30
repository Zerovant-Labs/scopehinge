import { lazy, Suspense, useEffect, useReducer, type ReactNode } from 'react'
import { BrowserRouter, Link, Outlet, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { Brief } from './pages/Brief.tsx'
import { Home } from './pages/Home.tsx'
import { Questions } from './pages/Questions.tsx'
import { Review } from './pages/Review.tsx'
import { isClean } from './io/projects.ts'
import { SessionContext } from './state/commands.ts'
import { appReducer, initialAppState } from './state/reducer.ts'
import { SaveStatus } from './ui/Projects.tsx'
import { Shell } from './ui/Shell.tsx'
import { PageTransition } from './fx/PageTransition.tsx'
import { ParticleField } from './fx/ParticleField.tsx'
import { EmptyArt } from './illustrations/EmptyArt.tsx'

const Changes = lazy(() => import('./pages/Changes.tsx').then((m) => ({ default: m.Changes })))
const Clarify = lazy(() => import('./pages/Clarify.tsx').then((m) => ({ default: m.Clarify })))
const Create = lazy(() => import('./pages/Create.tsx').then((m) => ({ default: m.Create })))
const Demo = lazy(() => import('./pages/Demo.tsx').then((m) => ({ default: m.Demo })))
const Delivery = lazy(() => import('./pages/Delivery.tsx').then((m) => ({ default: m.Delivery })))
const Privacy = lazy(() => import('./pages/Privacy.tsx').then((m) => ({ default: m.Privacy })))
const Respond = lazy(() => import('./pages/Respond.tsx').then((m) => ({ default: m.Respond })))
const Proposal = lazy(() => import('./pages/Proposal.tsx').then((m) => ({ default: m.Proposal })))
const Agreement = lazy(() => import('./pages/Agreement.tsx').then((m) => ({ default: m.Agreement })))
const LazyEscrow = lazy(() =>
  import('./pages/Escrow.tsx').then((m) => ({ default: m.Escrow })),
)

function Loading() {
  return <p role="status" className="py-12 text-center text-sm">Loading…</p>
}

function Guest({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate min-h-screen">
      <ParticleField density={0.6} />
      <main className="mx-auto max-w-xl px-4 py-10"><Suspense fallback={<Loading />}>{children}</Suspense></main>
    </div>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8 space-y-4">
      <EmptyArt kind="review" />
      <h1 className="page-title">Page not found</h1>
      <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
        That route does not exist. Start a new review or head back to an example.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn-primary">Start a review</Link>
        <Link to="/demo" className="btn-secondary">Try an example</Link>
      </div>
    </div>
  )
}

export function App() {
  const [state, dispatch] = useReducer(appReducer, initialAppState)
  const { session, draftInput } = state
  const hasUnsavedWork = Boolean(
    session && !isClean(session, draftInput) && (session.editRevision > 0 || session.privateNotes.trim().length > 0),
  )

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (session && !isClean(session, draftInput) && (session.editRevision > 0 || session.privateNotes.trim())) {
        event.preventDefault()
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [session, draftInput])

  return (
    <MotionConfig reducedMotion="user">
      <SessionContext.Provider value={{ state, dispatch, hasUnsavedWork }}>
        <BrowserRouter>
          <Routes>
            <Route path="/respond" element={<Guest><Respond /></Guest>} />
            <Route path="/proposal" element={<Guest><Proposal /></Guest>} />
            <Route element={<Shell><SaveStatus /><PageTransition><Suspense fallback={<Loading />}><Outlet /></Suspense></PageTransition></Shell>}>
              <Route path="/" element={<Home />} />
              <Route path="/create" element={<Create />} />
              <Route path="/review" element={<Review />} />
              <Route path="/clarify" element={<Clarify />} />
              <Route path="/questions" element={<Questions />} />
              <Route path="/brief" element={<Brief />} />
              <Route path="/agreement" element={<Agreement />} />
              <Route path="/delivery" element={<Delivery />} />
              <Route
                path="/escrow"
                element={
                  <LazyEscrow />
                }
              />
              <Route path="/changes" element={<Changes />} />
              <Route path="/demo" element={<Demo />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </SessionContext.Provider>
    </MotionConfig>
  )
}

export default App
