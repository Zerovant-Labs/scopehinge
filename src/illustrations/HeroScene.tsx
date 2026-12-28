import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useId, useRef } from 'react'

gsap.registerPlugin(useGSAP)

const ROWS = [
  { y: 66, fill: '#E3F6EC', ink: '#116648', width: 92, mark: 'M-4 0l3 3 6-6' },
  { y: 110, fill: '#FFF0D6', ink: '#884007', width: 74, mark: 'M-2.5-2.5c0-3 5-3 5 0 0 2-2.500 2-2.500 4M0 5v.1' },
  { y: 154, fill: '#FDE8EA', ink: '#A62637', width: 58, mark: 'M-4 0h8' },
]

const SPECKS = [
  [196, 46, 4, '#FFAC78'],
  [224, 204, 3, '#7C56E8'],
  [208, 176, 2.5, '#FFAC78'],
  [452, 34, 3.5, '#7C56E8'],
  [24, 214, 3, '#FFAC78'],
  [232, 70, 2, '#5B35C8'],
] as const

export function HeroScene({ className = 'w-full h-auto' }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const id = useId()

  useGSAP(
    () => {
      const media = gsap.matchMedia()
      media.add('(prefers-reduced-motion: no-preference)', () => {
        gsap
          .timeline({ defaults: { ease: 'power3.out' } })
          .from('.hero-request', { x: 90, rotation: 0, opacity: 0, duration: 0.6 })
          .from('.hero-scrawl', { scaleX: 0, transformOrigin: 'left center', duration: 0.35, stagger: 0.06 }, '-=0.25')
          .from('.hero-hinge', { scale: 0, rotation: -90, transformOrigin: 'center', duration: 0.45, ease: 'back.out(2)' }, '-=0.15')
          .from('.hero-brief', { scaleX: 0, skewY: 8, transformOrigin: 'left center', duration: 0.6 }, '-=0.2')
          .from('.hero-row', { x: -18, opacity: 0, duration: 0.35, stagger: 0.14 }, '-=0.2')
          .from('.hero-mark', { strokeDashoffset: 1, duration: 0.3, stagger: 0.14 }, '<0.15')
          .from('.hero-speck', { scale: 0, transformOrigin: 'center', duration: 0.4, stagger: 0.05, ease: 'back.out(3)' }, '-=0.4')
      })
    },
    { scope: ref },
  )

  return (
    <svg ref={ref} viewBox="0 0 480 240" fill="none" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={`${id}-fold`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8E6CF0" />
          <stop offset="100%" stopColor="#4A26B0" />
        </linearGradient>
      </defs>
      <ellipse cx="240" cy="220" rx="200" ry="12" fill="#5B35C8" fillOpacity="0.07" />
      <circle cx="398" cy="58" r="52" fill="#FFAC78" fillOpacity="0.18" />

      <g transform="rotate(-6 106 120)">
        <g className="hero-request">
          <path d="M34 36h118l26 26v138a10 10 0 0 1-10 10H34a10 10 0 0 1-10-10V46a10 10 0 0 1 10-10Z" fill="#FFFBF5" stroke="#E3DFEF" strokeWidth="2" />
          <path d="M152 36v18a8 8 0 0 0 8 8h18Z" fill="#FFE3D0" />
          {[
            'M44 76q10-6 20 0t20 0 20 0 20 0',
            'M44 100q8 5 18 0t24 1 30-2',
            'M44 124q14-7 26 0t30-1 28 2 22-3',
            'M44 148q10 6 22 0t20 1 18-1',
            'M44 172q16-5 30 0t40-1 20 1',
          ].map((d) => (
            <path key={d} className="hero-scrawl" d={d} stroke="#19152D" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
          ))}
          <rect className="hero-scrawl" x="84" y="116" width="46" height="16" rx="8" fill="#FFAC78" fillOpacity="0.4" />
        </g>
      </g>

      <g className="hero-brief">
        <rect x="256" y="28" width="196" height="178" rx="16" fill="#FFFFFF" stroke="#D7CCF2" strokeWidth="2" />
        <rect x="276" y="44" width="72" height="9" rx="4.5" fill="#19152D" fillOpacity="0.8" />
      </g>
      {ROWS.map((row) => (
        <g key={row.y} className="hero-row">
          <rect x="270" y={row.y} width="168" height="34" rx="10" fill={row.fill} />
          <circle cx="289" cy={row.y + 17} r="10" fill="#FFFFFF" />
          <g transform={`translate(289 ${row.y + 17})`}>
            <path className="hero-mark" d={row.mark} pathLength={1} strokeDasharray="1" stroke={row.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <rect x="308" y={row.y + 13} width={row.width} height="8" rx="4" fill={row.ink} fillOpacity="0.3" />
        </g>
      ))}

      <g className="hero-hinge">
        <path d="M196 98l22-10v62l-22-10Z" fill="#7C56E8" />
        <path d="M217 94l26 9v32l-26 9Z" fill={`url(#${id}-fold)`} />
        <path d="M217 94l5 1.7v46.6l-5 1.7Z" fill="#321B7C" />
        <path d="M218 134l17 6-17 12Z" fill="#FFAC78" />
      </g>

      {SPECKS.map(([x, y, r, fill]) => (
        <circle key={`${x}-${y}`} className="hero-speck" cx={x} cy={y} r={r} fill={fill} />
      ))}
    </svg>
  )
}
