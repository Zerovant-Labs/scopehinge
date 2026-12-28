import { motion, useReducedMotion } from 'motion/react'
import { EASE, rise } from './motionPresets.ts'

interface RequestJourneyProps {
  active: boolean
}

const TARGETS = [
  { y: 34, path: 'M180 90C212 90 212 51 250 51', fill: '#E3F6EC', stroke: '#B6E4CD', ink: '#116648', bar: 40 },
  { y: 73, path: 'M180 90C205 90 225 90 250 90', fill: '#FFF0D6', stroke: '#F0C78B', ink: '#884007', bar: 34 },
  { y: 112, path: 'M180 90C212 90 212 129 250 129', fill: '#EFEAFF', stroke: '#D1C3F6', ink: '#5130A9', bar: 44 },
]

export function RequestJourney({ active }: RequestJourneyProps) {
  const reduced = useReducedMotion()

  return (
    <svg viewBox="0 0 360 180" fill="none" aria-hidden="true" className="w-full max-w-[360px] h-auto">
      <ellipse cx="180" cy="168" rx="164" ry="7" fill="#5B35C8" fillOpacity="0.06" />
      <rect x="24" y="18" width="156" height="132" rx="14" fill="#EFEAFF" transform="rotate(-4 102 84)" />
      <motion.g {...rise(reduced)}>
        <path d="M30 24h124l26 26v92a14 14 0 0 1-14 14H30a14 14 0 0 1-14-14V38a14 14 0 0 1 14-14Z" fill="#FFFBF5" stroke="#E3DFEF" strokeWidth="1.5" />
        <path d="M154 24v16a10 10 0 0 0 10 10h16Z" fill="#FFE3D0" />
        <rect x="34" y="48" width="92" height="8" rx="4" fill="#19152D" fillOpacity="0.82" />
        <rect x="34" y="70" width="126" height="8" rx="4" fill="#19152D" fillOpacity="0.2" />
        <rect x="34" y="92" width="76" height="10" rx="5" fill="#FFF0D6" stroke="#F0B56B" />
        <rect x="34" y="116" width="110" height="8" rx="4" fill="#19152D" fillOpacity="0.18" />
      </motion.g>

      {TARGETS.map((target, i) => (
        <g key={target.y}>
          <motion.path
            d={target.path}
            stroke="#8C849F"
            strokeWidth="2"
            strokeLinecap="round"
            initial={false}
            animate={{ pathLength: active ? 1 : 0.25, opacity: active ? 1 : 0.45 }}
            transition={{ duration: reduced ? 0 : 0.42, ease: EASE }}
          />
          <motion.g
            initial={false}
            animate={{ opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
            transition={
              reduced ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 16, delay: active ? 0.2 + i * 0.06 : 0 }
            }
          >
            <rect x="252" y={target.y} width="94" height="34" rx="10" fill={target.fill} stroke={target.stroke} />
            <circle cx="272" cy={target.y + 17} r="8" fill={target.ink} />
            <rect x="288" y={target.y + 13} width={target.bar} height="8" rx="4" fill={target.ink} fillOpacity="0.32" />
          </motion.g>
        </g>
      ))}

      <path d="M268.500 51.200l2.500 2.500 4.800-4.900" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M270.200 87.600c0-1.200.900-1.800 1.800-1.800 1 0 1.800.700 1.800 1.600 0 1.100-1.800 1.400-1.800 2.800M272 93.200v.100" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="272" cy="129" r="2.6" fill="#FFFFFF" />

      {active &&
        !reduced &&
        TARGETS.map((target, i) => (
          <motion.circle
            key={target.y}
            r="3.500"
            fill="#FFAC78"
            initial={{ cx: 180, cy: 90, opacity: 0 }}
            animate={{ cx: [180, 212, 250], cy: [90, (90 + target.y + 17) / 2, target.y + 17], opacity: [0, 1, 0] }}
            transition={{ duration: 0.7, delay: 0.3 + i * 0.1, ease: 'easeInOut' }}
          />
        ))}
    </svg>
  )
}
