import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router'
import { parseGuestFragment, readQuestionRoom, submitAnswers } from '../io/rooms.ts'
import type { RoomAccess } from '../io/rooms.ts'
import type { QuestionView } from '../../shared/room.ts'
import { burst } from '../fx/burst.ts'
import { ReplyScene } from '../illustrations/ReplyScene.tsx'

type Status =
  | { name: 'loading' }
  | { name: 'error'; message: string; retry: boolean }
  | { name: 'form'; view: QuestionView }
  | { name: 'sent'; sent: { question: string; answer: string }[] }
  | { name: 'received' }

const muted = { color: 'var(--color-secondary)' }
const BAD_LINK: Status = { name: 'error', message: 'This link is incomplete or invalid. Ask the sender for a new one.', retry: false }

function RespondForm({ access }: { access: RoomAccess }) {
  const [status, setStatus] = useState<Status>({ name: 'loading' })
  const [answers, setAnswers] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const fetchStatus = useCallback(
    (signal?: AbortSignal) =>
      readQuestionRoom(access, signal).then((res) => {
        if (signal?.aborted) return
        if (!res.ok) {
          setStatus({ name: 'error', message: res.message, retry: res.code !== 'gone' && res.code !== 'forbidden' })
        } else if (res.value.role !== 'guest') {
          setStatus(BAD_LINK)
        } else {
          setStatus(res.value.submitted ? { name: 'received' } : { name: 'form', view: res.value })
        }
      }),
    [access],
  )

  useEffect(() => {
    const controller = new AbortController()
    void fetchStatus(controller.signal)
    return () => controller.abort()
  }, [fetchStatus])

  async function submit(view: QuestionView, button: Element | null) {
    const filled = view.questions.map((_, i) => (answers[i] ?? '').trim())
    if (filled.every((a) => !a)) {
      setError('Answer at least one question before sending.')
      return
    }
    setBusy(true)
    setError('')
    const res = await submitAnswers(access, filled)
    if (res.ok) {
      if (button) burst(button)
      setStatus({ name: 'sent', sent: view.questions.map((question, i) => ({ question, answer: filled[i] ?? '' })) })
    } else if (res.code === 'already_submitted') {
      setStatus({ name: 'received' })
    } else {
      const check = await readQuestionRoom(access)
      if (check.ok && check.value.submitted) setStatus({ name: 'received' })
      else setError(`${res.message} Your answers are still here.`)
    }
    setBusy(false)
  }

  if (status.name === 'loading') return <p className="text-sm" role="status">Loading the questions…</p>

  if (status.name === 'error') {
    return (
      <div className="surface-panel p-6 space-y-3" role="alert">
        <p>{status.message}</p>
        {status.retry && (
          <button type="button" className="btn-secondary" onClick={() => { setStatus({ name: 'loading' }); void fetchStatus() }}>
            Try again
          </button>
        )}
      </div>
    )
  }

  if (status.name === 'received') {
    return (
      <div className="surface-panel p-6 space-y-2" role="status">
        <ReplyScene state="received" />
        <h2 className="text-lg font-semibold">A response has been received</h2>
        <p className="text-sm" style={muted}>Only one response is accepted. You can close this page.</p>
      </div>
    )
  }

  if (status.name === 'sent') {
    return (
      <div className="surface-panel p-6 space-y-3" role="status">
        <ReplyScene state="sent" />
        <h2 className="text-lg font-semibold">Your response was sent</h2>
        {status.sent.map((s) => (
          <div key={s.question} className="text-sm">
            <p className="font-semibold">{s.question}</p>
            <p className="whitespace-pre-wrap break-words" style={muted}>{s.answer || 'Skipped'}</p>
          </div>
        ))}
      </div>
    )
  }

  const { view } = status
  return (
    <form
      className="surface-panel p-6 space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        void submit(view, (e.nativeEvent as SubmitEvent).submitter)
      }}
    >
      <ReplyScene state="ready" className="w-full max-w-[220px] h-auto mx-auto" />
      <p className="text-sm" style={muted}>
        Answer what you can and leave the rest blank. You can send one response only. Anyone holding this link can respond,
        so your identity is not verified. This link expires {new Date(view.expiresAt).toLocaleString()}.
      </p>
      {view.questions.map((question, i) => (
        <label key={question} className="block text-sm font-semibold">
          {i + 1}. {question}
          <textarea
            className="field-textarea mt-1 text-sm font-normal"
            rows={3}
            maxLength={300}
            value={answers[i] ?? ''}
            onChange={(e) =>
              setAnswers((prev) => view.questions.map((_, j) => (j === i ? e.target.value : (prev[j] ?? ''))))
            }
          />
          <span className="block text-xs font-normal" style={muted}>
            {(answers[i] ?? '').length}/300{!(answers[i] ?? '').trim() && ' · will be sent as skipped'}
          </span>
        </label>
      ))}
      {error && <p className="text-sm font-semibold" role="alert" style={{ color: 'var(--color-danger)' }}>{error}</p>}
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy ? 'Sending…' : 'Send response'}
      </button>
    </form>
  )
}

export function Respond() {
  const { hash } = useLocation()
  const access = useMemo(() => parseGuestFragment(hash), [hash])

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="page-title" tabIndex={-1}>Questions about your request</h1>
      <p className="text-sm" style={muted}>Your freelancer asked these before agreeing the work.</p>
      {access ? <RespondForm key={hash} access={access} /> : <p role="alert">This link is incomplete or invalid. Ask the sender for a new one.</p>}
    </div>
  )
}
