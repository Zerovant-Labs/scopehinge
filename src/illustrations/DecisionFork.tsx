import { motion, useReducedMotion } from 'motion/react'

interface DecisionForkProps {
  decisionKey: string
  leftLabel: string
  rightLabel: string
}

export function DecisionFork({ decisionKey, leftLabel, rightLabel }: DecisionForkProps) {
  const reduced = useReducedMotion()

  return (
    <div className="flex flex-col items-start gap-2">
      <svg
        width="300"
        height="48"
        viewBox="0 0 300 48"
        fill="none"
        aria-hidden="true"
        className="w-full max-w-[300px] h-auto"
      >
        <motion.path
          key={`${decisionKey}-left`}
          d="M150 4 L150 18 C150 24 146 26 140 26 L75 26 C69 26 65 29 65 34 L65 44"
          stroke="#5B35C8"
          strokeWidth="1.8"
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          key={`${decisionKey}-right`}
          d="M150 4 L150 18 C150 24 154 26 160 26 L225 26 C231 26 235 29 235 34 L235 44"
          stroke="#5B35C8"
          strokeWidth="1.8"
          strokeLinecap="round"
          initial={reduced ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: reduced ? 0 : 0.26, ease: [0.22, 1, 0.36, 1] }}
        />
        <circle cx="150" cy="4" r="3" fill="#5B35C8" />
        <circle cx="65" cy="44" r="3" fill="#FFFFFF" stroke="#5B35C8" strokeWidth="1.8" />
        <circle cx="235" cy="44" r="3" fill="#FFFFFF" stroke="#5B35C8" strokeWidth="1.8" />
      </svg>
      <motion.div
        key={`${decisionKey}-labels`}
        initial={reduced ? false : { y: 4 }}
        animate={{ y: 0 }}
        transition={{ duration: reduced ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-wrap gap-2"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-medium" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}>
          <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: 'var(--color-outline)' }} />
          {leftLabel}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-medium" style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}>
          <span className="h-2.5 w-2.5 rounded-full border" style={{ borderColor: 'var(--color-outline)' }} />
          {rightLabel}
        </span>
      </motion.div>
    </div>
  )
}
