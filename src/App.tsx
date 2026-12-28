import { lazy, Suspense, useReducer } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { MotionConfig } from 'motion/react'
import { Brief } from './pages/Brief.tsx'
import { Clarify } from './pages/Clarify.tsx'
import { Create } from './pages/Create.tsx'
import { Demo } from './pages/Demo.tsx'
import { Delivery } from './pages/Delivery.tsx'
import { Home } from './pages/Home.tsx'
import { Privacy } from './pages/Privacy.tsx'
import { Questions } from './pages/Questions.tsx'
import { Review } from './pages/Review.tsx'
import { Agreement } from './pages/Agreement.tsx'
import { SessionContext } from './state/commands.ts'
import { appReducer, initialAppState } from './state/reducer.ts'
import { Shell } from './ui/Shell.tsx'

const LazyEscrow = lazy(() =>
  import('./pages/Escrow.tsx').then((m) => ({ default: m.Escrow })),
)

function NotFound() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8 space-y-4">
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
  const hasUnsavedWork = Boolean(
    state.session && (state.session.editRevision > 0 || state.session.privateNotes.trim().length > 0),
  )

  return (
    <MotionConfig reducedMotion="user">
      <SessionContext.Provider value={{ state, dispatch, hasUnsavedWork }}>
        <BrowserRouter>
          <Shell>
            <Routes>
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
                  <Suspense fallback={<p className="py-12 text-center text-sm">Loading testnet view…</p>}>
                    <LazyEscrow />
                  </Suspense>
                }
              />
              <Route path="/demo" element={<Demo />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Shell>
        </BrowserRouter>
      </SessionContext.Provider>
    </MotionConfig>
  )
}

export default App
