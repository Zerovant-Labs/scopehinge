import { reveal } from './reveal.ts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { questionsSchema } from '../../shared/room.ts'
import { canStoreLinks, linksFor, removeLink, saveLink } from '../io/links.ts'
import type { OwnedLink } from '../io/links.ts'
import { saveProject } from '../io/projects.ts'
import { createQuestionRoom, guestLink, readQuestionRoom, revokeRoom } from '../io/rooms.ts'
import type { Session } from '../core/types.ts'
import { useSession } from '../state/commands.ts'
import { CopyButton } from './CopyButton.tsx'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'

const muted = { color: 'var(--color-secondary)' }
const border = { borderColor: 'var(--color-border)' }
const isExpired = (link: OwnedLink) => link.expiresAt <= Date.now()
const roomLinks = (id: string) => linksFor(id).filter((l) => l.kind === 'room')

interface ClientLinkProps {
  session: Session
  questions: { id: string; text: string }[]
}

export function ClientLink({ session, questions }: ClientLinkProps) {
  const { state, dispatch } = useSession()
  const [links, setLinks] = useState(() => roomLinks(session.id))
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const alive = useRef(new AbortController())
  const canStore = canStoreLinks()
  const wording = questions.map((q) => q.text)
  const valid = questionsSchema.safeParse(wording).success

  useEffect(() => {
    alive.current = new AbortController()
    return () => alive.current.abort()
  }, [])

  const received = (link: OwnedLink) =>
    session.manualReplies.some((r) => r.roomId === link.room)
  const waiting = links.filter((l) => !received(l) && !isExpired(l))
  const waitingKey = waiting.map((l) => l.room).join()

  const check = useCallback(
    async (link: OwnedLink, signal: AbortSignal) => {
      const res = await readQuestionRoom({ room: link.room, token: link.owner }, signal)
      if (signal.aborted) return
      if (!res.ok) {
        setNotes((n) => ({ ...n, [link.room]: res.message }))
        return
      }
      setNotes((n) => ({ ...n, [link.room]: res.value.submitted ? '' : 'No reply yet.' }))
      const answers = res.value.answers
      if (!res.value.submitted || !answers) return
      link.questions?.forEach((q, i) =>
        dispatch({
          type: 'RECEIVE_REPLY',
          sessionId: link.projectId,
          roomId: link.room,
          decisionId: q.decisionId,
          question: q.wording,
          text: answers[i] ?? '',
        }),
      )
    },
    [dispatch],
  )

  useEffect(() => {
    if (!waitingKey) return
    const controller = new AbortController()
    const rooms = new Set(waitingKey.split(','))
    const poll = () => {
      if (document.visibilityState !== 'visible') return
      for (const link of roomLinks(session.id)) {
        if (rooms.has(link.room)) void check(link, controller.signal)
      }
    }
    poll()
    const timer = window.setInterval(poll, 12_000)
    window.addEventListener('focus', poll)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', poll)
    }
  }, [waitingKey, session.id, check])

  async function create() {
    setError('')
    const saved = saveProject(session, state.draftInput)
    if (!saved.ok) {
      setError(`No link was created because the project could not be saved. ${saved.error}`)
      return
    }
    setBusy(true)
    const sent = questions.map((q) => ({ decisionId: q.id, wording: q.text }))
    const res = await createQuestionRoom(sent.map((q) => q.wording))
    if (!res.ok) {
      setError(res.message)
    } else {
      const link: OwnedLink = { projectId: session.id, kind: 'room', ...res.value, questions: sent }
      if (!saveLink(link)) {
        await revokeRoom('room', { room: link.room, token: link.owner })
        setError('This browser could not keep the link key, so the link was closed.')
      } else {
        setConsent(false)
      }
    }
    setLinks(roomLinks(session.id))
    setBusy(false)
  }

  async function close(link: OwnedLink) {
    const res = await revokeRoom('room', { room: link.room, token: link.owner })
    if (!res.ok && res.code !== 'gone') {
      setNotes((n) => ({ ...n, [link.room]: `The link is still open. ${res.message}` }))
      return
    }
    removeLink(link.room)
    setLinks(roomLinks(session.id))
  }

  const hasOpenLink = links.some(
    (link) => !received(link) && !isExpired(link) && link.questions?.map((q) => q.wording).join('\n') === wording.join('\n'),
  )

  return (
    <section className="surface-panel p-6 space-y-4" aria-labelledby="client-link-title">
      <h2 id="client-link-title" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
        Client link
      </h2>
      <p className="text-sm" style={muted}>
        Only the questions below go to the server, in this order. Your client’s request, notes and other questions stay
        here. Anyone with the link can respond once, without identity checks. It expires after 72 hours. Use a trusted
        device.
      </p>
      {wording.length > 0 ? (
        <ol className="list-decimal pl-5 text-sm space-y-1" aria-label="Exact questions that will be sent">
          {questions.map((q) => (
            <li key={q.id} className="break-words">{q.text}</li>
          ))}
        </ol>
      ) : (
        <p className="text-sm">Select at least one question to share.</p>
      )}
      {wording.length > 0 && !valid && (
        <p className="text-sm" role="alert">Send 1 to 10 different, non-empty questions of up to 400 characters each.</p>
      )}
      {hasOpenLink ? (
        <p className="text-sm" role="status">A link for these exact questions is open below. Edit a question to create another.</p>
      ) : (
        <>
        {canStore ? (
          <label className="flex items-start gap-2 text-sm min-h-[44px]">
            <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Save this project and its link key on this device
          </label>
        ) : (
          <p className="text-sm" role="alert">
            This browser blocks storage, so a client link cannot be managed. Copy the message and record the reply manually.
          </p>
        )}
        <button type="button" className="btn-primary" disabled={!canStore || !consent || !valid || busy} onClick={() => void create()}>
          {busy ? 'Creating…' : 'Create client link'}
        </button>
        </>
      )}
      {error && <p className="text-sm font-semibold" role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>}

      {links.map((link, i) => {
        const url = guestLink(window.location.origin, 'room', link)
        const done = received(link)
        const expired = isExpired(link)
        return (
          <div key={link.room} ref={reveal} className="rounded-xl border p-4 space-y-2" style={border}>
            <label className="block text-xs font-semibold">
              Client link {i + 1}
              <input readOnly value={url} className="field-input mt-1 text-sm font-technical" onFocus={(e) => e.target.select()} />
            </label>
            <p className="text-xs" style={muted} role="status">
              {done ? 'Reply received.' : expired ? 'Expired.' : (notes[link.room] ?? 'Waiting for a reply.')} Expires{' '}
              {new Date(link.expiresAt).toLocaleString()}.
            </p>
            {!done && !expired && <EmptyArt kind="replies" className="w-full max-w-[140px] h-auto" />}
            <div className="flex flex-wrap gap-2">
              <CopyButton text={url} label="Copy link" />
              {!done && !expired && (
                <button type="button" className="btn-secondary" onClick={() => void check(link, alive.current.signal)}>
                  Check replies
                </button>
              )}
              <button type="button" className="btn-ghost" onClick={() => void close(link)}>Close link</button>
            </div>
          </div>
        )
      })}
    </section>
  )
}
