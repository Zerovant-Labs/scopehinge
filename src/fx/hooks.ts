import { useRef } from 'react'
import { gsap } from 'gsap'
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin'
import { useGSAP } from '@gsap/react'
import { MOTION_OK } from './reduced.ts'

gsap.registerPlugin(useGSAP, DrawSVGPlugin)

const ENTER = { y: 14, opacity: 0.6, duration: 0.4, ease: 'power2.out', clearProps: 'transform,opacity' }

function useMotionGSAP<T extends Element>(run: (root: T) => (() => void) | undefined, deps: unknown[]) {
  const ref = useRef<T>(null)
  useGSAP(
    () => {
      const root = ref.current
      if (!root || !window.matchMedia) return
      const mm = gsap.matchMedia()
      mm.add(MOTION_OK, () => run(root))
      return () => mm.revert()
    },
    { dependencies: deps, revertOnUpdate: true },
  )
  return ref
}

export function useStagger<T extends Element = HTMLDivElement>(selector = ':scope > *', deps: unknown[] = []) {
  return useMotionGSAP<T>((root) => {
    const items = root.querySelectorAll(selector)
    if (items.length) gsap.from(items, { ...ENTER, stagger: { amount: Math.min(0.3, items.length * 0.06) } })
    return undefined
  }, deps)
}

export function useScrollReveal<T extends Element = HTMLDivElement>(selector = ':scope > *', deps: unknown[] = []) {
  return useMotionGSAP<T>((root) => {
    if (!window.IntersectionObserver) return undefined
    const tweens: gsap.core.Tween[] = []
    const seen = new WeakSet<Element>()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const below = entry.boundingClientRect.top > (entry.rootBounds?.bottom ?? window.innerHeight)
        if (!entry.isIntersecting) {
          if (below) seen.add(entry.target)
          continue
        }
        if (seen.has(entry.target)) tweens.push(gsap.from(entry.target, ENTER))
        observer.unobserve(entry.target)
      }
    })
    root.querySelectorAll(selector).forEach((el) => observer.observe(el))
    return () => {
      observer.disconnect()
      tweens.forEach((t) => t.revert())
    }
  }, deps)
}

export function useDrawSVG<T extends Element = SVGSVGElement>(
  selector = 'path, line, polyline, circle, rect',
  deps: unknown[] = [],
) {
  return useMotionGSAP<T>((root) => {
    const shapes = root.querySelectorAll(selector)
    if (shapes.length)
      gsap.from(shapes, { drawSVG: 0, duration: 0.8, stagger: 0.08, ease: 'power1.inOut', clearProps: 'all' })
    return undefined
  }, deps)
}
