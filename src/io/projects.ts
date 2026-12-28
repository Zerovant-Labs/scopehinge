import { PROJECT_ENVELOPE_VERSION } from '../../shared/constants.ts'
import type { ProjectEnvelope } from '../../shared/schemas.ts'
import { createDefaultDeps } from '../core/verify.ts'
import type { Session } from '../core/types.ts'
import { selectOpenDecisions } from '../state/selectors.ts'
import { parseProjectEnvelope } from './portable.ts'

const PREFIX = 'scopehinge.project.v1.'
export const PROJECTS_CHANGED = 'scopehinge:projects'

const announce = () => window.dispatchEvent(new Event(PROJECTS_CHANGED))

export function currentRaw(session: Session | null): string | null {
  return session?.sources.filter((s) => s.origin !== 'manualReply').at(-1)?.raw ?? null
}

interface Seen {
  revision: number
  session: Session
  draftInput: string
}

const seen = new Map<string, Seen>()

export type SaveResult = { ok: true } | { ok: false; code: 'stale' | 'storage' | 'invalid'; error: string }

export type StoredProject =
  | { ok: true; id: string; envelope: ProjectEnvelope }
  | { ok: false; id: string; raw: string; error: string }

export const isTracked = (id: string) => seen.has(id)

export const untrack = (id: string) => void seen.delete(id)

export function isClean(session: Session, draftInput: string): boolean {
  const last = seen.get(session.id)
  return last?.session === session && last.draftInput === draftInput
}

function read(id: string): StoredProject | null {
  const raw = localStorage.getItem(PREFIX + id)
  if (raw === null) return null
  const parsed = parseProjectEnvelope(raw)
  return parsed.ok ? { ok: true, id, envelope: parsed.envelope } : { ok: false, id, raw, error: parsed.error }
}

export function saveProject(session: Session, draftInput: string): SaveResult {
  if (isClean(session, draftInput)) return { ok: true }
  try {
    const stored = read(session.id)
    if (stored && !stored.ok) return { ok: false, code: 'invalid', error: stored.error }
    // shortcut: read then write is not locked across processes, move to navigator.locks if two-tab races show up.
    if (stored?.envelope.revision !== seen.get(session.id)?.revision) {
      return { ok: false, code: 'stale', error: 'This project was changed or deleted in another tab.' }
    }
    const revision = (stored?.envelope.revision ?? 0) + 1
    const json = JSON.stringify({
      kind: 'scopehinge-project',
      envelopeVersion: PROJECT_ENVELOPE_VERSION,
      name: session.title,
      revision,
      savedAt: new Date().toISOString(),
      draftInput,
      session,
    })
    const check = parseProjectEnvelope(json)
    if (!check.ok) return { ok: false, code: 'invalid', error: check.error }
    localStorage.setItem(PREFIX + session.id, json)
    seen.set(session.id, { revision, session, draftInput })
    announce()
    return { ok: true }
  } catch {
    return { ok: false, code: 'storage', error: 'This browser could not write to local storage.' }
  }
}

export function loadProject(id: string): StoredProject | null {
  try {
    const stored = read(id)
    if (stored?.ok) {
      const { revision, session, draftInput } = stored.envelope
      seen.set(id, { revision, session, draftInput })
    }
    return stored
  } catch {
    return null
  }
}

export function listProjects(): StoredProject[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .flatMap((key) => read(key.slice(PREFIX.length)) ?? [])
      .sort((a, b) => (b.ok ? b.envelope.savedAt : '').localeCompare(a.ok ? a.envelope.savedAt : ''))
  } catch {
    return []
  }
}

export function renameProject(id: string, title: string): SaveResult {
  const stored = loadProject(id)
  if (!stored?.ok) return { ok: false, code: 'invalid', error: 'This saved project could not be read.' }
  return saveProject({ ...stored.envelope.session, title }, stored.envelope.draftInput)
}

export function saveCopy(session: Session, draftInput: string): { result: SaveResult; session: Session } {
  const copy = { ...session, id: createDefaultDeps().createId('ses'), title: `${session.title.slice(0, 280)} (copy)` }
  return { result: saveProject(copy, draftInput), session: copy }
}

export function deleteProject(id: string): boolean {
  try {
    localStorage.removeItem(PREFIX + id)
    seen.delete(id)
    announce()
    return true
  } catch {
    return false
  }
}

export function summarize(session: Session): { unanswered: number; next: string } {
  const unanswered = selectOpenDecisions(session).length
  const latest = session.agreementVersions.at(-1)
  const next = unanswered
    ? 'Resolve open questions'
    : !latest
      ? 'Prepare agreement'
      : session.proposalResponses?.some((r) => r.versionId === latest.id)
        ? 'Log delivery'
        : 'Get a response to the proposal'
  return { unanswered, next }
}
