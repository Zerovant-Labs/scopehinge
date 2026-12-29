import {
  AlertCircle,
  Ban,
  Calendar,
  Check,
  Clock,
  CreditCard,
  FileText,
  Film,
  HelpCircle,
  Image,
  Palette,
  Pencil,
  Sparkles,
} from 'lucide-react'
import type { Edit, Point } from '../core/types.ts'

interface FactRowProps {
  point: Point
  latestEdit?: Edit
  selected: boolean
  onSelect: () => void
  onEdit: () => void
}

function CategoryIcon({ point }: { point: Point }) {
  const cls = 'h-[18px] w-[18px]'
  if (point.subject === 'booking' || point.subject === 'booking.behaviour' || point.subject === 'booking.pending_slot') {
    return <Calendar className={cls} aria-hidden="true" />
  }
  if (point.kind === 'input') return <Image className={cls} aria-hidden="true" />
  if (point.subject === 'payments') return <CreditCard className={cls} aria-hidden="true" />
  if (point.kind === 'date') return <Clock className={cls} aria-hidden="true" />
  if (point.kind === 'style') return <Sparkles className={cls} aria-hidden="true" />
  if (point.unit === 'clips' || point.unit === 'reels' || point.subject === 'formats') return <Film className={cls} aria-hidden="true" />
  if (point.subject === 'logo') return <Palette className={cls} aria-hidden="true" />
  if (point.polarity === 'negative' || point.kind === 'exclusion') return <Ban className={cls} aria-hidden="true" />
  if (point.status === 'missing') return <AlertCircle className={cls} aria-hidden="true" />
  return <FileText className={cls} aria-hidden="true" />
}

export function FactRow({ point, latestEdit, selected, onSelect, onEdit }: FactRowProps) {
  const iconTone =
    point.status === 'confirmed'
      ? { bg: 'var(--color-confirmed-bg)', fg: 'var(--color-confirmed-ink)' }
      : point.status === 'unclear'
        ? { bg: 'var(--color-unclear-bg)', fg: 'var(--color-unclear-ink)' }
        : { bg: 'var(--color-missing-bg)', fg: 'var(--color-missing-ink)' }

  const isExclusion = point.polarity === 'negative' || point.kind === 'exclusion'
  const quote = point.spans[0]?.exact
  const displayLabel = latestEdit?.disposition === 'reviewedWording' ? latestEdit.nextText : point.label

  return (
    <div
      className="flex items-start gap-3 rounded-2xl border px-3.5 py-3.5 min-h-[64px] transition-colors"
      style={{
        borderColor: selected ? 'var(--color-brand)' : 'transparent',
        backgroundColor: selected ? 'rgba(239, 234, 255, 0.45)' : 'transparent',
      }}
    >
      <span
        className="mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: iconTone.bg, color: iconTone.fg }}
      >
        <CategoryIcon point={point} />
      </span>

      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 text-left cursor-pointer"
        aria-pressed={selected}
      >
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className={`status-pill status-${point.status}`}>
            {point.status === 'confirmed' && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {point.status === 'unclear' && <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            {point.status === 'missing' && <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />}
            {point.status === 'confirmed' ? 'Confirmed' : point.status === 'unclear' ? 'Unclear' : 'Missing'}
          </span>
          {isExclusion && point.status === 'confirmed' && (
            <span
              className="rounded-md px-2 py-0.5 text-xs font-semibold border"
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-secondary)' }}
            >
              Excluded
            </span>
          )}
        </div>
        <p className="text-[15px] font-semibold leading-snug" style={{ color: 'var(--color-ink)' }}>
          {displayLabel}
        </p>
        <p className="mt-0.5 text-[13px] leading-snug" style={{ color: 'var(--color-secondary)' }}>
          {[
            quote ? (quote === displayLabel ? null : `“${quote}”`) : point.reason,
            point.owner === 'client' ? 'Client’s to provide' : point.owner === 'builder' ? 'Your work' : null,
            point.phase === 'later' ? 'Later phase' : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {latestEdit?.disposition === 'proposal' && (
          <p className="mt-1 text-sm" style={{ color: 'var(--color-unclear-ink)' }}>
            <strong>Proposal</strong> · {latestEdit.nextText}
          </p>
        )}
        {latestEdit?.warning && (
          <p className="mt-1 text-xs font-medium" style={{ color: 'var(--color-danger)' }}>
            {latestEdit.warning}
          </p>
        )}
      </button>

      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${point.label}`}
        title={`Edit ${point.label}`}
        className="btn-ghost shrink-0 min-h-[40px] px-2.5"
      >
        <Pencil className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  )
}
