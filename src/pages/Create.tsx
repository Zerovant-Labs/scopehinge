import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight } from 'lucide-react'
import { MAX_SOURCE_CHARS } from '../../shared/constants.ts'
import { currentRaw } from '../io/projects.ts'
import { useSession } from '../state/commands.ts'
import { ReplaceDialog } from '../ui/Projects.tsx'

export function Create() {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()

  const [who, setWho] = useState('')
  const [goal, setGoal] = useState('')
  const [actionResult, setActionResult] = useState('')
  const [exceptions, setExceptions] = useState('')
  const [deliverables, setDeliverables] = useState('')
  const [inputs, setInputs] = useState('')
  const [timing, setTiming] = useState('')
  const [exclusions, setExclusions] = useState('')

  const generatedProse = useMemo(() => {
    const lines: string[] = []
    if (who.trim()) lines.push(`Project is for ${who.trim()}.`)
    if (goal.trim()) lines.push(`Goal: ${goal.trim()}.`)
    if (deliverables.trim()) lines.push(`Build or deliver: ${deliverables.trim()}.`)
    if (actionResult.trim()) lines.push(`Customer flow: ${actionResult.trim()}.`)
    if (exceptions.trim()) lines.push(`Edge cases or rules: ${exceptions.trim()}.`)
    if (inputs.trim()) lines.push(`We will supply ${inputs.trim()}.`)
    if (timing.trim()) lines.push(`Timing: ${timing.trim()}.`)
    if (exclusions.trim()) lines.push(`No ${exclusions.trim()}.`)
    return lines.join('\n')
  }, [who, goal, deliverables, actionResult, exceptions, inputs, timing, exclusions])

  const [manualOverride, setManualOverride] = useState<string | null>(null)
  const previewText = manualOverride ?? generatedProse

  const [pending, setPending] = useState<{ text: string; origin: 'composed' } | null>(null)
  const isOverLimit = previewText.length > MAX_SOURCE_CHARS

  function useRequest() {
    if (!previewText.trim() || isOverLimit) return
    const request = { text: previewText, origin: 'composed' as const }
    const open = currentRaw(state.session)
    if (open !== null && open !== request.text) {
      setPending(request)
      return
    }
    if (open === null) dispatch({ type: 'ANALYZE', ...request })
    navigate('/review')
  }

  return (
    <div className="space-y-6">
      <div className="max-w-2xl">
        <h1 className="page-title mb-2" tabIndex={-1}>
          Describe a project
        </h1>
        <p className="text-[16px]" style={{ color: 'var(--color-secondary)' }}>
          Optional guided composer. Skip any field you do not know yet — only the answers you enter appear in the request.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="surface-panel p-6 space-y-4">
          {[
            { id: 'c-who', label: 'Who is this for?', value: who, set: setWho, placeholder: 'e.g. a local bakery or internal operations team' },
            { id: 'c-goal', label: 'What is the main goal?', value: goal, set: setGoal, placeholder: 'e.g. let visitors browse services and request times' },
            { id: 'c-deliv', label: 'Desired deliverables', value: deliverables, set: setDeliverables, placeholder: 'e.g. modern website with online booking' },
            { id: 'c-action', label: 'Customer action and result', value: actionResult, set: setActionResult, placeholder: 'e.g. customer requests an appointment, staff approve each request' },
            { id: 'c-exc', label: 'Exceptions or edge cases', value: exceptions, set: setExceptions, placeholder: 'e.g. keep slot unavailable while pending' },
            { id: 'c-inputs', label: 'Client inputs you will supply', value: inputs, set: setInputs, placeholder: 'e.g. photos and copy' },
            { id: 'c-timing', label: 'Target timing or milestones', value: timing, set: setTiming, placeholder: 'e.g. first cut by 5 May' },
            { id: 'c-excl', label: 'Explicit exclusions (what is out)', value: exclusions, set: setExclusions, placeholder: 'e.g. online payments at launch' },
          ].map((field) => (
            <div key={field.id}>
              <label htmlFor={field.id} className="block text-sm font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>
                {field.label}
              </label>
              <input
                id={field.id}
                type="text"
                value={field.value}
                onChange={(e) => {
                  field.set(e.target.value)
                  setManualOverride(null)
                }}
                placeholder={field.placeholder}
                className="field-input"
              />
            </div>
          ))}
        </section>

        <section className="surface-panel-active p-6 space-y-4 lg:sticky lg:top-[92px]">
          <div>
            <label htmlFor="composed-preview" className="block text-lg font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>
              Editable request preview
            </label>
            <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
              Marked as composed when sent to review. Nothing is invented.
            </p>
          </div>
          <textarea
            id="composed-preview"
            value={previewText}
            onChange={(e) => setManualOverride(e.target.value)}
            rows={10}
            placeholder="Fill any field on the left to build your request here..."
            className="field-textarea"
          />
          <p
            role={isOverLimit ? 'alert' : undefined}
            className="font-technical text-xs"
            style={{ color: isOverLimit ? 'var(--color-danger)' : 'var(--color-secondary)' }}
          >
            {previewText.length.toLocaleString()} / {MAX_SOURCE_CHARS.toLocaleString()}
            {isOverLimit && ' — shorten the request before reviewing.'}
          </p>
          <button
            type="button"
            disabled={!previewText.trim() || isOverLimit}
            onClick={useRequest}
            className="btn-primary w-full sm:w-auto"
          >
            <span>Use this request</span>
            <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </section>
      </div>
      <ReplaceDialog pending={pending} onClose={() => setPending(null)} />
    </div>
  )
}
