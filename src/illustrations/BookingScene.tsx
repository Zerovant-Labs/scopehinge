import { motion, useReducedMotion } from 'motion/react'
import { useId } from 'react'
import { EASE, draw, pop, rise } from './motionPresets.ts'

interface BookingSceneProps {
  mode?: 'compact' | 'clarify'
  previewState?: 'unknown' | 'unavailable' | 'allow_another'
}

export function BookingScene({ mode = 'compact', previewState = 'unknown' }: BookingSceneProps) {
  const reduced = useReducedMotion()
  const gradId = useId()
  const liftY = previewState === 'unknown' ? 0 : -3

  return (
    <svg
      viewBox="0 0 480 260"
      fill="none"
      aria-hidden="true"
      className={mode === 'compact' ? 'w-full h-auto max-h-[210px]' : 'w-full h-auto'}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="480" y2="260" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5F0FF" />
          <stop offset="100%" stopColor="#EFEAFF" />
        </linearGradient>
      </defs>

      <rect width="480" height="260" rx="18" fill={`url(#${gradId})`} />
      <motion.circle cx="388" cy="64" r="46" fill="#FFAC78" fillOpacity="0.22" {...pop(reduced)} />

      <g opacity="0.95">
        <rect x="330" y="28" width="90" height="128" rx="45" fill="#FFFFFF" stroke="#DFD5F7" strokeWidth="4" />
        <motion.path d="M348 68L386 46" stroke="#EFEAFF" strokeWidth="6" strokeLinecap="round" {...draw(reduced, 0.3)} />
        <motion.path d="M358 88L394 68" stroke="#EFEAFF" strokeWidth="4" strokeLinecap="round" {...draw(reduced, 0.4)} />
      </g>

      <rect x="434" y="42" width="16" height="52" rx="8" fill="#D4C7F4" />
      <rect x="454" y="54" width="12" height="40" rx="6" fill="#FFAC78" fillOpacity="0.7" />

      <rect x="42" y="138" width="52" height="62" rx="10" fill="#E3DDF6" />
      <motion.g
        style={{ originX: 0.5, originY: 1 }}
        initial={reduced ? false : { scale: 0.4, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 10, delay: 0.2 }}
      >
        <path d="M68 138 C64 114, 48 106, 40 100 C54 100, 68 112, 70 128" fill="#77A88E" />
        <path d="M68 138 C76 112, 92 106, 102 96 C88 94, 72 108, 68 128" fill="#598E73" />
        <path d="M68 136 C68 108, 70 92, 66 76 C76 88, 78 108, 72 132" fill="#89B89F" />
      </motion.g>

      <g transform="translate(88, 42)">
        <rect x="0" y="10" width="92" height="86" rx="14" fill="#FFFFFF" stroke="#CEC2EE" strokeWidth="2" />
        <rect x="0" y="10" width="92" height="24" rx="14" fill="#7C56E8" />
        <rect x="0" y="24" width="92" height="10" fill="#7C56E8" />
        <rect x="18" y="2" width="8" height="16" rx="4" fill="#3B2388" />
        <rect x="66" y="2" width="8" height="16" rx="4" fill="#3B2388" />
        <circle cx="22" cy="52" r="5" fill="#EDE7FC" />
        <circle cx="46" cy="52" r="5" fill="#EDE7FC" />
        <circle cx="70" cy="52" r="5" fill="#FFAC78" />
        <circle cx="22" cy="74" r="5" fill="#EDE7FC" />
        <circle cx="46" cy="74" r="5" fill="#5B35C8" />
        <circle cx="70" cy="74" r="5" fill="#EDE7FC" />
      </g>

      <motion.g
        initial={false}
        animate={{ y: reduced ? 0 : liftY }}
        transition={{ duration: reduced ? 0 : 0.36, ease: EASE }}
      >
        <rect
          x="104"
          y="108"
          width="66"
          height="32"
          rx="10"
          fill={previewState === 'unavailable' ? '#FFE8DC' : '#FFF0D6'}
          stroke={previewState === 'unavailable' ? '#A62637' : '#F0B56B'}
          strokeWidth="2"
        />
        <circle cx="122" cy="124" r="7" fill="#FFFFFF" stroke="#884007" strokeWidth="1.5" />
        <motion.line
          x1="122"
          y1="124"
          x2="122"
          y2="119"
          stroke="#884007"
          strokeWidth="1.6"
          strokeLinecap="round"
          style={{ originX: 0.5, originY: 1 }}
          animate={{ rotate: reduced ? 0 : previewState === 'unknown' ? 0 : 90 }}
          transition={{ duration: reduced ? 0 : 0.36, ease: EASE }}
        />
        <line x1="136" y1="124" x2="158" y2="124" stroke="#884007" strokeWidth="3" strokeLinecap="round" strokeOpacity="0.6" />
      </motion.g>

      {previewState === 'unavailable' && (
        <motion.g {...pop(reduced, 0.1)}>
          <g transform="translate(178, 110)">
          <rect x="0" y="10" width="20" height="15" rx="4" fill="#A62637" />
          <path d="M5 10V7C5 4.2 7.2 2 10 2C12.8 2 15 4.2 15 7V10" stroke="#A62637" strokeWidth="2.4" fill="none" />
          </g>
        </motion.g>
      )}

      {previewState === 'allow_another' && (
        <motion.g {...pop(reduced, 0.1)}>
          <g transform="translate(178, 108)">
          <circle cx="10" cy="8" r="6" fill="#5B35C8" />
          <path d="M2 24C2 19 5.5 16 10 16C14.5 16 18 19 18 24" fill="#5B35C8" />
          <circle cx="24" cy="10" r="5" fill="#FFAC78" />
          <path d="M18 24C18 20 20.5 18 24 18C27.5 18 30 20 30 24" fill="#FFAC78" />
          </g>
        </motion.g>
      )}

      <motion.g {...rise(reduced, 0.1, 14)}>
        <g transform="translate(216, 104)">
          <circle cx="52" cy="36" r="24" fill="#2A1F4B" />
          <ellipse cx="52" cy="40" rx="18" ry="20" fill="#F2BFA4" />
          <path d="M32 34C38 18 68 18 72 34C64 26 42 26 32 34Z" fill="#2A1F4B" />
          <circle cx="46" cy="41" r="2" fill="#2A1F4B" />
          <circle cx="58" cy="41" r="2" fill="#2A1F4B" />
          <path d="M47 49C50 52 54 52 57 49" stroke="#8C4E3C" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M22 110C24 80 34 66 52 66C70 66 80 80 82 110H22Z" fill="#2B214B" />
          <path d="M44 68L52 84L60 68" fill="#FFAC78" />
        </g>
      </motion.g>

      <motion.g {...rise(reduced, 0.2, 14)}>
        <g transform="translate(342, 92)">
          <circle cx="56" cy="34" r="26" fill="#3B2358" />
          <path d="M74 36C86 44 88 76 74 96C62 82 64 56 74 36Z" fill="#3B2358" />
          <ellipse cx="50" cy="38" rx="17" ry="19" fill="#E8B296" />
          <circle cx="44" cy="39" r="1.8" fill="#2A1F4B" />
          <path d="M26 116C28 84 40 68 56 68C74 68 88 86 90 116H26Z" fill="#FFAC78" />
          <path d="M18 112C14 96 20 82 32 76" stroke="#5B35C8" strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      </motion.g>

      <rect x="64" y="198" width="290" height="62" rx="14" fill="#FFFFFF" stroke="#D7CCF2" strokeWidth="2" />
      <rect x="86" y="216" width="120" height="10" rx="5" fill="#EFEAFF" />
      <rect x="234" y="216" width="84" height="22" rx="8" fill="#D5C8F5" />
      <rect x="64" y="192" width="294" height="12" rx="6" fill="#E8E1F8" />
    </svg>
  )
}
