import type { ProposalPayload } from '../../shared/room.ts'

export function ProposalTerms({ p }: { p: ProposalPayload }) {
  const lists = [
    ['Deliverables', p.scope],
    ['Constraints', p.constraints],
    ['Excluded', p.exclusions],
    ['Derived quantities', p.quantities],
    ['Target dates (not contractual deadlines)', p.targetDates],
    ['Budget mentioned (not an agreed fee)', p.budget],
    ['Later work (not in this scope)', p.laterWork],
    ['Responsibilities', p.dependencies.map((d) => `${d.owner}: ${d.label} (${d.status.replace('_', ' ')})`)],
    ['Still to be confirmed', p.unresolved?.filter((u) => !/^(Fee|Proposed deadline|Revision allowance|Review period|Cancellation terms):/.test(u))],
  ] as const
  const terms = [
    ['Acceptance', p.deliveryCriteria],
    ['Revision allowance', p.revisionAllowance],
    ['Fee', [p.priceAmount, p.priceAmount && p.priceCurrency].filter(Boolean).join(' ')],
    ['Proposed deadline', [p.proposedDeadline, p.proposedDeadline && p.timezone].filter(Boolean).join(' ')],
    ['Review period', p.reviewPeriod],
    ['Cancellation', p.cancellationTerms],
  ] as const
  return (
    <>
      {lists.map(([label, items]) =>
        items && items.length > 0 ? (
          <div key={label}>
            <h2 className="font-semibold">{label}</h2>
            <ul className="list-disc pl-5">
              {items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
      <dl className="space-y-1">
        {terms.map(([label, value]) => (
          <div key={label}>
            <dt className="inline font-semibold">{label}: </dt>
            <dd className="inline">{value || 'To be confirmed'}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}
