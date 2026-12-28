import { Link } from 'react-router'

export function Escrow() {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="page-title" tabIndex={-1}>
        Escrow is research only
      </h1>
      <section className="surface-panel-active p-6 space-y-4 text-sm leading-relaxed">
        <p>
          ScopeHinge holds no money and moves no money. A Stellar Testnet escrow contract exists as source code with local tests only.
        </p>
        <p style={{ color: 'var(--color-secondary)' }}>
          It has no wallet connection, no funding control and no signed test network evidence. Manual payment notes are records, not settlement.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/agreement" className="btn-primary">Back to agreement</Link>
          <Link to="/" className="btn-secondary">Start a review</Link>
        </div>
      </section>
    </div>
  )
}
