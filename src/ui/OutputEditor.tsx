import { Printer } from 'lucide-react'
import { CopyButton } from './CopyButton.tsx'

interface OutputEditorProps {
  title: string
  description: string
  value: string
  onChange?: (next: string) => void
  readOnly?: boolean
  copyLabel: string
  onPrint?: () => void
  rows?: number
  id: string
}

export function OutputEditor({
  title,
  description,
  value,
  onChange,
  readOnly = false,
  copyLabel,
  onPrint,
  rows = 10,
  id,
}: OutputEditorProps) {
  return (
    <section className="surface-panel p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <label htmlFor={id} className="block text-lg font-semibold" style={{ color: 'var(--color-ink)' }}>
            {title}
          </label>
          <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
            {description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          {onPrint && (
            <button type="button" className="btn-secondary" onClick={onPrint}>
              <Printer className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          )}
          <CopyButton text={value} label={copyLabel} variant="primary" />
        </div>
      </div>
      <textarea
        id={id}
        value={value}
        readOnly={readOnly}
        onChange={onChange ? (e) => onChange(e.target.value) : undefined}
        rows={rows}
        className="field-textarea font-sans text-[15px] leading-relaxed"
      />
    </section>
  )
}
