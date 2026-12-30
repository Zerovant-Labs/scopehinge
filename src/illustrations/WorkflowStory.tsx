import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useReducedMotion } from 'motion/react'
import { Pause, Play } from 'lucide-react'

const delay = (seconds: number) => ({ '--d': `${seconds}s` }) as CSSProperties

function Line({ y, fill, mark, d }: { y: number; fill: string; mark: string; d: number }) {
  return (
    <g className="wf-pop" style={delay(d)}>
      <rect x="14" y={y} width="132" height="22" rx="7" fill={fill} />
      <text x="24" y={y + 15} fontSize="11" fontWeight="600" fill="#19152D">{mark}</text>
    </g>
  )
}

function Bubble({ x, y, width, fill, color, text, d }: { x: number; y: number; width: number; fill: string; color: string; text: string; d: number }) {
  return (
    <g className="wf-pop" style={delay(d)}>
      <rect x={x} y={y} width={width} height="28" rx="12" fill={fill} stroke="#E3DFEF" />
      <text x={x + 10} y={y + 18} fontSize="10.5" fill={color}>{text}</text>
    </g>
  )
}

const SCENES: { title: string; who: string; caption: string; art: ReactNode }[] = [
  {
    title: '1. Paste',
    who: 'You',
    caption: 'A client sends a vague message. You paste it in.',
    art: (
      <>
        <rect x="18" y="8" width="124" height="104" rx="10" fill="#fff" stroke="#8C849F" />
        {['“Modern salon site', 'with booking. No', 'online payments.', 'We need it ASAP.”'].map((t, i) => (
          <text key={t} className="wf-pop" style={delay(i * 0.35)} x="30" y={32 + i * 22} fontSize="12" fill="#19152D">{t}</text>
        ))}
      </>
    ),
  },
  {
    title: '2. Review',
    who: 'ScopeHinge',
    caption: 'It separates what is clear, unclear, excluded and missing.',
    art: (
      <>
        <Line y={8} fill="#E3F6EC" mark="✓  Online booking" d={0.1} />
        <Line y={36} fill="#FFF0D6" mark="?  “Modern”, “ASAP”" d={0.45} />
        <Line y={64} fill="#FDE8EC" mark="✕  Online payments" d={0.8} />
        <Line y={92} fill="#EFEAFF" mark="!  Which pages?" d={1.15} />
      </>
    ),
  },
  {
    title: '3. Ask',
    who: 'Your client',
    caption: 'Send questions as a link. The client answers, no account.',
    art: (
      <>
        <Bubble x={8} y={14} width={128} fill="#fff" color="#19152D" text="Which pages?" d={0.2} />
        <Bubble x={28} y={56} width={124} fill="#5B35C8" color="#fff" text="Home and Contact" d={1} />
        <path className="wf-draw" style={delay(0.5)} pathLength="1" d="M30 46 C18 70 16 96 60 102 S120 104 140 92" fill="none" stroke="#FFAC78" strokeWidth="2.5" />
      </>
    ),
  },
  {
    title: '4. Agree',
    who: 'Both of you',
    caption: 'Freeze the scope as a proposal the client can accept.',
    art: (
      <>
        <rect x="34" y="8" width="92" height="104" rx="10" fill="#fff" stroke="#8C849F" />
        {[30, 46, 62].map((y, i) => (
          <rect key={y} className="wf-pop" style={delay(i * 0.25)} x="48" y={y} width={i === 2 ? 40 : 64} height="6" rx="3" fill="#C9C0EA" />
        ))}
        <g className="wf-pop" style={delay(1)}>
          <circle cx="102" cy="90" r="17" fill="#116648" />
          <path d="M94 90l6 6 11-12" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </>
    ),
  },
  {
    title: '5. Guard',
    who: 'Later',
    caption: '“Can you add payments?” It was excluded, so it is a change.',
    art: (
      <>
        <Bubble x={8} y={12} width={130} fill="#fff" color="#19152D" text="“Add payments?”" d={0.1} />
        <g className="wf-pop" style={delay(0.8)}>
          <path d="M80 50l28 10v18c0 18-12 28-28 34-16-6-28-16-28-34V60z" fill="#A62637" />
          <text x="80" y="84" fontSize="10" fontWeight="700" textAnchor="middle" fill="#fff">CHANGE</text>
        </g>
      </>
    ),
  },
]

export function WorkflowStory() {
  const reduced = useReducedMotion()
  const [active, setActive] = useState(0)
  const [playing, setPlaying] = useState(true)
  const running = playing && !reduced

  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => setActive((n) => (n + 1) % SCENES.length), 3200)
    return () => window.clearTimeout(timer)
  }, [running, active])

  return (
    <div className="space-y-3">
      <ol className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
        {SCENES.map((scene, index) => (
          <li key={scene.title} className="max-md:last:col-span-2">
            <button
              type="button"
              aria-current={index === active ? 'step' : undefined}
              onClick={() => {
                setActive(index)
                setPlaying(false)
              }}
              className={`wf-card surface-panel h-full w-full p-3 text-left ${index === active && !reduced ? 'is-on' : ''}`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{scene.title}</span>
                <span className="text-[11px]" style={{ color: 'var(--color-secondary)' }}>{scene.who}</span>
              </span>
              <svg viewBox="0 0 160 120" className="mx-auto my-2 w-full max-w-[220px]" aria-hidden="true">{scene.art}</svg>
              <span className="block text-xs" style={{ color: 'var(--color-secondary)' }}>{scene.caption}</span>
              <span className="wf-timer" style={{ animationPlayState: running ? 'running' : 'paused' }} />
            </button>
          </li>
        ))}
      </ol>
      {!reduced && (
        <div className="flex justify-center">
          <button type="button" className="btn-ghost text-xs" onClick={() => setPlaying(!playing)}>
            {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
            {playing ? 'Pause walkthrough' : 'Play walkthrough'}
          </button>
        </div>
      )}
    </div>
  )
}
