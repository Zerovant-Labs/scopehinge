import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useLocation } from 'react-router'

export function PageTransition({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()
  const { pathname } = useLocation()
  return (
    <motion.div
      key={pathname}
      initial={reduced ? false : { opacity: 0.6, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}
