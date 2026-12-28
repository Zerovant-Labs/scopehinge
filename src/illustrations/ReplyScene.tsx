import { motion, useReducedMotion } from 'motion/react'
import { EASE, draw, pop, rise } from './motionPresets.ts'

interface ReplySceneProps {
  state: 'ready' | 'sent' | 'received'
  className?: string
}

export function ReplyScene({ state, className = 'w-full max-w-[320px] h-auto' }: ReplySceneProps) {
  const reduced = useReducedMotion()
  const done = state !== 'ready'

  return (
    <svg key={state} viewBox="0 0 320 160" fill="none" aria-hidden="true" className={className}>
      <ellipse cx="160" cy="146" rx="130" ry="8" fill="#5B35C8" fillOpacity="0.07" />
      <circle cx="248" cy="48" r="34" fill="#FFAC78" fillOpacity="0.2" />

      <motion.path
        d="M84 92C118 30 190 24 232 72"
        stroke="#8C849F"
        strokeWidth="2"
        strokeDasharray="4 6"
        strokeLinecap="round"
        initial={reduced ? false : { opacity: 0 }}
        animate={{ opacity: done ? 0.9 : 0.35 }}
        transition={{ duration: reduced ? 0 : 0.5 }}
      />

      <motion.g {...rise(reduced)}>
        <rect x="24" y="66" width="86" height="74" rx="12" fill="#FFFBF5" stroke="#E3DFEF" strokeWidth="2" />
        <rect x="38" y="82" width="54" height="7" rx="3.5" fill="#19152D" fillOpacity="0.7" />
        <rect x="38" y="99" width="58" height="12" rx="6" fill="#EFEAFF" />
        <rect x="38" y="118" width="40" height="12" rx="6" fill="#EFEAFF" />
      </motion.g>

      <motion.g {...rise(reduced, 0.1)}>
        <path d="M212 96h72v40a8 8 0 0 1-8 8h-56a8 8 0 0 1-8-8Z" fill="#5B35C8" />
        <path d="M212 96l36 26 36-26" stroke="#A58CF2" strokeWidth="2" />
        <path d="M212 96l12-14h48l12 14" fill="#7C56E8" />
      </motion.g>

      <motion.g
        initial={reduced ? false : state === 'sent' ? { x: -130, y: 26, rotate: -18, opacity: 0 } : { opacity: 0, y: 8 }}
        animate={{ x: 0, y: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: reduced ? 0 : state === 'sent' ? 0.8 : 0.4, delay: reduced ? 0 : 0.2, ease: EASE }}
      >
        {state === 'received' ? (
          <g>
            <rect x="226" y="62" width="44" height="50" rx="6" fill="#FFFFFF" stroke="#D7CCF2" strokeWidth="2" />
            <rect x="234" y="72" width="28" height="5" rx="2.5" fill="#19152D" fillOpacity="0.5" />
            <rect x="234" y="83" width="22" height="5" rx="2.5" fill="#19152D" fillOpacity="0.25" />
          </g>
        ) : (
          <g transform={state === 'ready' ? 'translate(-132 -2)' : 'translate(0 -6)'}>
            <path d="M226 56l44-14-20 40-7-17Z" fill="#FFAC78" />
            <path d="M243 65l27-23-20 40Z" fill="#F08A50" />
          </g>
        )}
      </motion.g>

      {done && (
        <motion.g {...pop(reduced, 0.75)}>
          <circle cx="282" cy="80" r="14" fill="#116648" />
          <motion.path d="M276 80.500l4.500 4.500 8-9" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" {...draw(reduced, 0.9, 0.3)} />
        </motion.g>
      )}

      {done &&
        [
          [150, 34, '#FFAC78'],
          [196, 54, '#7C56E8'],
          [296, 52, '#FFAC78'],
          [270, 30, '#7C56E8'],
        ].map(([cx, cy, fill], i) => (
          <motion.circle key={i} cx={cx} cy={cy} r="3" fill={String(fill)} {...pop(reduced, 0.5 + i * 0.12)} />
        ))}
    </svg>
  )
}
