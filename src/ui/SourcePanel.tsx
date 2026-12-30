import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Pencil, Plus } from 'lucide-react'
import { locateSpanForRender } from '../core/source.ts'
import type { Point, Source } from '../core/types.ts'
import { BookingScene } from '../illustrations/BookingScene.tsx'

interface SourcePanelProps {
  source: Source
  points: Point[]
  selectedPointId: string | null
  onSelectPoint: (pointId: string) => void
  onEditInput?: () => void
  onAddMissedDetail?: () => void
  showBookingScene?: boolean
  sources?: Source[]
}

interface TextSegment {
  text: string
  start: number
  pointId: string | null
  status: Point['status'] | null
  selected: boolean
}

export function SourcePanel({
  source,
  points,
  selectedPointId,
  onSelectPoint,
  onEditInput,
  onAddMissedDetail,
  showBookingScene = false,
  sources = [],
}: SourcePanelProps) {
  const [mobileView, setMobileView] = useState({ pointId: selectedPointId, expanded: false })
  const expandedMobile = mobileView.pointId === selectedPointId ? mobileView.expanded : selectedPointId !== null
  const selectedRef = useRef<HTMLSpanElement | null>(null)

  const segments = useMemo<TextSegment[]>(() => {
    const raw = source.raw
    const ranges: Array<{ start: number; end: number; pointId: string; status: Point['status']; selected: boolean }> = []
    for (const pt of points) {
      if (pt.status === 'missing') continue
      for (const span of pt.spans) {
        if (span.sourceId !== source.id || span.revision !== source.revision) continue
        const loc = locateSpanForRender(raw, span)
        if (!loc) continue
        ranges.push({
          start: loc.start,
          end: loc.end,
          pointId: pt.id,
          status: pt.status,
          selected: pt.id === selectedPointId,
        })
      }
    }

    ranges.sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1
      if (a.start !== b.start) return a.start - b.start
      return (b.end - b.start) - (a.end - a.start)
    })

    const accepted: typeof ranges = []
    for (const r of ranges) {
      const overlaps = accepted.some((a) => r.start < a.end && r.end > a.start)
      if (!overlaps) accepted.push(r)
    }
    accepted.sort((a, b) => a.start - b.start)

    const out: TextSegment[] = []
    let cursor = 0
    for (const r of accepted) {
      if (r.start > cursor) {
        out.push({ text: raw.slice(cursor, r.start), start: cursor, pointId: null, status: null, selected: false })
      }
      out.push({
        text: raw.slice(r.start, r.end),
        start: r.start,
        pointId: r.pointId,
        status: r.status,
        selected: r.selected,
      })
      cursor = r.end
    }
    if (cursor < raw.length) {
      out.push({ text: raw.slice(cursor), start: cursor, pointId: null, status: null, selected: false })
    }
    return out
  }, [source, points, selectedPointId])

  useEffect(() => {
    if (!selectedPointId) return
    const timer = window.setTimeout(() => {
      if (selectedRef.current && typeof selectedRef.current.scrollIntoView === 'function') {
        selectedRef.current.scrollIntoView({ behavior: 'auto', block: 'nearest' })
      }
    }, 30)
    return () => window.clearTimeout(timer)
  }, [selectedPointId])

  const replyCitations = (points.find((p) => p.id === selectedPointId)?.spans ?? []).flatMap((span) => {
    if (span.sourceId === source.id) return []
    const reply = sources.find((s) => s.id === span.sourceId)
    const loc = reply && locateSpanForRender(reply.raw, span)
    return reply && loc ? [{ raw: reply.raw, ...loc }] : []
  })

  const isLongRequest = source.raw.length > 420
  const shouldShowArt = showBookingScene && !isLongRequest

  return (
    <section
      aria-label="Original request"
      className="surface-panel-active p-5"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2
          className="text-xl font-semibold"
          style={{ fontFamily: 'var(--font-sans)', letterSpacing: '-0.01em' }}
        >
          Original request
        </h2>
        <div className="flex items-center gap-1">
          {onEditInput && (
            <button
              type="button"
              onClick={onEditInput}
              className="btn-ghost min-w-[44px] px-2.5"
              aria-label="Edit input"
              title="Edit input"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileView({ pointId: selectedPointId, expanded: !expandedMobile })}
            className="btn-ghost min-w-[44px] px-2 md:hidden"
            aria-expanded={expandedMobile}
            aria-label={expandedMobile ? 'Collapse original request' : 'Expand original request'}
          >
            {expandedMobile ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!expandedMobile && <p className="source-text line-clamp-3 md:hidden">{source.raw}</p>}
      <div
        className={`source-text ${expandedMobile ? '' : 'hidden md:block'}`}
        tabIndex={0}
        aria-label="Client message with highlighted quotes"
      >
        {segments.map((seg) => {
          const targetId = seg.pointId
          if (!targetId) {
            return <span key={`${seg.start}-plain`}>{seg.text}</span>
          }
          const cls = seg.selected
            ? 'quote-mark quote-mark-selected quote-underline'
            : seg.status === 'unclear'
              ? 'quote-mark quote-mark-unclear'
              : 'quote-mark quote-mark-confirmed'
          return (
            <span
              key={`${seg.start}-${targetId}`}
              ref={seg.selected ? selectedRef : null}
              role="button"
              tabIndex={0}
              onClick={() => onSelectPoint(targetId)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                onSelectPoint(targetId)
              }}
              className={cls}
              aria-pressed={seg.selected}
              data-status={seg.status ?? undefined}
            >
              {seg.text}
            </span>
          )
        })}
      </div>

      {replyCitations.map((c, i) => (
        <div key={i} className="mt-4 rounded-xl border p-3" style={{ borderColor: 'var(--color-border)' }}>
          <h3 className="text-sm font-semibold mb-1">From a reply</h3>
          <p className="source-text">
            {c.raw.slice(0, c.start)}
            <mark className="quote-mark quote-mark-selected">{c.raw.slice(c.start, c.end)}</mark>
            {c.raw.slice(c.end)}
          </p>
        </div>
      ))}

      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs" style={{ color: 'var(--color-secondary)' }}>
        <span className="rounded-md px-2 py-0.5" style={{ backgroundColor: 'var(--color-unclear-bg)', color: 'var(--color-unclear-ink)' }}>
          Unclear wording
        </span>
        <span className="rounded-md px-2 py-0.5" style={{ backgroundColor: 'var(--color-selected)', color: 'var(--color-missing-ink)' }}>
          Selected citation
        </span>
        {source.origin === 'composed' && (
          <span className="rounded-md px-2 py-0.5 border" style={{ borderColor: 'var(--color-border)' }}>
            Composed
          </span>
        )}
      </div>

      {onAddMissedDetail && (
        <button
          type="button"
          onClick={onAddMissedDetail}
          className="btn-ghost mt-3 px-2 -ml-2 text-sm font-medium"
          style={{ color: 'var(--color-brand)' }}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add missed detail</span>
        </button>
      )}

      {shouldShowArt && (
        <div className="mt-6 pt-5 border-t hidden md:block" style={{ borderColor: 'var(--color-border)' }}>
          <h3 className="text-base font-semibold mb-1" style={{ color: 'var(--color-ink)' }}>
            Why this matters
          </h3>
          <p className="text-sm mb-4" style={{ color: 'var(--color-secondary)' }}>
            A request and a reservation are different promises.
          </p>
          <div className="mx-auto max-w-[260px]">
            <BookingScene mode="compact" />
          </div>
        </div>
      )}
    </section>
  )
}
