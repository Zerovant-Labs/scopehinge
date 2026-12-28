import { motion, useReducedMotion } from 'motion/react'

interface ReceiptPathProps {
  stage: 'idle' | 'pending' | 'reconciled' | 'settled' | 'failed'
}

export function ReceiptPath({ stage }: ReceiptPathProps) {
  const reduced = useReducedMotion()
  const activeCount =
    stage === 'settled' ? 3 : stage === 'reconciled' ? 2 : stage === 'pending' ? 1 : 0
  const fillWidth = activeCount === 3 ? 252 : activeCount === 2 ? 126 : activeCount === 1 ? 40 : 0
  const stops = ['Offered / Funded', 'Submitted & Reviewed', 'Allocated / Settled']

  return (
    <div className="space-y-2">
      <svg viewBox="0 0 300 32" fill="none" overflow="visible" aria-hidden="true" className="w-full max-w-[300px] h-auto">
        <line x1="24" y1="16" x2="276" y2="16" stroke="#E3DFEF" strokeWidth="3" strokeLinecap="round" />
        <motion.line
          x1="24"
          y1="16"
          x2={24 + fillWidth}
          y2="16"
          stroke={stage === 'failed' ? '#A62637' : '#5B35C8'}
          strokeWidth="3"
          strokeLinecap="round"
          initial={false}
          animate={{ x2: 24 + fillWidth }}
          transition={{ duration: reduced ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
        />
        {[24, 150, 276].map((cx, i) => (
          <g key={cx}>
            <circle
              cx={cx}
              cy="16"
              r="9"
              fill={i < activeCount ? '#5B35C8' : '#FFFFFF'}
              stroke={stage === 'failed' && i === 0 ? '#A62637' : '#5B35C8'}
              strokeWidth="2"
            />
            {i < activeCount && (
              <motion.path
                d={`M${cx - 4} 16l3 3 5-6`}
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduced ? 0 : 0.18, delay: reduced ? 0 : 0.2 }}
              />
            )}
            {stage === 'failed' && i === 0 && <path d={`M${cx - 3} 13l6 6m0-6-6 6`} stroke="#A62637" strokeWidth="2" strokeLinecap="round" />}
          </g>
        ))}
      </svg>
      <div className="flex justify-between max-w-[300px] text-[11px]" style={{ color: 'var(--color-secondary)' }}>
        {stops.map((label) => (
          <span key={label}>{label}</span>
        ))}
      </div>
    </div>
  )
}
