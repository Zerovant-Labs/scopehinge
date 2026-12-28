import { motion, useReducedMotion } from 'motion/react'
import { draw, pop, rise } from './motionPresets.ts'

interface EmptyArtProps {
  kind: 'projects' | 'review' | 'replies' | 'delivery'
  className?: string
}

export function EmptyArt({ kind, className = 'w-full max-w-[200px] h-auto mx-auto' }: EmptyArtProps) {
  const reduced = useReducedMotion()

  return (
    <svg viewBox="0 0 200 130" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="100" cy="118" rx="76" ry="7" fill="#5B35C8" fillOpacity="0.08" />
      <circle cx="144" cy="38" r="28" fill="#FFAC78" fillOpacity="0.22" />

      {kind === 'projects' && (
        <>
          <motion.path d="M42 40h40l10 12h66a6 6 0 0 1 6 6v50a6 6 0 0 1-6 6H42a6 6 0 0 1-6-6V46a6 6 0 0 1 6-6Z" fill="#7C56E8" {...rise(reduced)} />
          <motion.g {...rise(reduced, 0.15, 24)}>
            <rect x="56" y="34" width="84" height="56" rx="8" fill="#FFFBF5" stroke="#E3DFEF" strokeWidth="2" />
            <rect x="68" y="46" width="48" height="6" rx="3" fill="#19152D" fillOpacity="0.5" />
            <rect x="68" y="60" width="60" height="6" rx="3" fill="#19152D" fillOpacity="0.2" />
          </motion.g>
          <motion.path d="M34 66h132l-8 44a6 6 0 0 1-6 4H48a6 6 0 0 1-6-4Z" fill="#5B35C8" {...rise(reduced, 0.05)} />
        </>
      )}

      {kind === 'review' && (
        <>
          <motion.g {...rise(reduced)}>
            <rect x="52" y="20" width="80" height="94" rx="10" fill="#FFFBF5" stroke="#E3DFEF" strokeWidth="2" />
            <rect x="64" y="36" width="50" height="6" rx="3" fill="#19152D" fillOpacity="0.6" />
            <rect x="64" y="52" width="56" height="6" rx="3" fill="#19152D" fillOpacity="0.2" />
            <rect x="64" y="68" width="34" height="9" rx="4.500" fill="#FFF0D6" stroke="#F0B56B" />
          </motion.g>
          <motion.g {...pop(reduced, 0.25)}>
            <circle cx="126" cy="78" r="22" fill="#EFEAFF" fillOpacity="0.85" stroke="#5B35C8" strokeWidth="5" />
            <path d="M142 95l16 16" stroke="#321B7C" strokeWidth="7" strokeLinecap="round" />
          </motion.g>
        </>
      )}

      {kind === 'replies' && (
        <>
          <motion.path d="M36 30h80a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10H62l-18 14V80h-8a10 10 0 0 1-10-10V40a10 10 0 0 1 10-10Z" fill="#FFFFFF" stroke="#D7CCF2" strokeWidth="2" {...rise(reduced)} />
          <motion.path d="M98 58h66a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10h-6v12l-16-12H98a10 10 0 0 1-10-10V68a10 10 0 0 1 10-10Z" fill="#5B35C8" {...rise(reduced, 0.15)} />
          {[114, 131, 148].map((cx, i) => (
            <motion.circle key={cx} cx={cx} cy="80" r="4" fill="#FFFFFF" {...pop(reduced, 0.4 + i * 0.1)} />
          ))}
        </>
      )}

      {kind === 'delivery' && (
        <>
          <motion.g {...rise(reduced, 0, 18)}>
            <path d="M100 42l46 18v38l-46 20-46-20V60Z" fill="#7C56E8" />
            <path d="M100 80l46-20v38l-46 20Z" fill="#5B35C8" />
            <path d="M54 60l46-18 46 18-46 20Z" fill="#A58CF2" />
            <path d="M77 51l46 19v14l-10 4V74L67 55Z" fill="#FFAC78" />
          </motion.g>
          <motion.path d="M30 44c14-18 30-24 48-20" stroke="#8C849F" strokeWidth="2" strokeLinecap="round" {...draw(reduced, 0.3, 0.6)} />
        </>
      )}
    </svg>
  )
}
