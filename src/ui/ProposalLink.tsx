import { reveal } from './reveal.ts'
import { useCallback, useEffect, useState } from 'react'
import { canStoreLinks, linksFor, removeLink, saveLink } from '../io/links.ts'
import { saveProject } from '../io/projects.ts'
import type { OwnedLink } from '../io/links.ts'
import {
  buildProposalPayload,
  createProposalRoom,
  guestLink,
  readProposalRoom,
  revokeRoom,
} from '../io/rooms.ts'
import type { ProposalPayload } from '../../shared/room.ts'
import type { AgreementVersion } from '../core/types.ts'
import { useSession } from '../state/commands.ts'
import { selectVersionResponse } from '../state/selectors.ts'
import { CopyButton } from './CopyButton.tsx'
import { ProposalTerms } from './ProposalTerms.tsx'

interface ProposalLinkProps {
  projectId: string
  version: AgreementVersion
  unresolved: string[]
  blockers: string[]
}

const muted = { color: 'var(--color-secondary)' }

export function ProposalLink({ projectId, version, unresolved, blockers }: ProposalLinkProps) {
  const { state, dispatch } = useSession()
  const response = state.session ? selectVersionResponse(state.session, version.id) : null
  const [link, setLink] = useState<OwnedLink | null>(
    () => linksFor(projectId).find((l) => l.kind === 'proposal' && l.versionId === version.id) ?? null,
  )
  const [preview, setPreview] = useState<ProposalPayload | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [consent, setConsent] = useState(false)
  const answered = Boolean(response)

  const check = useCallback(
    async (signal?: AbortSignal) => {
      if (!link) return
      const result = await readProposalRoom({ room: link.room, token: link.owner }, signal)
      if (signal?.aborted) return
      if (!result.ok) {
        setMessage(result.message)
        return
      }
      const reply = result.value.response
      if (!reply) {
        setMessage('Waiting for a response.')
        return
      }
      setMessage('')
      dispatch({
        type: 'RECORD_PROPOSAL_RESPONSE',
        sessionId: link.projectId,
        versionId: version.id,
        roomId: link.room,
        decision: reply.decision === 'agree' ? 'agrees' : 'changes',
        reason: reply.reason,
        respondedAt: new Date(result.value.respondedAt ?? Date.now()).toISOString(),
      })
    },
    [link, version.id, dispatch],
  )

  useEffect(() => {
    if (!link || answered) return
    const controller = new AbortController()
    const poll = () => {
      if (document.visibilityState === 'visible') void check(controller.signal)
    }
    poll()
    const timer = window.setInterval(poll, 12_000)
    window.addEventListener('focus', poll)
    return () => {
      controller.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', poll)
    }
  }, [link, answered, check])

  function openPreview() {
    setMessage('')
    try {
      setPreview(buildProposalPayload(version, unresolved))
    } catch (error) {
      const issue = (error as { issues?: { path: PropertyKey[]; message: string }[] }).issues?.[0]
      setMessage(`This version cannot be shared. ${issue ? `${issue.path.join('.')}: ${issue.message}.` : ''} Fix that and create a new version.`)
    }
  }

  async function create() {
    if (!preview || busy) return
    if (!canStoreLinks()) {
      setMessage('Storage is blocked, so the owner key cannot be kept. No link was created.')
      return
    }
    if (!state.session) return
    const saved = saveProject(state.session, state.draftInput)
    if (!saved.ok) {
      setMessage(`No link was created because the project could not be saved. ${saved.error}`)
      return
    }
    setBusy(true)
    const result = await createProposalRoom(preview)
    setBusy(false)
    if (!result.ok) {
      setMessage(result.message)
      return
    }
    const { room, owner, guest, expiresAt } = result.value
    const created: OwnedLink = {
      projectId,
      kind: 'proposal',
      versionId: version.id,
      room,
      owner,
      guest,
      expiresAt,
    }
    if (!saveLink(created)) {
      void revokeRoom('proposal', { room, token: owner })
      setMessage('The owner key could not be saved. The link was closed.')
      return
    }
    setPreview(null)
    setLink(created)
  }

  async function close() {
    if (!link || busy) return
    setBusy(true)
    const result = await revokeRoom('proposal', { room: link.room, token: link.owner })
    setBusy(false)
    if (!result.ok && result.code !== 'gone') {
      setMessage(`${result.message} The link is still open and the key is kept.`)
      return
    }
    removeLink(link.room)
    setLink(null)
    setMessage('Link closed.')
  }

  const url = link
    ? guestLink(window.location.origin, 'proposal', link)
    : ''

  return (
    <div className="space-y-2 border-t pt-2" style={{ borderColor: 'var(--color-border)' }}>
      {response && (
        <div className="text-sm" role="status">
          <p className="font-semibold">
            Received by link: {response.decision === 'agrees' ? 'Agrees with this scope' : 'Requests changes'}
          </p>
          {response.reason && <p>{response.reason}</p>}
          <p className="text-xs" style={muted}>
            {new Date(response.respondedAt).toLocaleString()} · applies to version {version.versionNumber} only · link
            holder, identity not verified
          </p>
          {response.decision === 'changes' && (
            <p className="text-xs">
              Open change request. Version {version.versionNumber} stays frozen. Review the scope, then create a new
              version.
            </p>
          )}
        </div>
      )}

      {link ? (
        <div className="space-y-2">
          <label className="block text-xs font-semibold" htmlFor={`link-${version.id}`}>
            Client link for version {version.versionNumber}
          </label>
          <input id={`link-${version.id}`} className="field-input text-xs" readOnly value={url} />
          <p className="text-xs" style={muted}>
            Anyone with this link can respond once. Expires {new Date(link.expiresAt).toLocaleString()}.
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={url} label="Copy client link" />
            {!response && (
              <button type="button" className="btn-secondary text-xs" onClick={() => void check()}>
                Check replies
              </button>
            )}
            <button type="button" className="btn-ghost text-xs" disabled={busy} onClick={() => void close()}>
              Close link
            </button>
          </div>
        </div>
      ) : blockers.length > 0 ? (
        !response && (
          <div className="text-xs" style={muted}>
            <p className="font-semibold">A client link needs these first:</p>
            <ul className="list-disc pl-4">
              {blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )
      ) : preview ? (
        <div ref={reveal} className="space-y-2">
          <p className="text-xs font-semibold">
            Only this goes to the server. It is deleted after 72 hours or when you close the link.
          </p>
          <div className="space-y-2 rounded-xl border p-3 text-xs break-words" style={{ borderColor: 'var(--color-border)' }}>
            <p className="font-semibold">{preview.title}</p>
            <ProposalTerms p={preview} />
          </div>
          <details className="text-xs">
            <summary className="cursor-pointer">Technical data sent (JSON)</summary>
            <pre className="max-h-60 overflow-auto rounded-xl border p-3 font-technical text-[11px] whitespace-pre-wrap" style={{ borderColor: 'var(--color-border)' }}>
              {JSON.stringify(preview, null, 2)}
            </pre>
          </details>
          <label className="flex items-start gap-2 text-xs min-h-[44px]">
            <input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Save this project and its link key on this device
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary text-xs" disabled={busy || !consent} onClick={() => void create()}>
              Create client link
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={() => setPreview(null)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        !response && (
          <button type="button" className="btn-secondary text-xs" onClick={openPreview}>
            Preview client proposal
          </button>
        )
      )}
      {message && (
        <p className="text-xs" role="status" style={muted}>
          {message}
        </p>
      )}
    </div>
  )
}
