import { useEffect, useRef, useState } from 'react'
import { Copy } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { copyPlainText } from '../io/copy.ts'
import { useSession } from '../state/commands.ts'
import { burst } from '../fx/burst.ts'

interface CopyButtonProps {
  text: string
  label: string
  variant?: 'primary' | 'secondary'
  className?: string
}

export function CopyButton({ text, label, variant = 'secondary', className = '' }: CopyButtonProps) {
  const { dispatch } = useSession()
  const reduced = useReducedMotion()
  const [copied, setCopied] = useState(false)
  const [fallback, setFallback] = useState<{ reason: string; text: string } | null>(null)
  const dialogRef = useRef<HTMLDialogElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (fallback && !dialog.open) {
      dialog.showModal()
      window.setTimeout(() => {
        textareaRef.current?.focus()
        textareaRef.current?.select()
      }, 20)
    } else if (!fallback && dialog.open) {
      dialog.close()
    }
  }, [fallback])

  async function handleCopy(button: Element) {
    const result = await copyPlainText(text)
    if (result.ok) {
      setCopied(true)
      burst(button)
      dispatch({ type: 'NOTIFY', message: `${label} copied to clipboard.`, tone: 'success' })
      if (timerRef.current) window.clearTimeout(timerRef.current)
      timerRef.current = window.setTimeout(() => setCopied(false), 1600)
    } else {
      setCopied(false)
      setFallback({ reason: result.reason, text: result.text })
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => void handleCopy(e.currentTarget)}
        className={`${variant === 'primary' ? 'btn-primary' : 'btn-secondary'} ${className}`}
      >
        {copied ? (
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
            <motion.path
              d="M3.5 9.5L7.2 13.2L14.5 5.2"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduced ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>
        ) : (
          <Copy className="h-[18px] w-[18px]" aria-hidden="true" />
        )}
        <span>{copied ? 'Copied' : label}</span>
      </button>

      {fallback && (
        <dialog
          ref={dialogRef}
          aria-modal="true"
          aria-labelledby="copy-fallback-title"
          onCancel={(e) => {
            e.preventDefault()
            setFallback(null)
          }}
          className="m-auto w-[min(92vw,540px)] rounded-[18px] border p-6 shadow-xl backdrop:bg-[#19152D]/40"
          style={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-border)',
            color: 'var(--color-ink)',
          }}
        >
          <h2 id="copy-fallback-title" className="text-xl font-semibold mb-2">
            Manual copy required
          </h2>
          <p className="text-sm mb-3" style={{ color: 'var(--color-secondary)' }}>
            {fallback.reason} Press Cmd/Ctrl+C while the text is selected.
          </p>
          <textarea
            ref={textareaRef}
            readOnly
            value={fallback.text}
            rows={8}
            aria-label="Text to copy manually"
            className="field-textarea font-technical text-xs mb-4"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                textareaRef.current?.select()
              }}
            >
              Select all
            </button>
            <button type="button" className="btn-primary" onClick={() => setFallback(null)}>
              Done
            </button>
          </div>
        </dialog>
      )}
    </>
  )
}
