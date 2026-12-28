import { useEffect, useId, useRef, type ReactNode } from 'react'

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const returnFocus = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      returnFocus?.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className="m-auto w-[min(92vw,560px)] max-h-[90dvh] overflow-y-auto rounded-[18px] border p-6 shadow-xl backdrop:bg-[#19152D]/40"
      style={{
        backgroundColor: 'var(--color-surface)',
        borderColor: 'var(--color-border)',
        color: 'var(--color-ink)',
      }}
    >
      <h2 id={titleId} className="text-xl font-semibold mb-2">
        {title}
      </h2>
      {children}
    </dialog>
  )
}

interface ConfirmationDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  danger?: boolean
  secondaryAction?: { label: string; onClick: () => void }
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  secondaryAction,
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  if (!open) return null

  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-sm mb-6" style={{ color: 'var(--color-secondary)' }}>
        {description}
      </p>
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        {secondaryAction && (
          <button type="button" className="btn-secondary mr-auto" onClick={secondaryAction.onClick}>
            {secondaryAction.label}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={onCancel}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={danger ? 'btn-danger' : 'btn-primary'}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
