import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { EASE, pop } from './motionPresets.ts'

interface HingeMarkProps {
  showWordmark?: boolean
  size?: number
}

export function HingeMark({ showWordmark = true, size = 36 }: HingeMarkProps) {
  const reduced = useReducedMotion()
  const id = useId()

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true" className="hinge-mark-hover shrink-0">
        <defs>
          <linearGradient id={`${id}-back`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9B7BF5" />
            <stop offset="100%" stopColor="#6B45D8" />
          </linearGradient>
          <linearGradient id={`${id}-front`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6A44D6" />
            <stop offset="100%" stopColor="#4424AA" />
          </linearGradient>
        </defs>
        <path d="M5 10L18 4V31L5 25Z" fill={`url(#${id}-back)`} />
        <motion.g
          style={{ originX: 0, originY: 0.5 }}
          initial={reduced ? false : { rotate: -9, scaleX: 0.2, opacity: 0.2 }}
          animate={{ rotate: 0, scaleX: 1, opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.32, ease: EASE }}
        >
          <path d="M17 7L31 12V28L17 23Z" fill={`url(#${id}-front)`} />
          <path d="M17 7L20 8.1V24.1L17 23Z" fill="#321B7C" />
        </motion.g>
        <motion.path d="M18 22L27 25.2L18 31Z" fill="#FFAC78" {...pop(reduced, 0.28)} />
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
