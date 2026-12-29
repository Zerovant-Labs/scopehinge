import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Pencil, Sparkles, Undo2 } from 'lucide-react'
import type { Point, StatusFilter } from '../core/types.ts'
import { findSpanInRaw } from '../core/source.ts'
import { DecisionFork } from '../illustrations/DecisionFork.tsx'
import { fetchCapabilities, requestAdditionalDetails } from '../io/ai.ts'
import { useSession } from '../state/commands.ts'
import {
  selectBrief,
  selectCounts,
  selectCoverage,
  selectCurrentSource,
  selectOpenDecisions,
  selectFilteredPoints,
  selectTopDecision,
} from '../state/selectors.ts'
import { ConfirmationDialog, Modal } from '../ui/ConfirmationDialog.tsx'
import { CopyButton } from '../ui/CopyButton.tsx'
import { FactRow } from '../ui/FactRow.tsx'
import { Inspector } from '../ui/Inspector.tsx'
import { SourcePanel } from '../ui/SourcePanel.tsx'
import { EmptyArt } from '../illustrations/EmptyArt.tsx'
import { CountUp } from '../fx/CountUp.tsx'
import { useStagger } from '../fx/hooks.ts'

export function Review() {
  const { state, dispatch } = useSession()
  const navigate = useNavigate()
  const headingRef = useRef<HTMLHeadingElement | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft] = useState('')
  const [editingPointId, setEditingPointId] = useState<string | null>(null)
  const [showAddModal, setShowAddModal] = useState(false)
  const [showEditSource, setShowEditSource] = useState(false)
  const [clause, setClause] = useState<{ start: number; end: number } | null>(null)
  const [sourceDraft, setSourceDraft] = useState('')
  const [manualLabel, setManualLabel] = useState('')
  const [manualKind, setManualKind] = useState<Point['kind']>('task')
  const [manualOwner, setManualOwner] = useState<Point['owner']>('builder')
  const [manualReason, setManualReason] = useState('')
  const [aiCap, setAiCap] = useState<{ aiEnabled: boolean; model: string }>({ aiEnabled: false, model: 'local-only' })
  const [aiConsentOpen, setAiConsentOpen] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const aiAbortRef = useRef<AbortController | null>(null)
  const activeReqIdRef = useRef<string | null>(null)

  const session = state.session
  const source = selectCurrentSource(session)
  const counts = selectCounts(session)
  const listRef = useStagger<HTMLDivElement>(undefined, [session?.id, session?.activeFilter])
  const filteredPoints = selectFilteredPoints(session)
  const topDecision = selectTopDecision(session)
  const openDecisions = selectOpenDecisions(session)

  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void fetchCapabilities(controller.signal).then(setAiCap)
    return () => {
      controller.abort()
      aiAbortRef.current?.abort()
    }
  }, [])

  if (!session || !source) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center surface-panel p-8">
        <EmptyArt kind="review" />
        <h1 className="page-title mb-3">No active review</h1>
        <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
          Paste a client request or choose an example to inspect evidence, questions and an editable brief.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-primary">Start a review</Link>
          <Link to="/demo" className="btn-secondary">Try an example</Link>
        </div>
      </div>
    )
  }

  const latestEditMap = new Map<string, (typeof session.edits)[number]>()
  for (const edit of session.edits) {
    latestEditMap.set(edit.targetId, edit)
  }

  const selectedPoint = session.points.find((p) => p.id === session.selectedPointId) ?? null
  const linkedDecision =
    openDecisions.find((d) => selectedPoint && d.pointIds.includes(selectedPoint.id)) ?? topDecision
  const showBookingScene = openDecisions.some((d) => d.field.startsWith('booking.'))
  const brief = selectBrief(session)
  const coverage = selectCoverage(session)
  const unresolvedClauses = coverage.filter((c) => c.status === 'unresolved').length
  const replySourceIds = new Set(session.sources.filter((s) => s.origin === 'manualReply').map((s) => s.id))

  async function runAiCheck() {
    if (!session || !source) return
    setAiConsentOpen(false)
    aiAbortRef.current?.abort()
    const controller = new AbortController()
    aiAbortRef.current = controller
    const reqId = `req_${crypto.randomUUID().slice(0, 8)}`
    activeReqIdRef.current = reqId
    const sentSourceRev = session.sourceRevision
    const sentEditRev = session.editRevision
    setAiBusy(true)
    const res = await requestAdditionalDetails(
      { requestId: reqId, revision: sentSourceRev, text: source.raw },
      controller.signal,
    )
    setAiBusy(false)
    if (controller.signal.aborted || activeReqIdRef.current !== reqId) return
    if (!res.ok) {
      dispatch({ type: 'NOTIFY', message: res.error, tone: 'warning' })
      return
    }
    if (res.requestId !== reqId || res.revision !== sentSourceRev) return
    const existingQuotes = new Set(session.points.flatMap((p) => p.spans.map((s) => s.exact.toLowerCase())))
    const valid = res.candidates
      .filter((c) => !existingQuotes.has(c.exactQuote.toLowerCase()))
      .filter((c) => findSpanInRaw(source, c.exactQuote, c.contextBefore, c.contextAfter) !== null)
      .map((c, idx) => ({
        id: `ai_${reqId}_${idx}`,
        exactQuote: c.exactQuote,
        label: c.label,
        kind: c.kind,
        owner: c.owner,
        modality: c.modality,
      }))
    dispatch({ type: 'SET_AI_SUGGESTIONS', sessionId: session.id, sourceRevision: sentSourceRev, editRevision: sentEditRev, suggestions: valid })
    dispatch({
      type: 'NOTIFY',
      message: valid.length > 0 ? `${valid.length} candidate suggestion(s) ready for review.` : 'No additional uncaptured details found.',
      tone: 'neutral',
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          {editingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (titleDraft.trim()) dispatch({ type: 'SET_TITLE', title: titleDraft.trim() })
                setEditingTitle(false)
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                aria-label="Project title"
                className="field-input max-w-[320px] font-semibold"
                autoFocus
              />
              <button type="submit" className="btn-primary">Save</button>
              <button type="button" className="btn-secondary" onClick={() => setEditingTitle(false)}>Cancel</button>
            </form>
          ) : (
            <>
              <h1 ref={headingRef} tabIndex={-1} className="page-title line-clamp-2 break-words pb-1">
                {session.title}
              </h1>
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(session.title)
                  setEditingTitle(true)
                }}
                aria-label="Edit project title"
                className="btn-ghost px-2"
              >
                <Pencil className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.undoStack.length > 0 && (
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'UNDO' })
                dispatch({ type: 'NOTIFY', message: 'Last edit undone.', tone: 'neutral' })
              }}
              className="btn-secondary"
            >
              <Undo2 className="h-4 w-4" aria-hidden="true" />
              <span>Undo</span>
            </button>
          )}
          {brief.stale ? (
            <Link to="/brief" className="btn-secondary">Brief changed. Compare before copying</Link>
          ) : (
            <CopyButton text={brief.text} label="Copy brief" variant="primary" />
          )}
        </div>
      </div>

      <div className="review-grid">
        <div className="space-y-4">
          <SourcePanel
            source={source}
            points={session.points}
            selectedPointId={session.selectedPointId}
            onSelectPoint={(id) => dispatch({ type: 'SELECT_POINT', pointId: id })}
            onEditInput={() => {
              setSourceDraft(source.raw)
              setShowEditSource(true)
            }}
            onAddMissedDetail={() => setShowAddModal(true)}
            sources={session.sources}
            showBookingScene={showBookingScene}
          />
        </div>

        <div className="space-y-5 min-w-0">
          <section className="surface-panel-active p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2
                className="text-2xl font-semibold"
                style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.02em' }}
              >
                Scope review
              </h2>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter items by status">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'confirmed', label: 'Confirmed' },
                    { key: 'unclear', label: 'Unclear' },
                    { key: 'missing', label: 'Missing' },
                  ] as Array<{ key: StatusFilter; label: string }>
                ).map((f) => {
                  const active = session.activeFilter === f.key
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_FILTER', filter: f.key })}
                      aria-pressed={active}
                      className="min-h-[44px] rounded-full px-3 text-xs font-semibold border cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--color-selected)' : '#FFFFFF',
                        borderColor: active ? 'var(--color-brand)' : 'var(--color-border)',
                        color: active ? 'var(--color-brand)' : 'var(--color-secondary)',
                      }}
                    >
                      {f.label} (<CountUp value={counts[f.key]} />)
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Link to="/brief" className="btn-secondary">Open brief</Link>
              <Link to="/questions" className="btn-secondary">
                Send questions ({openDecisions.length} open)
              </Link>
            </div>

            {topDecision && (
              <div
                className="mb-4 rounded-[18px] p-5 border"
                style={{
                  backgroundColor: '#F4F0FF',
                  borderColor: '#DFD6FA',
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 max-w-[540px]">
                    <span
                      className="inline-flex rounded-full px-3 py-1 text-xs font-semibold"
                      style={{ backgroundColor: '#E2D8FD', color: 'var(--color-missing-ink)' }}
                    >
                      Ask the client
                    </span>
                    <p className="text-[18px] font-semibold leading-snug" style={{ color: 'var(--color-ink)' }}>
                      {session.questionOverrides[topDecision.id] ?? topDecision.prompt}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topDecision.exampleKind && (
                      <Link
                        to={`/clarify?decision=${encodeURIComponent(topDecision.id)}`}
                        className="btn-secondary text-xs"
                      >
                        Try scenario
                      </Link>
                    )}
                    <CopyButton
                      text={session.questionOverrides[topDecision.id] ?? topDecision.prompt}
                      label="Copy question"
                    />
                  </div>
                </div>

                {topDecision.exampleKind === 'booking' && (
                  <div className="mt-3">
                    <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-secondary)' }}>
                      Possible outcomes (not added to scope)
                    </p>
                    <DecisionFork
                      decisionKey={topDecision.id}
                      leftLabel="Request only"
                      rightLabel="Instant booking"
                    />
                  </div>
                )}

                {topDecision.exampleKind === 'clip' && (
                  <div className="mt-3">
                    <p className="text-xs font-medium mb-1" style={{ color: 'var(--color-secondary)' }}>
                      Possible outcomes (not added to scope)
                    </p>
                    <DecisionFork
                      decisionKey={topDecision.id}
                      leftLabel="3 pairs (1 format each)"
                      rightLabel="6 pairs (both per clip)"
                    />
                  </div>
                )}
              </div>
            )}

            {session.calculations.length > 0 && (
              <div
                className="mb-4 rounded-xl border p-3.5 text-sm"
                style={{ backgroundColor: 'var(--color-confirmed-bg)', borderColor: '#B8E5CE', color: 'var(--color-confirmed-ink)' }}
              >
                <span className="font-semibold">Derived quantity: </span>
                {session.calculations.map((c) => `${c.result} ${c.unit} (${c.expression})`).join('; ')}
              </div>
            )}

            <div ref={listRef} className="divide-y divide-[var(--color-border)]">
              {filteredPoints.map((pt) => (
                <div
                  key={pt.id}
                  className={`py-1 first:pt-0 ${pt.spans.some((s) => replySourceIds.has(s.sourceId)) ? 'from-reply' : ''}`}
                >
                  {pt.spans.some((s) => replySourceIds.has(s.sourceId)) && (
                    <span className="text-xs font-semibold" style={{ color: 'var(--color-brand)' }}>From a reply</span>
                  )}
                  <FactRow
                    point={pt}
                    latestEdit={latestEditMap.get(pt.id)}
                    selected={session.selectedPointId === pt.id}
                    onSelect={() => {
                      dispatch({ type: 'SELECT_POINT', pointId: pt.id })
                      setEditingPointId(null)
                    }}
                    onEdit={() => {
                      dispatch({ type: 'SELECT_POINT', pointId: pt.id })
                      setEditingPointId(pt.id)
                    }}
                  />
                </div>
              ))}
              {filteredPoints.length === 0 && (
                <p className="py-6 text-sm text-center" style={{ color: 'var(--color-secondary)' }}>
                  No items match this filter.
                </p>
              )}
            </div>

            {aiCap.aiEnabled && (
              <div className="mt-4 pt-4 border-t flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--color-border)' }}>
                <span className="text-xs" style={{ color: 'var(--color-secondary)' }}>
                  Optional check via Groq ({aiCap.model}). Requires explicit consent each time.
                </span>
                <button
                  type="button"
                  disabled={aiBusy}
                  onClick={() => setAiConsentOpen(true)}
                  className="btn-secondary text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{aiBusy ? 'Checking…' : 'Find additional details'}</span>
                </button>
              </div>
            )}

            {state.aiSuggestions.length > 0 && (
              <div className="mt-4 rounded-xl border p-4 space-y-2" style={{ borderColor: 'var(--color-border)', backgroundColor: '#FAF9FE' }}>
                <h3 className="text-sm font-semibold">Candidate suggestions (unverified)</h3>
                {state.aiSuggestions.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 text-sm border-t pt-2" style={{ borderColor: 'var(--color-border)' }}>
                    <div>
                      <p className="font-medium">{s.label}</p>
                      <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>“{s.exactQuote}”</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        className="btn-secondary text-xs"
                        onClick={() => {
                          dispatch({
                            type: 'ADD_MANUAL_POINT',
                            label: s.label,
                            kind: s.kind,
                            owner: s.owner,
                            reason: `Candidate quote: "${s.exactQuote}". Verify before confirming.`,
                          })
                          dispatch({ type: 'DISMISS_AI_SUGGESTION', id: s.id })
                        }}
                      >
                        Add as provisional
                      </button>
                      <button
                        type="button"
                        className="btn-ghost text-xs"
                        onClick={() => dispatch({ type: 'DISMISS_AI_SUGGESTION', id: s.id })}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <details className="surface-panel p-5">
            <summary className="flex min-h-[44px] cursor-pointer items-center font-semibold">
              Check the original ({unresolvedClauses} unresolved)
            </summary>
            <ul className="mt-2">
              {coverage.map((c) => (
                <li key={c.start} className="border-t py-3 space-y-2 text-sm" style={{ borderColor: 'var(--color-border)' }}>
                  <p className="source-text text-[15px]">{c.text}</p>
                  <p className="text-xs font-semibold capitalize" style={{ color: 'var(--color-secondary)' }}>
                    {c.status === 'background' ? 'Background' : c.status === 'linked' ? 'Linked' : 'Unresolved'}
                    {c.unmatched.length > 0 && ` · Not captured: ${c.unmatched.map((u) => `“${u}”`).join(', ')}`}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {session.points
                      .filter((p) => c.pointIds.includes(p.id))
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="btn-ghost text-xs text-left"
                          onClick={() => dispatch({ type: 'SELECT_POINT', pointId: p.id })}
                        >
                          {p.label}
                        </button>
                      ))}
                    <button type="button" className="btn-secondary text-xs" onClick={() => setClause(c)}>
                      Add detail
                    </button>
                    {session.backgroundStarts?.includes(c.start) ? (
                      <button type="button" className="btn-ghost text-xs" onClick={() => dispatch({ type: 'UNMARK_BACKGROUND', start: c.start })}>
                        Undo background
                      </button>
                    ) : (
                      c.status === 'unresolved' && (
                        <button type="button" className="btn-ghost text-xs" onClick={() => dispatch({ type: 'MARK_BACKGROUND', start: c.start })}>
                          Mark as background
                        </button>
                      )
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </details>

          {editingPointId !== null && selectedPoint && (
            <Inspector
              point={selectedPoint}
              decision={linkedDecision}
              latestEdit={latestEditMap.get(selectedPoint.id)}
              isEditing
              onCloseEdit={() => setEditingPointId(null)}
              onSaveEdit={(nextText, owner) => {
                dispatch({ type: 'UPDATE_POINT', pointId: selectedPoint.id, nextText, owner })
                setEditingPointId(null)
                dispatch({ type: 'NOTIFY', message: 'Edit saved and checked against original evidence.', tone: 'success' })
              }}
              onRemove={() => {
                dispatch({ type: 'REMOVE_POINT', pointId: selectedPoint.id })
                setEditingPointId(null)
                dispatch({ type: 'NOTIFY', message: 'Item omitted as a proposed change. Undo anytime.', tone: 'warning' })
              }}
              onRestore={() => {
                dispatch({ type: 'RESTORE_POINT', pointId: selectedPoint.id })
                setEditingPointId(null)
                dispatch({ type: 'NOTIFY', message: 'Item restored.', tone: 'success' })
              }}
              onOpenClarify={(decisionId) => navigate(`/clarify?decision=${encodeURIComponent(decisionId)}`)}
            />
          )}
        </div>
      </div>

      {showAddModal && (
        <Modal title="Add missed detail" onClose={() => setShowAddModal(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!manualLabel.trim()) return
              dispatch({
                type: 'ADD_MANUAL_POINT',
                label: manualLabel,
                kind: manualKind,
                owner: manualOwner,
                reason: manualReason,
              })
              setManualLabel('')
              setManualReason('')
              setShowAddModal(false)
              dispatch({ type: 'NOTIFY', message: 'Added as provisional detail (no source highlight).', tone: 'neutral' })
            }}
            className="space-y-4"
          >
            <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
              Manually added items remain provisional until supported by client text.
            </p>
            <div>
              <label htmlFor="manual-label" className="block text-sm font-semibold mb-1">Detail</label>
              <input id="manual-label" className="field-input" value={manualLabel} onChange={(e) => setManualLabel(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-kind" className="block text-sm font-semibold mb-1">Type</label>
                <select id="manual-kind" className="field-input" value={manualKind} onChange={(e) => setManualKind(e.target.value as Point['kind'])}>
                  <option value="task">Task</option>
                  <option value="input">Client/builder input</option>
                  <option value="exclusion">Exclusion</option>
                  <option value="constraint">Constraint</option>
                  <option value="date">Date</option>
                </select>
              </div>
              <div>
                <label htmlFor="manual-owner" className="block text-sm font-semibold mb-1">Owner</label>
                <select id="manual-owner" className="field-input" value={manualOwner} onChange={(e) => setManualOwner(e.target.value as Point['owner'])}>
                  <option value="builder">Builder</option>
                  <option value="client">Client</option>
                  <option value="shared">Shared</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="manual-reason" className="block text-sm font-semibold mb-1">Why it matters (optional)</label>
              <input id="manual-reason" className="field-input" value={manualReason} onChange={(e) => setManualReason(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
              <button type="submit" className="btn-primary">Add detail</button>
            </div>
          </form>
        </Modal>
      )}

      {showEditSource && (
        <Modal title="Edit original request" onClose={() => setShowEditSource(false)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (!sourceDraft.trim()) return
              aiAbortRef.current?.abort()
              dispatch({ type: 'REPLACE_SOURCE', text: sourceDraft, origin: 'pasted' })
              setShowEditSource(false)
              dispatch({ type: 'NOTIFY', message: 'Source updated and re-analysed. Previous version kept in Undo.', tone: 'success' })
            }}
            className="space-y-4"
          >
            <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
              This re-runs extraction. Edits, saved snapshots and any open client links may no longer match the new text. Close stale links on Client questions.
            </p>
            <textarea
              aria-label="Updated client request"
              rows={6}
              className="field-textarea"
              value={sourceDraft}
              onChange={(e) => setSourceDraft(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setShowEditSource(false)}>Cancel</button>
              <button type="submit" className="btn-primary">Re-analyse request</button>
            </div>
          </form>
        </Modal>
      )}

      {clause && (
        <Modal title="Add from the original" onClose={() => setClause(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const field = e.currentTarget.elements.namedItem('clause') as HTMLTextAreaElement
              const whole = field.selectionStart === field.selectionEnd
              dispatch({
                type: 'ADD_SELECTED_POINT',
                sourceId: source.id,
                start: clause.start + (whole ? 0 : field.selectionStart),
                end: whole ? clause.end : clause.start + field.selectionEnd,
                kind: manualKind,
                owner: manualOwner,
              })
              setClause(null)
              dispatch({ type: 'NOTIFY', message: 'Added with its exact quote. Undo anytime.', tone: 'neutral' })
            }}
            className="space-y-4"
          >
            <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
              Select part of the sentence, or leave nothing selected to use all of it. Negative or tentative wording around it still applies.
            </p>
            <div>
              <label htmlFor="clause-text" className="block text-sm font-semibold mb-1">Sentence</label>
              <textarea id="clause-text" name="clause" readOnly rows={3} className="field-textarea" value={source.raw.slice(clause.start, clause.end)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="manual-kind" className="block text-sm font-semibold mb-1">Type</label>
                <select id="manual-kind" className="field-input" value={manualKind} onChange={(e) => setManualKind(e.target.value as Point['kind'])}>
                  <option value="task">Task</option>
                  <option value="input">Client/builder input</option>
                  <option value="exclusion">Exclusion</option>
                  <option value="constraint">Constraint</option>
                  <option value="date">Date</option>
                </select>
              </div>
              <div>
                <label htmlFor="manual-owner" className="block text-sm font-semibold mb-1">Owner</label>
                <select id="manual-owner" className="field-input" value={manualOwner} onChange={(e) => setManualOwner(e.target.value as Point['owner'])}>
                  <option value="builder">Builder</option>
                  <option value="client">Client</option>
                  <option value="shared">Shared</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setClause(null)}>Cancel</button>
              <button type="submit" className="btn-primary">Add detail</button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmationDialog
        open={aiConsentOpen}
        title="Send text to Groq for candidate extraction?"
        description={`Only the original message (${source.raw.length} characters) will be sent via the same-origin Worker to Groq (${aiCap.model}). Remove sensitive details first. Private notes and agreements are never sent.`}
        confirmLabel="Send once"
        onCancel={() => setAiConsentOpen(false)}
        onConfirm={() => void runAiCheck()}
      />
    </div>
  )
}
