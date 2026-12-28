import type { MotionProps } from 'motion/react'

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

type Preset = Pick<MotionProps, 'initial' | 'animate' | 'transition'>

export function rise(reduced: boolean | null, delay = 0, y = 10): Preset {
  return {
    initial: reduced ? false : { opacity: 0, y },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduced ? 0 : 0.4, delay: reduced ? 0 : delay, ease: EASE },
  }
}

export function pop(reduced: boolean | null, delay = 0): Preset {
  return {
    initial: reduced ? false : { opacity: 0, scale: 0.5 },
    animate: { opacity: 1, scale: 1 },
    transition: reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 18, delay },
  }
}

export function draw(reduced: boolean | null, delay = 0, duration = 0.45): Preset {
  return {
    initial: reduced ? false : { pathLength: 0, opacity: 0 },
    animate: { pathLength: 1, opacity: 1 },
    transition: {
      duration: reduced ? 0 : duration,
      delay: reduced ? 0 : delay,
      ease: EASE,
      opacity: { duration: reduced ? 0 : 0.01, delay: reduced ? 0 : delay },
    },
  }
}
