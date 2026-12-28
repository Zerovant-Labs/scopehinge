import { motion, useReducedMotion } from 'motion/react'
import { draw, pop, rise } from './motionPresets.ts'

interface DecisionForkProps {
  decisionKey: string
  leftLabel: string
  rightLabel: string
}

const BRANCHES = [
  { d: 'M150 8V18C150 24 146 26 140 26H75C69 26 65 29 65 34V42', x: 65, color: '#5B35C8' },
  { d: 'M150 8V18C150 24 154 26 160 26H225C231 26 235 29 235 34V42', x: 235, color: '#F08A50' },
]

export function DecisionFork({ decisionKey, leftLabel, rightLabel }: DecisionForkProps) {
  const reduced = useReducedMotion()

  return (
    <div className="flex flex-col items-start gap-2">
      <svg key={decisionKey} width="300" height="52" viewBox="0 0 300 52" fill="none" aria-hidden="true" className="w-full max-w-[300px] h-auto">
        {BRANCHES.map((branch) => (
          <g key={branch.x}>
            <motion.path d={branch.d} stroke={branch.color} strokeWidth="2" strokeLinecap="round" {...draw(reduced, 0.05, 0.26)} />
            <motion.g {...pop(reduced, 0.28)}>
              <circle cx={branch.x} cy="44" r="7" fill={branch.color} fillOpacity="0.16" />
              <circle cx={branch.x} cy="44" r="3.500" fill="#FFFFFF" stroke={branch.color} strokeWidth="1.8" />
            </motion.g>
          </g>
        ))}
        <motion.path d="M150 1l7 7-7 7-7-7Z" fill="#5B35C8" {...pop(reduced)} />
      </svg>
      <motion.div key={`${decisionKey}-labels`} {...rise(reduced, 0.2, 4)} className="flex flex-wrap gap-2">
        {[leftLabel, rightLabel].map((label, i) => (
          <span
            key={i}
            className="inline-flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-xs font-medium"
            style={{ borderColor: 'var(--color-border)', color: 'var(--color-ink)' }}
          >
            <span className="h-2.5 w-2.5 rounded-full border-2" style={{ borderColor: BRANCHES[i]?.color }} />
            {label}
          </span>
        ))}
      </motion.div>
    </div>
  )
}
