import { reveal } from '../ui/reveal.ts'
import { useState } from 'react'
import { Link } from 'react-router'
import { changeReply, checkChange } from '../core/changes.ts'
import type { ChangeItem, ChangeStatus } from '../core/changes.ts'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'
import { MAX_SOURCE_CHARS } from '../../shared/constants.ts'
import { useSession } from '../state/commands.ts'
import { selectFilteredPoints } from '../state/selectors.ts'
import { CopyButton } from '../ui/CopyButton.tsx'

const LABELS: Record<ChangeStatus, { text: string; className: string }> = {
  agreed: { text: 'Already agreed', className: 'bg-[#e3f6ec] text-[#116648]' },
  excluded: { text: 'Was excluded', className: 'bg-[#fde7ea] text-[#a62637]' },
  new: { text: 'New work', className: 'bg-[#fff0d6] text-[#884007]' },
  removal: { text: 'Removes or limits', className: 'bg-[#efeaff] text-[#5130a9]' },
}

export function Changes() {
  const { state } = useSession()
  const [message, setMessage] = useState('')
  const [items, setItems] = useState<ChangeItem[] | null>(null)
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

  const reply = items ? changeReply(items) : ''

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title" tabIndex={-1}>Scope change check</h1>
        <p className="text-sm mt-1" style={{ color: 'var(--color-secondary)' }}>
          Paste a later client message. See what is already covered, what was excluded and what is new.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <form
        className="surface-panel-active p-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault()
          setItems(checkChange(message, selectFilteredPoints({ ...session, activeFilter: 'all' })))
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
          }}
          placeholder="Can you also add a blog and online payments?"
        />
        <button type="submit" className="btn-primary" disabled={!message.trim()}>Check against scope</button>
      </form>

      {items && (
        <section ref={reveal} aria-label="Change results" aria-live="polite" className="surface-panel p-5 space-y-3">
          {items.length === 0 && <p className="text-sm">No work request found in that message.</p>}
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={`${item.status}-${item.label}-${item.quote}`} className="rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--color-border)' }}>
                <span className={`inline-block rounded-lg px-2 py-0.5 text-xs font-semibold ${LABELS[item.status].className}`}>{LABELS[item.status].text}</span>
                <p className="font-semibold mt-1">{item.label}</p>
                <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                  “{item.quote}”{item.match ? ` · matches “${item.match}”` : ''}
                </p>
              </li>
            ))}
          </ul>
          {reply && (
            <>
              <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                Matching is by wording, so read each item before sending.
              </p>
              <pre className="whitespace-pre-wrap rounded-xl border p-3 text-sm font-sans" style={{ borderColor: 'var(--color-border)' }}>{reply}</pre>
              <CopyButton text={reply} label="Copy reply" variant="primary" />
            </>
          )}
        </section>
      )}
      </div>
    </div>
  )
}
