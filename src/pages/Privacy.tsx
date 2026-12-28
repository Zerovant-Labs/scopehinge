import { Link } from 'react-router'

export function Privacy() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title mb-2" tabIndex={-1}>Privacy & limits</h1>
        <p className="text-[16px]" style={{ color: 'var(--color-secondary)' }}>
          How ScopeHinge handles client messages, exports, optional AI checks and experimental testnet settlement.
        </p>
      </div>

      <section className="surface-panel p-6 space-y-4 text-sm leading-relaxed">
        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Memory-only by default
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            Your request, edits, private notes and agreement drafts live strictly in this browser tab’s memory. There is no account system, database or background persistence. Refreshing or closing the tab clears your session.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Exported JSON sensitivity
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            “Save private review” downloads an unencrypted file containing the original client message and private notes. Only share the separate allowlisted “Share agreement” file after reviewing its preview.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Optional Groq extraction (off by default)
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            No client content leaves your browser in local mode. If an operator enables the same-origin Groq Worker, you are shown the exact message and asked for explicit consent before every single request. Groq publishes data-control and retention documentation at console.groq.com/docs/your-data. Never assume zero retention without a verified account setting.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Known limits & unsupported inputs
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            The deterministic engine handles common English scope clauses, exclusions, dates, owners and conflicts across web, booking, video, design and proofreading requests. It is not legal advice, does not infer unstated prices or years, and leaves ambiguous items open for human review.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold mb-1" style={{ fontFamily: 'var(--font-sans)' }}>
            Testnet escrow metadata
          </h2>
          <p style={{ color: 'var(--color-secondary)' }}>
            If enabled in a separate verified deployment, on-chain Stellar Testnet records publish wallet addresses, amounts, timestamps and SHA-256 digests publicly. Raw client messages and private notes are never placed on chain.
          </p>
        </div>

        <div className="pt-2">
          <Link to="/" className="btn-secondary">Back to home</Link>
        </div>
      </section>
    </div>
  )
}
