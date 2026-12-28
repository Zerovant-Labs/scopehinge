import { MAX_DEMO_ESCROW_SUBUNITS, STELLAR_TESTNET_PASSPHRASE, STELLAR_TESTNET_USDC_ISSUER } from '../../../shared/constants.ts'

export type AmountParseResult =
  | { ok: true; subunits: bigint; formatted: string }
  | { ok: false; error: string }

export function parseTestUsdcAmount(raw: string): AmountParseResult {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, error: 'Amount is required.' }
  if (/[eE]/.test(trimmed)) return { ok: false, error: 'Exponent notation is not permitted.' }
  if (trimmed.startsWith('-')) return { ok: false, error: 'Amount must be positive.' }
  if (!/^\d+(?:\.\d{1,7})?$/.test(trimmed)) {
    return { ok: false, error: 'Enter a plain decimal amount with up to 7 fractional digits.' }
  }
  const [wholePart = '0', fracPart = ''] = trimmed.split('.')
  const paddedFrac = fracPart.padEnd(7, '0')
  const subunits = BigInt(wholePart) * 10_000_000n + BigInt(paddedFrac)
  if (subunits <= 0n) {
    return { ok: false, error: 'Amount must be greater than zero.' }
  }
  if (subunits > MAX_DEMO_ESCROW_SUBUNITS) {
    return { ok: false, error: 'Demo escrow ceiling is 1,000 test USDC per deposit.' }
  }
  return { ok: true, subunits, formatted: formatTestUsdcSubunits(subunits) }
}

export function formatTestUsdcSubunits(subunits: bigint): string {
  const whole = subunits / 10_000_000n
  const frac = (subunits % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '')
  return frac ? `${whole.toString()}.${frac}` : whole.toString()
}

export interface EscrowConfigCheck {
  enabled: boolean
  contractId: string
  networkPassphrase: string
  usdcIssuer: string
  reason: string
}

export function inspectEscrowConfig(env: {
  enabled?: string
  contractId?: string
}): EscrowConfigCheck {
  const enabled = env.enabled === 'true'
  const contractId = (env.contractId ?? '').trim()
  if (!enabled) {
    return {
      enabled: false,
      contractId: '',
      networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
      usdcIssuer: STELLAR_TESTNET_USDC_ISSUER,
      reason: 'Live testnet funding is disabled in this build (VITE_ESCROW_ENABLED is false). Use the manual agreement and delivery workflow instead.',
    }
  }
  if (!/^C[A-Z2-7]{55}$/.test(contractId)) {
    return {
      enabled: false,
      contractId: '',
      networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
      usdcIssuer: STELLAR_TESTNET_USDC_ISSUER,
      reason: 'No valid deployed contract ID is configured (VITE_ESCROW_CONTRACT_ID). Live funding remains disabled.',
    }
  }
  return {
    enabled: false,
    contractId,
    networkPassphrase: STELLAR_TESTNET_PASSPHRASE,
    usdcIssuer: STELLAR_TESTNET_USDC_ISSUER,
    reason: 'A contract ID is configured. This release uses the manual workflow while wallet signing and live recovery are pending verification.',
  }
}

export interface EscrowSplitCheck {
  ok: boolean
  error: string | null
}

export function validateResolverSplit(
  principal: bigint,
  clientAward: bigint,
  developerAward: bigint,
): EscrowSplitCheck {
  if (principal <= 0n) return { ok: false, error: 'Principal must be positive.' }
  if (clientAward < 0n || developerAward < 0n) {
    return { ok: false, error: 'Shares must be non-negative.' }
  }
  if (clientAward + developerAward !== principal) {
    return { ok: false, error: 'Client and developer shares must sum exactly to the deposited principal.' }
  }
  return { ok: true, error: null }
}
