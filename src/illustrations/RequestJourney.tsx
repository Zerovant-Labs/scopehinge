import { motion, useReducedMotion } from 'motion/react'

interface RequestJourneyProps {
  active: boolean
}

export function RequestJourney({ active }: RequestJourneyProps) {
  const reduced = useReducedMotion()

  return (
    <svg
      viewBox="0 0 360 180"
      fill="none"
      aria-hidden="true"
      className="w-full max-w-[360px] h-auto"
    >
      <rect
        x="16"
        y="24"
        width="164"
        height="132"
        rx="14"
        fill="#FFFBF5"
        stroke="#E3DFEF"
        strokeWidth="1.5"
      />
      <rect x="34" y="48" width="92" height="8" rx="4" fill="#19152D" fillOpacity="0.82" />
      <rect x="34" y="70" width="126" height="8" rx="4" fill="#19152D" fillOpacity="0.2" />
      <rect x="34" y="92" width="76" height="10" rx="5" fill="#FFF0D6" stroke="#F0B56B" strokeWidth="1" />
      <rect x="34" y="116" width="110" height="8" rx="4" fill="#19152D" fillOpacity="0.18" />

      <motion.path
        d="M180 90 C 212 90, 212 52, 248 52 M180 90 L248 90 M180 90 C 212 90, 212 128, 248 128"
        stroke="#8C849F"
        strokeWidth="2"
        strokeDasharray="4 4"
        strokeLinecap="round"
        initial={reduced ? false : { pathLength: active ? 1 : 0.25, opacity: active ? 1 : 0.45 }}
        animate={{ pathLength: active ? 1 : 0.25, opacity: active ? 1 : 0.45 }}
        transition={{ duration: reduced ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] }}
      />

      <motion.g
        initial={reduced ? false : { opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        animate={{ opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        transition={{ duration: reduced ? 0 : 0.24, delay: reduced ? 0 : 0.06, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="252" y="34" width="90" height="34" rx="10" fill="#E3F6EC" stroke="#B6E4CD" />
        <circle cx="272" cy="51" r="8" fill="#116648" />
        <path d="M268.5 51.2L271 53.7L275.8 48.8" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="288" y="47" width="40" height="8" rx="4" fill="#116648" fillOpacity="0.35" />
      </motion.g>

      <motion.g
        initial={reduced ? false : { opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        animate={{ opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        transition={{ duration: reduced ? 0 : 0.24, delay: reduced ? 0 : 0.12, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="252" y="73" width="90" height="34" rx="10" fill="#FFF0D6" stroke="#F0C78B" />
        <circle cx="272" cy="90" r="8" fill="#884007" />
        <path d="M270.2 87.6C270.2 86.4 271.1 85.8 272 85.8C273 85.8 273.8 86.5 273.8 87.4C273.8 88.5 272 88.8 272 90.2" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="272" cy="93.2" r="1" fill="#FFFFFF" />
        <rect x="288" y="86" width="34" height="8" rx="4" fill="#884007" fillOpacity="0.32" />
      </motion.g>

      <motion.g
        initial={reduced ? false : { opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        animate={{ opacity: active ? 1 : 0.5, scale: active ? 1 : 0.94 }}
        transition={{ duration: reduced ? 0 : 0.24, delay: reduced ? 0 : 0.18, ease: [0.22, 1, 0.36, 1] }}
      >
        <rect x="252" y="112" width="90" height="34" rx="10" fill="#EFEAFF" stroke="#D1C3F6" />
        <circle cx="272" cy="129" r="7.5" fill="none" stroke="#5130A9" strokeWidth="2" />
        <circle cx="272" cy="129" r="2.2" fill="#5130A9" />
        <rect x="288" y="125" width="44" height="8" rx="4" fill="#5130A9" fillOpacity="0.3" />
      </motion.g>
    </svg>
  )
}
