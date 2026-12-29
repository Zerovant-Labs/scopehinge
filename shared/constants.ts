export const MAX_SOURCE_CHARS = 8000
export const MAX_REQUEST_BYTES = 48 * 1024
export const MAX_IMPORT_BYTES = 1024 * 1024
export const MAX_AI_CANDIDATES = 30
export const MAX_UNDO_ENTRIES = 30
export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-20b'
export const AI_COOLDOWN_MS = 15 * 60 * 1000
export const WORKER_AI_TIMEOUT_MS = 20000
export const CLIENT_AI_TIMEOUT_MS = 25000
export const SCHEMA_VERSION = 1
export const PROJECT_ENVELOPE_VERSION = 1
export const MAX_TEXT_CHARS = MAX_SOURCE_CHARS + 600
export const MAX_RECORDS = 1000

export const SAMPLE_REQUESTS = [
  {
    id: 'salon',
    label: 'Salon website',
    text: 'Build a modern salon website with online booking. We’ll supply photos. No online payments at launch. We need it ASAP.',
  },
  {
    id: 'video',
    label: 'Video exports',
    text: 'Edit 3 clips. We need square and vertical exports. We’ll supply footage. No captions. First cut by 5 May.',
  },
  {
    id: 'logo',
    label: 'Logo handover',
    text: 'Design three logo concepts. We’ll choose one. Send the selected logo in SVG and PNG. Maybe animate it later.',
  },
] as const

export const DEFAULT_QUESTION_GREETING =
  'Thanks for the details. Before I quote, could you clarify the following?'

export const STELLAR_TESTNET_PASSPHRASE = 'Test SDF Network ; September 2015'
export const STELLAR_TESTNET_RPC = 'https://soroban-testnet.stellar.org'
export const STELLAR_TESTNET_HORIZON = 'https://horizon-testnet.stellar.org'
export const STELLAR_TESTNET_USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'
export const MAX_DEMO_ESCROW_SUBUNITS = 10_000_000_000n
