import { Link } from 'react-router'
import { ShieldAlert } from 'lucide-react'
import { inspectEscrowConfig } from '../features/settlement/guards.ts'
import { ReceiptPath } from '../illustrations/ReceiptPath.tsx'

export function Escrow() {
  const config = inspectEscrowConfig({
    enabled: import.meta.env.VITE_ESCROW_ENABLED,
    contractId: import.meta.env.VITE_ESCROW_CONTRACT_ID,
  })

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <span className="status-pill status-unclear mb-3">
          <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
          Opt-in experimental · Testnet only
        </span>
        <h1 className="page-title mb-2" tabIndex={-1}>
          Stellar Testnet USDC escrow
        </h1>
        <p className="text-sm" style={{ color: 'var(--color-secondary)' }}>
          Single-stage experimental demonstration using Soroban on Stellar Testnet. Zero mainnet, zero real money, zero custodial keys.
        </p>
      </div>

      <section className="surface-panel-active p-6 space-y-4">
        <h2 className="text-lg font-semibold" style={{ fontFamily: 'var(--font-sans)' }}>
          Configuration status
        </h2>
        <p className="text-sm">{config.reason}</p>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border p-4 font-technical text-xs" style={{ borderColor: 'var(--color-border)', backgroundColor: '#FAF9FE' }}>
          <div>
            <dt style={{ color: 'var(--color-secondary)' }}>Network passphrase</dt>
            <dd className="mt-0.5 break-words">{config.networkPassphrase}</dd>
          </div>
          <div>
            <dt style={{ color: 'var(--color-secondary)' }}>Testnet USDC issuer</dt>
            <dd className="mt-0.5 break-all">{config.usdcIssuer}</dd>
          </div>
          <div>
            <dt style={{ color: 'var(--color-secondary)' }}>Contract ID</dt>
            <dd className="mt-0.5 break-all">{config.contractId || 'Not configured'}</dd>
          </div>
          <div>
            <dt style={{ color: 'var(--color-secondary)' }}>Funding button</dt>
            <dd className="mt-0.5">Disabled in this build</dd>
          </div>
        </dl>

        <div className="pt-2">
          <ReceiptPath stage="idle" />
        </div>

        <div className="rounded-xl border p-4 text-xs space-y-1.5" style={{ borderColor: 'var(--color-border)', color: 'var(--color-secondary)' }}>
          <p className="font-semibold" style={{ color: 'var(--color-ink)' }}>Important limitations</p>
          <p>Delay, lost keys, issuer restrictions, or an unresponsive named test resolver can freeze funds.</p>
          <p>No live wallet deposit is enabled until local Rust contract tests, Freighter signing verification, and independent testnet receipts are verified.</p>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Link to="/agreement" className="btn-primary">Return to agreement</Link>
          <Link to="/delivery" className="btn-secondary">Open manual delivery log</Link>
        </div>
      </section>
    </div>
  )
}
