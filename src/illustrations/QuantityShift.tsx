import { motion } from 'motion/react'
import type { Calculation } from '../core/types.ts'

export function QuantityShift({ calculation }: { calculation: Calculation }) {
  const count = Math.min(Number(calculation.result) || 0, 60)

  return (
    <div className="space-y-1">
      <p className="text-sm">
        Before: not settled. After: <strong>{calculation.expression} = {calculation.result} {calculation.unit}</strong>
      </p>
      <svg aria-hidden="true" width="100%" height={Math.ceil(count / 12) * 14} viewBox={`0 0 168 ${Math.ceil(count / 12) * 14}`} preserveAspectRatio="xMinYMin meet">
        {Array.from({ length: count }, (_, i) => (
          <motion.rect
            key={i}
            x={(i % 12) * 14}
            y={Math.floor(i / 12) * 14}
            width="10"
            height="10"
            rx="3"
            fill="var(--color-brand)"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2 }}
          />
        ))}
      </svg>
    </div>
  )
}
