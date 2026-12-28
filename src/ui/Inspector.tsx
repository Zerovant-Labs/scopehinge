import { useEffect, useRef, useState } from 'react'
import { Trash2, X } from 'lucide-react'
import type { Decision, Edit, Point } from '../core/types.ts'
import { DecisionFork } from '../illustrations/DecisionFork.tsx'

interface InspectorProps {
  point: Point | null
  decision: Decision | null
  latestEdit?: Edit
  isEditing: boolean
  onCloseEdit: () => void
  onSaveEdit: (nextText: string, owner: Point['owner']) => void
  onRemove: () => void
  onRestore?: () => void
  onOpenClarify?: (decisionId: string) => void
}

export function Inspector({
  point,
  decision,
  latestEdit,
  isEditing,
  onCloseEdit,
  onSaveEdit,
  onRemove,
  onRestore,
  onOpenClarify,
}: InspectorProps) {
  const baseText = point ? (latestEdit && latestEdit.disposition !== 'omitted' ? latestEdit.nextText : point.label) : ''
  const [draftKey, setDraftKey] = useState('')
  const currentKey = `${point?.id ?? ''}:${isEditing ? 'edit' : 'view'}:${baseText}`
  const [draftText, setDraftText] = useState(baseText)
  const [draftOwner, setDraftOwner] = useState<Point['owner']>(point?.owner ?? 'unknown')
  if (draftKey !== currentKey) {
    setDraftKey(currentKey)
    setDraftText(baseText)
    setDraftOwner(point?.owner ?? 'unknown')
  }
  const mobileDialogRef = useRef<HTMLDialogElement | null>(null)
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)')
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    const dialog = mobileDialogRef.current
    if (!dialog) return
    if (isMobile && isEditing && point && !dialog.open) {
      dialog.showModal()
    } else if ((!isMobile || !isEditing || !point) && dialog.open) {
      dialog.close()
    }
  }, [isMobile, isEditing, point])

  if (!point) return null

  const forkOptions =
    decision?.exampleKind === 'booking'
      ? { left: 'Request only', right: 'Instant booking' }
      : decision?.exampleKind === 'clip'
        ? { left: '3 pairs (1 format each)', right: '6 pairs (both per clip)' }
        : null

  const content = (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-technical text-[11px] uppercase tracking-wider opacity-75">
            Technical evidence
          </p>
          <h3 className="text-lg font-semibold leading-snug mt-0.5">{point.label}</h3>
        </div>
        {isEditing && (
          <button
            type="button"
            onClick={onCloseEdit}
            aria-label="Close inspector"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 font-technical text-xs opacity-90">
        <div>
          <dt className="opacity-65">Status</dt>
          <dd className="capitalize">{point.status}</dd>
        </div>
        <div>
          <dt className="opacity-65">Owner</dt>
          <dd className="capitalize">{point.owner}</dd>
        </div>
        <div>
          <dt className="opacity-65">Polarity</dt>
          <dd className="capitalize">{point.polarity}</dd>
        </div>
        <div>
          <dt className="opacity-65">Phase</dt>
          <dd>{point.phase ?? 'unspecified'}</dd>
        </div>
        {point.spans[0] && (
          <div className="col-span-2">
            <dt className="opacity-65">UTF-16 offsets</dt>
            <dd>
              [{point.spans[0].start}, {point.spans[0].end}) · “{point.spans[0].exact}”
            </dd>
          </div>
        )}
      </dl>

      <p className="text-xs leading-relaxed opacity-85">{point.reason}</p>

      {forkOptions && (
        <div className="rounded-xl bg-white p-3" style={{ color: 'var(--color-ink)' }}>
          <p className="text-xs font-semibold mb-2">Possible outcomes (examples only)</p>
          <DecisionFork
            decisionKey={decision?.id ?? point.id}
            leftLabel={forkOptions.left}
            rightLabel={forkOptions.right}
          />
          {onOpenClarify && decision && (
            <button
              type="button"
              onClick={() => onOpenClarify(decision.id)}
              className="btn-secondary mt-3 min-h-[38px] text-xs"
            >
              Open clarification preview
            </button>
          )}
        </div>
      )}

      {isEditing && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (draftText.trim()) onSaveEdit(draftText, draftOwner)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation()
              onCloseEdit()
            }
          }}
          className="space-y-3 rounded-xl bg-white p-4"
          style={{ color: 'var(--color-ink)' }}
        >
          <div>
            <label htmlFor="edit-point-text" className="block text-xs font-semibold mb-1">
              Proposed wording
            </label>
            <textarea
              id="edit-point-text"
              rows={2}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              className="field-textarea text-sm"
            />
          </div>
          <div>
            <label htmlFor="edit-point-owner" className="block text-xs font-semibold mb-1">
              Owner
            </label>
            <select
              id="edit-point-owner"
              value={draftOwner}
              onChange={(e) => setDraftOwner(e.target.value as Point['owner'])}
              className="field-input text-sm"
            >
              <option value="builder">Builder</option>
              <option value="client">Client</option>
              <option value="shared">Shared</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Changes that alter quantities, ownership, negation, or milestones stay marked as unverified proposals.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {latestEdit?.disposition === 'omitted' && onRestore ? (
              <button type="button" className="btn-secondary min-h-[38px]" onClick={onRestore}>
                Restore item
              </button>
            ) : (
              <button
                type="button"
                className="btn-ghost min-h-[38px] text-xs"
                style={{ color: 'var(--color-danger)' }}
                onClick={onRemove}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Omit item</span>
              </button>
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-secondary min-h-[38px]" onClick={onCloseEdit}>
                Cancel
              </button>
              <button type="submit" className="btn-primary min-h-[38px]">
                Save
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  )

  if (isMobile && isEditing) {
    return (
      <dialog
        ref={mobileDialogRef}
        aria-modal="true"
        aria-label="Evidence inspector"
        onCancel={(e) => {
          e.preventDefault()
          onCloseEdit()
        }}
        className="mt-auto mb-0 mx-0 w-full max-w-none rounded-t-[20px] rounded-b-none border-t p-5 pb-8 text-white shadow-2xl backdrop:bg-[#19152D]/40"
        style={{ backgroundColor: 'var(--color-inspector)', borderColor: 'rgba(255,255,255,0.12)' }}
      >
        {content}
      </dialog>
    )
  }

  return (
    <aside
      aria-label="Evidence inspector"
      className="rounded-[18px] p-5 text-white"
      style={{ backgroundColor: 'var(--color-inspector)' }}
    >
      {content}
    </aside>
  )
}
