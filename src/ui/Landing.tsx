import { ArrowUp, FileCheck2, Link2, ListChecks, Quote, ShieldCheck, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'

const WORK = ['Websites', 'Booking systems', 'Online stores', 'Video edits', 'Logo design', 'Scripts and tools', 'Translation', 'Proofreading']

const STEPS = [
  ['Review', 'Paste the message. Requests, unclear wording, exclusions and gaps separate out.'],
  ['Ask and agree', 'Send questions or a frozen proposal by link. No sign-up for your client.'],
  ['Guard the scope', 'Check later messages against what was agreed and copy a calm reply.'],
]

const FEATURES = [
  { icon: Quote, title: 'Proof for every line', body: 'Each finding points to the exact words your client wrote.' },
  { icon: Link2, title: 'Client links', body: 'Your client answers in a browser. You preview what changes before applying.' },
  { icon: ShieldCheck, title: 'Scope change check', body: 'See what is covered, what was excluded and what is new work.' },
  { icon: ListChecks, title: 'Brief and checklist', body: 'Edit, copy, print or download. Exclusions never become tasks.' },
  { icon: FileCheck2, title: 'Versioned proposals', body: 'Frozen versions keep earlier answers from approving new scope.' },
  { icon: Sparkles, title: 'AI suggestions', body: 'Questions to ask, resolutions to recommend and proposal wording.' },
]

const rise = (delay: number) => ({
  initial: { y: 28 },
  whileInView: { y: 0 },
  viewport: { once: true, margin: '-40px' },
  transition: { duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] as const },
})

export function Landing({ onStart }: { onStart: () => void }) {
  return (
    <div className="mt-10 space-y-14">
      <div className="marquee" aria-label={`Works for ${WORK.join(', ')}`}>
        <div className="marquee-track" aria-hidden="true">
          {[...WORK, ...WORK].map((item, index) => (
            <span key={index} className="marquee-chip">{item}</span>
          ))}
        </div>
      </div>

      <section aria-labelledby="how-it-works" className="space-y-4">
        <h2 id="how-it-works" className="page-title text-center">From messy message to agreed scope</h2>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map(([title, body], index) => (
            <motion.li key={title} {...rise(index * 0.1)} className="surface-panel feature-card p-5 space-y-2">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-brand)] font-semibold text-white">{index + 1}</span>
              <h3 className="text-lg font-semibold">{title}</h3>
              <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>{body}</p>
            </motion.li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="features" className="space-y-4">
        <h2 id="features" className="page-title text-center">What you get</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }, index) => (
            <motion.li key={title} {...rise((index % 3) * 0.08)} className="surface-panel feature-card p-5 space-y-2">
              <Icon className="feature-icon h-7 w-7 text-[var(--color-brand)]" aria-hidden="true" />
              <h3 className="font-semibold">{title}</h3>
              <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>{body}</p>
            </motion.li>
          ))}
        </ul>
      </section>

      <motion.section {...rise(0)} className="cta-band rounded-3xl p-8 text-center text-white space-y-3">
        <h2 className="text-2xl font-semibold">Quote what was asked, not what you guessed.</h2>
        <button type="button" className="btn-secondary" onClick={onStart}>
          <ArrowUp className="h-4 w-4" aria-hidden="true" />
          Paste a request
        </button>
      </motion.section>
    </div>
  )
}
