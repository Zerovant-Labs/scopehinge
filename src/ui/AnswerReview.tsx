import { reveal } from './reveal.ts'
import { useState } from 'react'
import { motion } from 'motion/react'
import { previewAnswer } from '../core/answers.ts'
import type { AnswerRequest, ChangeSet } from '../core/answers.ts'
import { createDefaultDeps } from '../core/verify.ts'
import type { AnswerDestination, ManualReply, Session } from '../core/types.ts'
import { QuantityShift } from '../illustrations/QuantityShift.tsx'
import { useSession } from '../state/commands.ts'
import { burst } from '../fx/burst.ts'

const AREAS = [
  ['tasks', 'Deliverables'],
  ['inputs', 'Client inputs'],
  ['exclusions', 'Exclusions'],
  ['constraints', 'Constraints and dates'],
  ['open', 'Still open'],
] as const

const muted = { color: 'var(--color-secondary)' }
const border = { borderColor: 'var(--color-border)' }

function Changes({ label, set }: { label: string; set: ChangeSet }) {
  if (set.added.length === 0 && set.removed.length === 0) return null
  return (
    <div>
      <p className="text-xs font-semibold" style={muted}>{label}</p>
      <ul className="text-sm space-y-0.5">
        {set.removed.map((t, i) => (
          <li key={`r${i}`}>Before: <del>{t}</del></li>
        ))}
        {set.added.map((t, i) => (
          <li key={`a${i}`}>After: <ins className="no-underline font-semibold">{t}</ins></li>
        ))}
      </ul>
    </div>
  )
}

export function AnswerReview({ session, reply }: { session: Session; reply: ManualReply }) {
  const { dispatch } = useSession()
  const [open, setOpen] = useState(false)
  const [reopened, setReopened] = useState(false)
  const [destination, setDestination] = useState<AnswerDestination | ''>('')
  const [excerpt, setExcerpt] = useState(reply.text)
  const [confirmed, setConfirmed] = useState(false)
  const [acceptChange, setAcceptChange] = useState(false)

  const request: AnswerRequest = {
    replyId: reply.id,
    ...(destination ? { destination } : {}),
    excerpt,
    confirmed,
    acceptChange,
  }
  const skipped = reply.text.trim() === ''
  const application = session.applications?.find((a) => a.replyId === reply.id)
  const preview = open && !skipped && !application ? previewAnswer(session, request, createDefaultDeps()) : null
  const question = reply.question ?? session.decisions.find((d) => d.id === reply.decisionId)?.prompt ?? ''

  const state = application
    ? 'Applied'
    : skipped
      ? 'Skipped'
      : preview && (preview.status === 'open' || preview.status === 'stale')
        ? 'Needs follow-up'
        : reopened
          ? 'Reopened'
          : 'Received'

  function followUp() {
    dispatch({ type: 'ADD_CUSTOM_QUESTION', prompt: (preview?.followUp ?? `Follow-up: ${question}`).slice(0, 400) })
    dispatch({ type: 'NOTIFY', message: 'Follow-up added to your questions.', tone: 'neutral' })
  }

  return (
    <article className="rounded-xl border p-4 space-y-3" style={border} data-testid="answer-review">
      <div className="flex flex-wrap justify-between gap-2 text-xs" style={muted}>
        <span>{reply.origin}</span>
        <span className="font-semibold">{state}</span>
      </div>
      <p className="text-sm font-semibold">{question}</p>
      <p className="text-sm whitespace-pre-wrap break-words">{skipped ? 'No answer given.' : reply.text}</p>
      {reply.prediction && <p className="text-xs" style={muted}>Private prediction: {reply.prediction}</p>}

      {application && (
        <div className="space-y-2" aria-live="polite">
          <ul className="space-y-1">
            {session.points
              .filter((p) => application.addedPointIds.includes(p.id))
              .map((p) => (
                <motion.li
                  key={p.id}
                  className="rounded-lg px-2 py-1 text-sm"
                  initial={{ backgroundColor: 'rgba(91,53,200,0.28)' }}
                  animate={{ backgroundColor: 'rgba(91,53,200,0.08)' }}
                  transition={{ duration: 0.24 }}
                >
                  Changed row: {p.label}
                </motion.li>
              ))}
          </ul>
          {session.calculations
            .filter((c) => application.calculationIds.includes(c.id))
            .map((c) => <QuantityShift key={c.id} calculation={c} />)}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              dispatch({ type: 'REOPEN_ANSWER', applicationId: application.id })
              setReopened(true)
              setOpen(false)
              setConfirmed(false)
              setAcceptChange(false)
            }}
          >
            Reopen
          </button>
        </div>
      )}

      {!application && (
        <div className="flex flex-wrap gap-2">
          {!skipped && !open && (
            <button type="button" className="btn-primary" onClick={() => setOpen(true)}>Preview change</button>
          )}
          {open && (
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Keep open</button>
          )}
          <button type="button" className="btn-ghost" onClick={followUp}>Ask a follow-up</button>
        </div>
      )}

      {preview && (
        <div ref={reveal} className="space-y-3 border-t pt-3" style={border} aria-live="polite">
          {preview.reasons.map((r) => (
            <p key={r} className="text-sm font-semibold">{r}</p>
          ))}

          {!preview.structured && preview.status !== 'stale' && preview.status !== 'applied' && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold">
                Add this answer as
                <select
                  className="field-input mt-1 text-sm"
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value as AnswerDestination | '')
                    setConfirmed(false)
                  }}
                >
                  <option value="">Choose a destination</option>
                  <option value="deliverable">Deliverable</option>
                  <option value="input">Client input</option>
                  <option value="constraint">Constraint or date</option>
                  <option value="exclusion">Exclusion</option>
                </select>
              </label>
              <label className="block text-xs font-semibold">
                Exact excerpt from the answer
                <textarea
                  className="field-textarea mt-1 text-sm"
                  rows={2}
                  value={excerpt}
                  onChange={(e) => {
                    setExcerpt(e.target.value)
                    setConfirmed(false)
                  }}
                />
              </label>
              <label className="flex items-center gap-2 text-sm min-h-[44px]">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                I checked the excerpt and destination
              </label>
            </div>
          )}

          {preview.affected.length > 0 && (
            <div>
              <p className="text-xs font-semibold" style={muted}>Affected current facts</p>
              <ul className="text-sm">
                {preview.affected.map((a) => (
                  <li key={a.id}>{a.label}{a.quote && <span style={muted}> — “{a.quote}”</span>}</li>
                ))}
              </ul>
            </div>
          )}

          {preview.conflicts.map((c) => (
            <div key={c.pointId} className="rounded-lg border p-2 text-sm" style={border}>
              <p>Earlier: {c.oldLabel} — “{c.oldQuote}”</p>
              <p>New: “{c.newQuote}”</p>
            </div>
          ))}
          {preview.conflicts.length > 0 && (
            <label className="flex items-center gap-2 text-sm min-h-[44px]">
              <input type="checkbox" checked={acceptChange} onChange={(e) => setAcceptChange(e.target.checked)} />
              Replace the earlier statement
            </label>
          )}

          {AREAS.map(([key, label]) => <Changes key={key} label={label} set={preview.changes[key]} />)}
          {preview.calculation && (
            <p className="text-sm">Before: not settled. After: <strong>{preview.calculation}</strong></p>
          )}
          {preview.notApplied.length > 0 && (
            <p className="text-xs" style={muted}>Not applied, review separately: {preview.notApplied.join(' · ')}</p>
          )}
          {preview.affectedVersions.length > 0 && (
            <p className="text-xs" style={muted}>
              Agreement version {preview.affectedVersions.join(', ')} stays unchanged and may now be out of date.
            </p>
          )}

          <button
            type="button"
            className="btn-primary"
            disabled={preview.status !== 'ready'}
            onClick={(e) => {
              burst(e.currentTarget)
              dispatch({ type: 'APPLY_ANSWER', request, token: preview.token })
              setReopened(false)
            }}
          >
            Apply
          </button>
        </div>
      )}
    </article>
  )
}
