import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { MAX_REASON_CHARS } from '../../shared/room.ts'
import type { ProposalView } from '../../shared/room.ts'
import { parseGuestFragment, readProposalRoom, respondToProposal } from '../io/rooms.ts'
import type { RoomAccess } from '../io/rooms.ts'
import { burst } from '../fx/burst.ts'
import { ReplyScene } from '../illustrations/ReplyScene.tsx'

const muted = { color: 'var(--color-secondary)' }

export function Proposal() {
  const { hash } = useLocation()
  return <ProposalForm key={hash} access={parseGuestFragment(hash)} />
}

function ProposalForm({ access }: { access: RoomAccess | null }) {
  const [view, setView] = useState<ProposalView | null>(null)
  const [error, setError] = useState('')
  const [decision, setDecision] = useState<'agree' | 'changes' | ''>('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [receipt, setReceipt] = useState('')
  const [room] = useState(access)

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!room) return
      const result = await readProposalRoom(room, signal)
      if (signal?.aborted) return
      if (result.ok) {
        setError('')
        setView(result.value)
      } else setError(result.message)
    },
    [room],
  )

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => load(controller.signal))
    return () => controller.abort()
  }, [load])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const button = (e.nativeEvent as SubmitEvent).submitter
    if (!room || busy) return
    if (!decision) return setError('Choose one response.')
    if (decision === 'changes' && !reason.trim()) return setError('Say what needs to change.')
    setBusy(true)
    setError('')
    const result = await respondToProposal(room, decision === 'agree' ? { decision } : { decision, reason: reason.trim() })
    if (result.ok) {
      if (button) burst(button)
      setReceipt('Your response was received.')
    } else if (result.code === 'already_submitted') setReceipt('A response has been received.')
    else {
      const status = await readProposalRoom(room)
      if (status.ok && status.value.submitted) setReceipt('A response has been received.')
      else setError(`${result.message} Your text is kept.`)
    }
    setBusy(false)
  }

  if (!room || !view) {
    return (
      <div className="mx-auto max-w-xl space-y-3 py-10">
        <h1 className="page-title" tabIndex={-1}>Review proposal</h1>
        {!room ? (
          <p>This link is incomplete. Ask the sender for the full link.</p>
        ) : error ? (
          <>
            <p role="alert">{error}</p>
            <button type="button" className="btn-secondary" onClick={() => void load()}>
              Try again
            </button>
          </>
        ) : (
          <p role="status">Loading the proposal…</p>
        )}
      </div>
    )
  }

  const p = view.proposal
  const terms = [
    ['Acceptance', p.deliveryCriteria],
    ['Revision allowance', p.revisionAllowance],
    ['Fee', [p.priceAmount, p.priceAmount && p.priceCurrency].filter(Boolean).join(' ')],
    ['Proposed deadline', [p.proposedDeadline, p.proposedDeadline && p.timezone].filter(Boolean).join(' ')],
    ['Review period', p.reviewPeriod],
    ['Cancellation', p.cancellationTerms],
  ] as const
  const lists = [
    ['Deliverables', p.scope],
    ['Excluded', p.exclusions],
    ['Responsibilities', p.dependencies.map((d) => `${d.owner}: ${d.label} (${d.status.replace('_', ' ')})`)],
    ['Still to be confirmed', p.unresolved],
  ] as const
  const done = receipt || (view.submitted ? 'A response has been received.' : '')

  return (
    <div className="mx-auto max-w-xl space-y-4 py-6">
      <h1 className="page-title" tabIndex={-1}>{p.title}</h1>
      <p className="text-sm" style={muted}>
        Proposal version {p.versionNumber}. Link expires {new Date(view.expiresAt).toLocaleString()}. Your response is
        informal: not a signature and not a payment.
      </p>
      <section className="surface-panel p-5 space-y-3 text-sm break-words">
        {lists.map(
          ([label, items]) =>
            items.length > 0 && (
              <div key={label}>
                <h2 className="font-semibold">{label}</h2>
                <ul className="list-disc pl-5">
                  {items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
            ),
        )}
        <dl className="space-y-1">
          {terms.map(([label, value]) => (
            <div key={label}>
              <dt className="inline font-semibold">{label}: </dt>
              <dd className="inline">{value || 'To be confirmed'}</dd>
            </div>
          ))}
        </dl>
      </section>

      {done ? (
        <div className="surface-panel p-5 space-y-2 text-center">
          <ReplyScene state={receipt === 'Your response was received.' ? 'sent' : 'received'} className="w-full max-w-[240px] h-auto mx-auto" />
          <p className="font-semibold" role="status">{done}</p>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="surface-panel p-5 space-y-3">
          <fieldset className="space-y-1">
            <legend className="font-semibold text-sm">Your response (one only)</legend>
            {(
              [
                ['agree', 'Agrees with this scope'],
                ['changes', 'Request changes'],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex min-h-[44px] items-center gap-2 text-sm">
                <input type="radio" name="decision" checked={decision === value} onChange={() => setDecision(value)} />
                {label}
              </label>
            ))}
          </fieldset>
          {decision === 'changes' && (
            <div>
              <label htmlFor="proposal-reason" className="block text-xs font-semibold mb-1">What needs to change?</label>
              <textarea
                id="proposal-reason"
                rows={4}
                maxLength={MAX_REASON_CHARS}
                className="field-textarea text-sm"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>
          )}
          {error && <p role="alert" className="text-sm" style={{ color: 'var(--color-danger)' }}>{error}</p>}
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? 'Sending…' : 'Send response'}
          </button>
        </form>
      )}
    </div>
  )
}
