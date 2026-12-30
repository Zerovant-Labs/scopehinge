import { reveal } from '../ui/reveal.ts'
import { useState } from 'react'
import { Link } from 'react-router'
import { changeBaseline, changeReply, checkChange } from '../core/changes.ts'
import type { ChangeItem, ChangeStatus } from '../core/changes.ts'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'
import { MAX_SOURCE_CHARS } from '../../shared/constants.ts'
import { useSession } from '../state/commands.ts'
import { CopyButton } from '../ui/CopyButton.tsx'

const red = 'bg-[#fde7ea] text-[#a62637]'
const amber = 'bg-[#fff0d6] text-[#884007]'
const violet = 'bg-[#efeaff] text-[#5130a9]'

const LABELS: Record<ChangeStatus, { text: string; className: string }> = {
  covered: { text: 'Already agreed', className: 'bg-[#e3f6ec] text-[#116648]' },
  excluded: { text: 'Was excluded', className: red },
  new: { text: 'New work', className: amber },
  increased: { text: 'Increased', className: amber },
  decreased: { text: 'Decreased', className: violet },
  rescheduled: { text: 'Rescheduled', className: amber },
  commercial: { text: 'Money change', className: amber },
  removal: { text: 'Removal requested', className: violet },
  activated: { text: 'Later work now asked', className: amber },
  review: { text: 'Needs review', className: violet },
}

export function Changes() {
  const { state } = useSession()
  const [message, setMessage] = useState('')
  const [items, setItems] = useState<ChangeItem[] | null>(null)
  const [edited, setEdited] = useState<string | null>(null)
  const session = state.session

  if (!session) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <EmptyArt kind="review" />
        <h1 className="page-title mb-3">Nothing agreed yet</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
          Review the original request first. Later messages are checked against it.
        </p>
        <Link to="/" className="btn-primary">Start a review</Link>
      </div>
    )
  }

  const baseline = changeBaseline(session)
  const reply = edited ?? (items ? changeReply(items, baseline) : '')

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title" tabIndex={-1}>Scope change check</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
          Paste a later client message. See what differs from the baseline.
        </p>
        <p className="text-sm mt-1" role="status">
          <span className="font-semibold">Compared with: {baseline.name}.</span> {baseline.note}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <form
        className="surface-panel-active p-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          setItems(checkChange(message, baseline))
          setEdited(null)
        }}
      >
        <label htmlFor="change-message" className="block text-sm font-semibold">New client message</label>
        <textarea
          id="change-message"
          className="field-textarea"
          rows={5}
          maxLength={MAX_SOURCE_CHARS}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value)
            setItems(null)
            setEdited(null)
          }}
          placeholder="Can you also add a blog and online payments?"
        />
        <button type="submit" className="btn-primary" disabled={!message.trim()}>Check against scope</button>
      </form>

      {items && (
        <section ref={reveal} aria-label="Change results" aria-live="polite" className="surface-panel p-5 space-y-3">
          {items.length === 0 && <p className="text-sm">No work request found in that message.</p>}
          <ul className="space-y-2">
            {items.map((item) => {
              const label = LABELS[item.status]
              return (
                <li key={`${item.status}-${item.quote}-${item.previous}`} className="rounded-xl border p-3 text-sm break-words" style={{ borderColor: 'var(--color-border)' }}>
                  <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-semibold ${label.className}`}>
                    {item.status === 'covered' && baseline.approved === null ? 'In current draft' : label.text}
                  </span>
                  <p className="font-semibold mt-1">New: “{item.quote}”</p>
                  {item.previous && <p>Before: “{item.previous}”</p>}
                  <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>{item.note}</p>
                </li>
              )
            })}
          </ul>
          {items.length > 0 && (
            <>
              <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                Automatic comparison by wording, not a contract review. Check each item against your own records.
              </p>
              <label className="block text-xs font-semibold">
                Reply you can edit
                <textarea className="field-textarea mt-1 text-sm" rows={10} value={reply} onChange={(e) => setEdited(e.target.value)} />
              </label>
              <CopyButton text={reply} label="Copy reply" variant="primary" />
            </>
          )}
        </section>
      )}
      </div>
    </div>
  )
}
