import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

interface ToastProps {
  toast: { id: number; message: string; tone: 'neutral' | 'success' | 'warning' } | null
  onDismiss: () => void
}

export function Toast({ toast, onDismiss }: ToastProps) {
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })
  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => dismiss.current(), 4200)
    return () => window.clearTimeout(timer)
  }, [toast])

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-20 right-4 z-50 max-w-sm md:bottom-4 no-print"
    >
      {toast && (
        <div
          className="surface-panel-active flex items-center gap-3 px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor:
              toast.tone === 'success'
                ? 'var(--color-confirmed-bg)'
                : toast.tone === 'warning'
                  ? 'var(--color-unclear-bg)'
                  : 'var(--color-inspector)',
            color:
              toast.tone === 'success'
                ? 'var(--color-confirmed-ink)'
                : toast.tone === 'warning'
                  ? 'var(--color-unclear-ink)'
                  : '#FFFFFF',
            borderColor: 'transparent',
          }}
        >
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss notification"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer opacity-80 hover:opacity-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
