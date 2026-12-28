import { useState } from 'react'
import { gsap } from 'gsap'
import { useGSAP } from '@gsap/react'
import { prefersReduced } from './reduced.ts'

export function CountUp({ value, className }: { value: number; className?: string }) {
  const [tween, setTween] = useState<number | null>(null)
  useGSAP(
    () => {
      if (prefersReduced()) return
      const proxy = { n: 0 }
      gsap.to(proxy, {
        n: value,
        duration: 0.7,
        ease: 'power2.out',
        onUpdate: () => setTween(Math.round(proxy.n)),
        onComplete: () => setTween(null),
      })
      return () => setTween(null)
    },
    { dependencies: [value], revertOnUpdate: true },
  )
  return (
    <span className={className} style={{ display: 'inline-block', minWidth: `${String(value).length}ch`, fontVariantNumeric: 'tabular-nums' }}>
      {tween ?? value}
    </span>
  )
}
