import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { SAMPLE_REQUESTS } from '../../shared/constants.ts'
import { useSession } from '../state/commands.ts'
import { ConfirmationDialog } from '../ui/ConfirmationDialog.tsx'
import { useStagger } from '../fx/hooks.ts'

export function Demo() {
  const listRef = useStagger()
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const [pending, setPending] = useState<string | null>(null)

  function review(text: string) {
    dispatch({ type: 'ANALYZE', text, origin: 'pasted' })
    navigate('/review')
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title mb-2" tabIndex={-1}>Try an editable example</h1>
        <p className="text-[16px]" style={{ color: 'var(--color-secondary)' }}>
          Each button loads a real message into the editor and runs the full deterministic review pipeline. Alter any word before or after reviewing.
        </p>
      </div>

      <div ref={listRef} className="space-y-4">
        {SAMPLE_REQUESTS.map((sample) => (
          <section key={sample.id} className="surface-panel-active p-6 space-y-3">
            <h2 className="text-xl font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
              {sample.label}
            </h2>
            <p className="source-text text-[16px] leading-7">{sample.text}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                className="btn-primary"
                onClick={() => {
                  if (state.session) setPending(sample.text)
                  else review(sample.text)
                }}
              >
                <span>Review example</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  dispatch({ type: 'SET_INPUT', text: sample.text, origin: 'pasted' })
                  navigate('/')
                }}
              >
                Edit before reviewing
              </button>
            </div>
          </section>
        ))}
      </div>

      <ConfirmationDialog
        open={pending !== null}
        title="Replace the current review?"
        description="The example replaces the review open in this tab. Save or export it first if you want to keep it."
        confirmLabel="Replace with example"
        danger
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending !== null) review(pending)
        }}
      />
    </div>
  )
}
