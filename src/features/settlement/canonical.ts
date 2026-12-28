import type { AgreementTerms } from '../../core/types.ts'

export function canonicalizeAgreementTerms(terms: AgreementTerms): string {
  const ordered = {
    cancellationTerms: terms.cancellationTerms,
    deliveryCriteria: terms.deliveryCriteria,
    dependencies: terms.dependencies.map((d) => ({
      id: d.id,
      label: d.label,
      owner: d.owner,
      status: d.status,
    })),
    disputeTerms: terms.disputeTerms,
    exclusions: terms.exclusions,
    paymentMode: terms.paymentMode,
    priceAmount: terms.priceAmount,
    priceCurrency: terms.priceCurrency,
    proposedDeadline: terms.proposedDeadline,
    reviewPeriod: terms.reviewPeriod,
    reviewer: terms.reviewer,
    revisionAllowance: terms.revisionAllowance,
    scope: terms.scope,
    timezone: terms.timezone,
    title: terms.title,
  }
  return JSON.stringify(ordered)
}

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}
