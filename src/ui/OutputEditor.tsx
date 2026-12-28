import { useState } from 'react'
import { ConfirmationDialog } from './ConfirmationDialog.tsx'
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
  blocked?: string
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
  blocked,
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
          {blocked && <p className="text-sm" style={{ color: 'var(--color-unclear-ink)' }}>{blocked}</p>}
          {!blocked && onPrint && (
            <button type="button" className="btn-secondary" onClick={onPrint}>
              <Printer className="h-[18px] w-[18px]" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          )}
          {!blocked && <CopyButton text={value} label={copyLabel} variant="primary" />}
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

interface BriefCompareProps {
  draft: string
  generated: string
  baseText: string
  stale: boolean
  onChange: (text: string, rebase?: boolean) => void
  onRestore: () => void
}

export function BriefCompare({ draft, generated, baseText, stale, onChange, onRestore }: BriefCompareProps) {
  const [confirming, setConfirming] = useState(false)
  const lines = (text: string) => text.split('\n').filter((line) => line.trim())
  const [mine, now, base] = [lines(draft), lines(generated), lines(baseText)]
  const added = stale ? now.filter((line) => !base.includes(line) && !mine.includes(line)) : []
  const removed = stale ? base.filter((line) => !now.includes(line) && mine.includes(line)) : []

  return (
    <div className="surface-panel mt-3 space-y-3 p-4 text-sm">
      {stale && (
        <>
          <details>
            <summary className="cursor-pointer font-semibold">Compare with the current generated brief</summary>
            <pre className="mt-2 whitespace-pre-wrap font-sans">{generated}</pre>
          </details>
          {added.map((line, i) => (
            <div key={`a${i}`} className="flex flex-wrap items-center justify-between gap-2">
              <span>New: {line}</span>
              <button type="button" className="btn-secondary" onClick={() => onChange(`${draft}\n${line}`)}>Add line</button>
            </div>
          ))}
          {removed.map((line, i) => (
            <div key={`r${i}`} className="flex flex-wrap items-center justify-between gap-2">
              <span>No longer in scope: {line}</span>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onChange(draft.split('\n').filter((l) => l !== line).join('\n'))}
              >
                Remove line
              </button>
            </div>
          ))}
          <button type="button" className="btn-primary" onClick={() => onChange(draft, true)}>Keep my draft as reviewed</button>
        </>
      )}
      <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>Restore generated brief</button>
      <ConfirmationDialog
        open={confirming}
        title="Discard manual changes?"
        description="The brief will follow the reviewed scope again. Your typed changes are removed."
        confirmLabel="Restore generated brief"
        danger
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          onRestore()
          setConfirming(false)
        }}
      />
    </div>
  )
}
