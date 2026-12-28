import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'

interface HingeMarkProps {
  showWordmark?: boolean
  size?: number
}

export function HingeMark({ showWordmark = true, size = 36 }: HingeMarkProps) {
  const reduced = useReducedMotion()
  const clipId = useId()

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        aria-hidden="true"
        className="hinge-mark-hover shrink-0"
      >
        <defs>
          <clipPath id={clipId}>
            <rect width="36" height="36" rx="8" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <path d="M5 10L18 4L18 31L5 25V10Z" fill="#7C56E8" />
          <motion.path
            d="M17 7L31 12V28L17 23V7Z"
            fill="#5B35C8"
            style={{ originX: '17px', originY: '18px' }}
            initial={reduced ? false : { rotate: -9, opacity: 0.2 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          />
          <path d="M17 7L20 8.1V24.1L17 23V7Z" fill="#321B7C" />
          <path d="M18 22L27 25.2L18 31V22Z" fill="#FFAC78" />
        </g>
      </svg>
      {showWordmark && (
        <span
          style={{
            fontFamily: 'var(--font-sans)',
            fontWeight: 750,
            fontSize: '19px',
            lineHeight: '24px',
            letterSpacing: '-0.02em',
            color: 'var(--color-ink)',
          }}
        >
          ScopeHinge
        </span>
      )}
    </span>
  )
}
