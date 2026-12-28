import { prefersReduced } from './reduced.ts'
import './fx.css'

export function burst(origin: Element | { x: number; y: number }) {
  if (prefersReduced() || typeof document.body.animate !== 'function') return
  let point: { x: number; y: number }
  if (origin instanceof Element) {
    const box = origin.getBoundingClientRect()
    point = { x: box.left + box.width / 2, y: box.top + box.height / 2 }
  } else point = origin
  for (let i = 0; i < 14; i++) {
    const dot = document.createElement('span')
    dot.className = 'fx-burst'
    dot.setAttribute('aria-hidden', 'true')
    dot.style.background = i % 2 ? '#FFAC78' : '#5B35C8'
    document.body.append(dot)
    const angle = (i / 14) * Math.PI * 2
    const reach = 28 + Math.random() * 26
    const end = `translate(${point.x + Math.cos(angle) * reach}px, ${point.y + Math.sin(angle) * reach}px) scale(0)`
    dot.animate([{ transform: `translate(${point.x}px, ${point.y}px)`, opacity: 1 }, { transform: end, opacity: 0 }], {
      duration: 550,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    }).onfinish = () => dot.remove()
  }
}
