import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Upload } from 'lucide-react'
import { MAX_IMPORT_BYTES } from '../../shared/constants.ts'
import { canonicalizeAgreementTerms, sha256Hex } from '../features/settlement/canonical.ts'
import { exportPrivateReview, parseImportedFileText } from '../io/portable.ts'
import type { ImportParseResult } from '../io/portable.ts'
import { untrack } from '../io/projects.ts'
import { useSession } from '../state/commands.ts'
import { ConfirmationDialog } from './ConfirmationDialog.tsx'

export function ImportButton({ label, className = 'btn-secondary' }: { label: string; className?: string }) {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Exclude<ImportParseResult, { kind: 'error' }> | null>(null)
  const [reading, setReading] = useState(false)
  const title = pending?.kind === 'private' ? pending.session.title : pending?.agreement.terms.title
  const description = pending?.kind === 'agreement'
    ? `“${title}”, version ${pending.agreement.versionNumber}, with ${pending.agreement.terms.scope.length} scope items.`
    : `Private review “${title}”.`

  async function readFile(file: File) {
    setReading(true)
    try {
      const parsed = parseImportedFileText(file.size <= MAX_IMPORT_BYTES ? await file.text() : '', file.size)
      if (parsed.kind === 'error') {
        dispatch({ type: 'NOTIFY', message: parsed.error, tone: 'warning' })
        return
      }
      if (parsed.kind === 'agreement' && parsed.agreement.digest) {
        const digest = await sha256Hex(canonicalizeAgreementTerms(parsed.agreement.terms))
        if (digest !== parsed.agreement.digest) {
          dispatch({ type: 'NOTIFY', message: 'The agreement digest does not match the imported terms.', tone: 'warning' })
          return
        }
      }
      setPending(parsed)
    } catch {
      dispatch({ type: 'NOTIFY', message: 'Could not read or verify this file. Try selecting it again.', tone: 'warning' })
    } finally {
      setReading(false)
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={() => { if (!reading) input.current?.click() }} aria-disabled={reading}>
        <Upload className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file && !reading) void readFile(file)
        }}
      />
      <ConfirmationDialog
        open={pending !== null}
        title="Import ScopeHinge file?"
        description={`${description}${state.session || state.draftInput ? ' This replaces the current work in this tab.' : ''}`}
        confirmLabel="Import file"
        secondaryAction={state.session ? {
          label: 'Save private review',
          onClick: () => {
            if (!state.session) return
            const result = exportPrivateReview(state.session)
            if (!result.ok) dispatch({ type: 'NOTIFY', message: result.error, tone: 'warning' })
          },
        } : undefined}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (!pending) return
          if (pending.kind === 'private') {
            untrack(pending.session.id)
            dispatch({ type: 'IMPORT_REVIEW', session: pending.session })
            navigate(pending.session.sources.length ? '/review' : '/agreement')
          } else {
            dispatch({ type: 'IMPORT_AGREEMENT', agreement: pending.agreement })
            navigate('/agreement')
          }
          dispatch({ type: 'NOTIFY', message: pending.warning ?? 'Private review imported.', tone: pending.warning ? 'warning' : 'success' })
          setPending(null)
        }}
      />
    </>
  )
}
