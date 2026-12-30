import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { motion } from 'motion/react'
import { HeroScene } from '../illustrations/HeroScene.tsx'
import { Landing } from '../ui/Landing.tsx'
import { Preloader } from '../ui/Preloader.tsx'
import { MAX_SOURCE_CHARS, SAMPLE_REQUESTS } from '../../shared/constants.ts'
import { useSession } from '../state/commands.ts'
import type { SourceOrigin } from '../core/types.ts'
import { ConfirmationDialog } from '../ui/ConfirmationDialog.tsx'
import { ImportButton } from '../ui/ImportButton.tsx'
import { RecentProjects, ReplaceDialog } from '../ui/Projects.tsx'
import { currentRaw } from '../io/projects.ts'
import { ParticleField } from '../fx/ParticleField.tsx'

export function Home() {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingExample, setPendingExample] = useState<string | null>(null)

  const [pendingReview, setPendingReview] = useState<{ text: string; origin: SourceOrigin } | null>(null)

  const charCount = state.draftInput.length
  const isOverLimit = charCount > MAX_SOURCE_CHARS

  function submitReview() {
    if (state.draftInput.trim().length === 0) {
      setError('Paste a client request before starting a review.')
      textareaRef.current?.focus()
      return
    }
    if (isOverLimit) {
      setError(`Request exceeds the ${MAX_SOURCE_CHARS.toLocaleString()} character limit. Shorten it without losing text.`)
      textareaRef.current?.focus()
      return
    }
    setError(null)
    const request = { text: state.draftInput, origin: state.draftOrigin }
    const open = currentRaw(state.session)
    if (open !== null && open !== request.text) {
      setPendingReview(request)
      return
    }
    if (open === null) dispatch({ type: 'ANALYZE', ...request })
    navigate('/review')
  }

  function handleSelectExample(text: string) {
    if (state.draftInput.trim().length > 0 && state.draftInput !== text) {
      setPendingExample(text)
      return
    }
    setError(null)
    dispatch({ type: 'SET_INPUT', text, origin: 'pasted' })
    textareaRef.current?.focus()
  }

  return (
    <div>
      <Preloader />
      <motion.div className="mb-4" initial={{ y: 18 }} animate={{ y: 0 }} transition={{ duration: 0.6, delay: 0.7 }}>
        <h1 className="hero-title mb-2" tabIndex={-1}>
          What needs to be clear <span className="hero-accent">before you quote?</span>
        </h1>
        <p className="text-[16px] md:text-[18px] leading-relaxed" style={{ color: 'var(--color-secondary)' }}>
          Paste a client request to get an editable brief, a checklist and questions worth asking.{' '}
          <a href="#how-it-works" className="font-semibold underline whitespace-nowrap" style={{ color: 'var(--color-brand)' }}>
            See how it works ↓
          </a>
        </p>
        {state.session && (
          <div className="mt-3">
            <Link to="/review" className="btn-secondary text-sm">
              <span>Resume review: {state.session.title}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        )}
      </motion.div>

      <div className="relative isolate grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(320px,420px)] gap-4 lg:gap-6 items-start">
        <ParticleField density={0.8} />
        <section className="surface-panel-active p-5 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <label htmlFor="client-request-input" className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
              Client request
            </label>
            <div className="flex items-center gap-3">
              <span
                className="font-technical text-xs"
                style={{ color: isOverLimit ? 'var(--color-danger)' : 'var(--color-secondary)' }}
              >
                {charCount.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()}
              </span>
              {state.draftInput.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null)
                    dispatch({ type: 'SET_INPUT', text: '', origin: 'pasted' })
                    textareaRef.current?.focus()
                  }}
                  className="text-xs font-semibold hover:underline cursor-pointer"
                  style={{ color: 'var(--color-secondary)' }}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <textarea
            id="client-request-input"
            ref={textareaRef}
            value={state.draftInput}
            onChange={(e) => {
              if (error) setError(null)
              dispatch({ type: 'SET_INPUT', text: e.target.value, origin: 'pasted' })
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault()
                submitReview()
              }
            }}
            placeholder="Paste an email, chat message, or brief from a client..."
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'input-error privacy-hint' : 'privacy-hint'}
            className="field-textarea min-h-[140px] md:min-h-[160px]"
          />

          {error && (
            <p id="input-error" role="alert" className="mt-2 text-sm font-medium" style={{ color: 'var(--color-danger)' }}>
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={submitReview} className="btn-primary">
                <span>Review request</span>
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
              <Link to="/create" className="btn-secondary">
                Describe a project
              </Link>
              <ImportButton label="Import" className="btn-ghost" />
            </div>
            <p id="privacy-hint" className="text-xs" style={{ color: 'var(--color-secondary)' }}>
              Reviewed in this tab. Refreshing clears unsaved work.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t" style={{ borderColor: 'var(--color-border)' }}>
            <p className="text-xs font-semibold mb-2.5" style={{ color: 'var(--color-secondary)' }}>
              Try an editable example
            </p>
            <div className="flex flex-wrap gap-2">
              {SAMPLE_REQUESTS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => handleSelectExample(sample.text)}
                  className="btn-secondary min-h-[38px] px-3 text-[13px]"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        <aside className="hidden lg:flex flex-col items-center gap-3 pt-6">
          <div className="hero-float w-full">
            <HeroScene />
          </div>
          <p className="text-sm text-center max-w-[340px]" style={{ color: 'var(--color-secondary)' }}>
            Confirmed requests, unclear wording, exclusions and missing decisions, each linked to your client's exact words.
          </p>
        </aside>
      </div>

      <RecentProjects />
      <Landing
        onStart={() => {
          window.scrollTo({ top: 0 })
          textareaRef.current?.focus({ preventScroll: true })
        }}
      />
      <ReplaceDialog pending={pendingReview} onClose={() => setPendingReview(null)} />

      <ConfirmationDialog
        open={pendingExample !== null}
        title="Replace current text with example?"
        description="Your current input will be replaced with the selected example. You can still edit the example before reviewing."
        confirmLabel="Replace text"
        onCancel={() => setPendingExample(null)}
        onConfirm={() => {
          if (pendingExample) {
            dispatch({ type: 'SET_INPUT', text: pendingExample, origin: 'pasted' })
            setError(null)
          }
          setPendingExample(null)
          textareaRef.current?.focus()
        }}
      />
    </div>
  )
}
