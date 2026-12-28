import { useEffect, useRef } from 'react'
import { REDUCED } from './reduced.ts'
import './fx.css'

const COLORS = ['#5B35C8', '#FFAC78'] as const

export function ParticleField({ density = 1 }: { density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !window.matchMedia) return
    const reduced = window.matchMedia(REDUCED)
    let frame = 0
    let visible = false
    let width = 0
    let height = 0
    let dots: { x: number; y: number; vx: number; vy: number; r: number; c: string }[] = []

    const draw = () => {
      ctx.clearRect(0, 0, width, height)
      for (const d of dots) {
        d.x = (d.x + d.vx + width) % width
        d.y = (d.y + d.vy + height) % height
        ctx.globalAlpha = 0.35
        ctx.fillStyle = d.c
        ctx.beginPath()
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
      frame = requestAnimationFrame(draw)
    }

    const sync = () => {
      cancelAnimationFrame(frame)
      if (reduced.matches) ctx.clearRect(0, 0, width, height)
      else if (visible && !document.hidden) frame = requestAnimationFrame(draw)
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = width * dpr
      canvas.height = height * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const cap = window.innerWidth < 768 ? 22 : 60
      const count = Math.min(cap, Math.round((width * height * density) / 14000))
      dots = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: 1 + Math.random() * 2,
        c: i % 2 ? COLORS[1] : COLORS[0],
      }))
    }

    const sizes = new ResizeObserver(resize)
    sizes.observe(canvas)
    const views = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting)
      sync()
    })
    views.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', sync)
    return () => {
      cancelAnimationFrame(frame)
      sizes.disconnect()
      views.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', sync)
    }
  }, [density])

  return <canvas ref={ref} className="fx-particles" aria-hidden="true" />
}
