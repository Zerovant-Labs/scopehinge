import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import type { SourceOrigin } from '../core/types.ts'
import { loadLinks, removeLink } from '../io/links.ts'
import { exportPrivateReview } from '../io/portable.ts'
import {
  deleteProject,
  isClean,
  isTracked,
  listProjects,
  loadProject,
  PROJECTS_CHANGED,
  renameProject,
  saveCopy,
  saveProject,
  summarize,
  untrack,
  type SaveResult,
  type StoredProject,
} from '../io/projects.ts'
import { revokeRoom } from '../io/rooms.ts'
import { useSession } from '../state/commands.ts'
import { ConfirmationDialog } from './ConfirmationDialog.tsx'

const muted = { color: 'var(--color-secondary)' }

export function SaveStatus() {
  const { state, dispatch } = useSession()
  const { session, draftInput } = state
  const [outcome, setOutcome] = useState<{ id: string; result: SaveResult } | null>(null)
  const latest = useRef({ session, draftInput })

  function save() {
    if (session) setOutcome({ id: session.id, result: saveProject(session, draftInput) })
  }

  useEffect(() => {
    latest.current = { session, draftInput }
    if (!session || !isTracked(session.id)) return
    const flush = () => setOutcome({ id: session.id, result: saveProject(session, draftInput) })
    const timer = window.setTimeout(flush, 300)
    window.addEventListener('pagehide', flush)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', flush)
    }
  }, [session, draftInput])

  const id = session?.id
  useEffect(
    () => () => {
      const { session: last, draftInput: input } = latest.current
      if (last && last.id === id && isTracked(last.id)) saveProject(last, input)
    },
    [id],
  )

  if (!session) return null
  const failure = outcome?.id === session.id && !outcome.result.ok ? outcome.result : null
  const tracked = isTracked(session.id)
  const clean = isClean(session, draftInput)

  function reload() {
    const stored = session && loadProject(session.id)
    if (stored?.ok) dispatch({ type: 'LOAD_PROJECT', session: stored.envelope.session, draftInput: stored.envelope.draftInput })
    else if (session) untrack(session.id)
    setOutcome(null)
  }

  function copy() {
    if (!session) return
    const made = saveCopy(session, draftInput)
    if (made.result.ok) {
      setOutcome(null)
      dispatch({ type: 'LOAD_PROJECT', session: made.session, draftInput })
    } else setOutcome({ id: session.id, result: made.result })
  }

  function backup() {
    if (!session) return
    const result = exportPrivateReview(session)
    if (!result.ok) dispatch({ type: 'NOTIFY', message: result.error, tone: 'warning' })
  }

  return (
    <div role="status" className="save-status no-print mb-4 flex flex-wrap items-center gap-2 text-sm" style={muted}>
      {failure ? (
        <>
          <span style={{ color: 'var(--color-danger)' }}>Unsaved changes. {failure.error}</span>
          {failure.code === 'storage' && <button type="button" className="btn-secondary" onClick={save}>Retry save</button>}
          {failure.code === 'stale' && <button type="button" className="btn-secondary" onClick={reload}>Reload saved version</button>}
          {failure.code !== 'storage' && <button type="button" className="btn-secondary" onClick={copy}>Save as a copy</button>}
          <button type="button" className="btn-secondary" onClick={backup}>Export private backup</button>
        </>
      ) : !tracked ? (
        <>
          <span>Not saved on this device. Refreshing clears it.</span>
          <button type="button" className="btn-secondary" onClick={save}>Save on this device</button>
        </>
      ) : (
        <span>{clean ? 'Saved on this device' : 'Unsaved changes'}</span>
      )}
    </div>
  )
}

export function ReplaceDialog({ pending, onClose }: { pending: { text: string; origin: SourceOrigin } | null; onClose: () => void }) {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const session = state.session
  const unsaved = session && !isClean(session, state.draftInput)
  const linked = session && loadLinks().some((l) => l.projectId === session.id)

  function run(type: 'ANALYZE' | 'REPLACE_SOURCE') {
    if (!pending) return
    dispatch({ type, ...pending })
    onClose()
    navigate('/review')
  }

  return (
    <ConfirmationDialog
      open={pending !== null}
      title="You already have a project open"
      description={`Revising keeps “${session?.title ?? ''}” with its history, replies and versions. Starting new leaves it behind.${unsaved ? ' It has unsaved changes that starting new would lose.' : ''}${linked ? ' Client links already sent still show the old questions.' : ''}`}
      confirmLabel="Revise this project"
      secondaryAction={{ label: 'Start a new project', onClick: () => run('ANALYZE') }}
      onConfirm={() => run('REPLACE_SOURCE')}
      onCancel={onClose}
    />
  )
}

function downloadRaw(id: string, raw: string) {
  const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${id}.unreadable.json`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function RecentProjects() {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const [projects, setProjects] = useState(listProjects)
  const [renaming, setRenaming] = useState<{ id: string; title: string } | null>(null)
  const [resuming, setResuming] = useState<string | null>(null)
  const [removing, setRemoving] = useState<{ project: StoredProject; live: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const refresh = () => setProjects(listProjects())
    window.addEventListener('storage', refresh)
    window.addEventListener(PROJECTS_CHANGED, refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener(PROJECTS_CHANGED, refresh)
    }
  }, [])

  const warn = (message: string) => dispatch({ type: 'NOTIFY', message, tone: 'warning' })

  function open(id: string) {
    const stored = loadProject(id)
    setResuming(null)
    if (!stored?.ok) return warn('This saved project could not be opened. It was kept unchanged.')
    dispatch({ type: 'LOAD_PROJECT', session: stored.envelope.session, draftInput: stored.envelope.draftInput })
    navigate(stored.envelope.session.sources.length ? '/review' : '/agreement')
  }

  function resume(id: string) {
    const current = state.session
    if (current && current.id !== id && !isClean(current, state.draftInput)) setResuming(id)
    else open(id)
  }

  function rename() {
    if (!renaming?.title.trim()) return
    const title = renaming.title.trim()
    if (state.session?.id === renaming.id) dispatch({ type: 'SET_TITLE', title })
    else {
      const result = renameProject(renaming.id, title)
      if (!result.ok) warn(result.error)
    }
    setRenaming(null)
  }

  async function remove() {
    if (!removing || busy) return
    setBusy(true)
    const { id } = removing.project
    for (const link of loadLinks().filter((l) => l.projectId === id)) {
      if (link.expiresAt > Date.now()) {
        const closed = await revokeRoom(link.kind, { room: link.room, token: link.owner })
        if (!closed.ok && closed.code !== 'gone') {
          setBusy(false)
          setRemoving(null)
          return warn(`Could not close the client link, so the project was kept. ${closed.message}`)
        }
      }
      removeLink(link.room)
    }
    setBusy(false)
    setRemoving(null)
    if (!deleteProject(id)) return warn('This browser could not delete the saved project.')
    dispatch({ type: 'NOTIFY', message: 'Saved project deleted.', tone: 'success' })
  }

  if (!projects.length) return null

  function askRemove(project: StoredProject) {
    const live = loadLinks().some((l) => l.projectId === project.id && l.expiresAt > Date.now())
    setRemoving({ project, live })
  }

  return (
    <section aria-labelledby="recent-projects" className="surface-panel mt-8 p-5 md:p-6 space-y-3">
      <h2 id="recent-projects" className="text-lg font-semibold">Saved on this device</h2>
      <ul className="space-y-3">
        {projects.map((project) => {
          if (!project.ok) {
            return (
              <li key={project.id} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="mr-auto">Unreadable saved project. {project.error}</span>
                <button type="button" className="btn-secondary" onClick={() => downloadRaw(project.id, project.raw)}>Download raw data</button>
                <button type="button" className="btn-ghost" onClick={() => askRemove(project)}>Delete</button>
              </li>
            )
          }
          const { session, savedAt } = project.envelope
          const { unanswered, next } = summarize(session)
          return (
            <li key={project.id} className="flex flex-wrap items-center gap-2 border-t pt-3" style={{ borderColor: 'var(--color-border)' }}>
              {renaming?.id === project.id ? (
                <form className="mr-auto flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); rename() }}>
                  <input
                    aria-label="Project name"
                    className="field-input"
                    autoFocus
                    maxLength={200}
                    value={renaming.title}
                    onChange={(e) => setRenaming({ id: project.id, title: e.target.value })}
                    onKeyDown={(e) => { if (e.key === 'Escape') setRenaming(null) }}
                  />
                  <button type="submit" className="btn-secondary">Save name</button>
                </form>
              ) : (
                <div className="mr-auto min-w-0">
                  <p className="text-sm font-semibold break-words">{session.title}</p>
                  <p className="text-xs" style={muted}>
                    Saved {new Date(savedAt).toLocaleString()} · {unanswered} unanswered · Next: {next}
                  </p>
                </div>
              )}
              <button type="button" className="btn-secondary" onClick={() => resume(project.id)}>Resume</button>
              <button type="button" className="btn-ghost" onClick={() => setRenaming({ id: project.id, title: session.title })}>Rename</button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  const result = exportPrivateReview(session)
                  if (!result.ok) warn(result.error)
                }}
              >
                Private backup
              </button>
              <button type="button" className="btn-ghost" onClick={() => askRemove(project)}>Delete</button>
            </li>
          )
        })}
      </ul>
      <ConfirmationDialog
        open={resuming !== null}
        title="Leave unsaved work?"
        description="The project open in this tab has unsaved changes. Resuming another project discards them."
        confirmLabel="Discard and resume"
        danger
        secondaryAction={{
          label: 'Save private review',
          onClick: () => {
            if (!state.session) return
            const result = exportPrivateReview(state.session)
            if (!result.ok) warn(result.error)
          },
        }}
        onCancel={() => setResuming(null)}
        onConfirm={() => { if (resuming) open(resuming) }}
      />
      <ConfirmationDialog
        open={removing !== null}
        title="Delete saved project?"
        description={removing?.live
          ? 'This project has a live client link. The link is closed on the server first. If that fails, the project stays here so you can retry.'
          : 'This removes the project from this device. It cannot be undone.'}
        confirmLabel={removing?.live ? 'Close link and delete local project' : 'Delete project'}
        danger
        onCancel={() => setRemoving(null)}
        onConfirm={() => { void remove() }}
      />
    </section>
  )
}
