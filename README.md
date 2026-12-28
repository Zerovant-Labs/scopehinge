# ScopeHinge

Evidence-backed project brief review before you quote. Paste a client request, inspect confirmed requirements, unclear wording, exclusions and missing decisions linked to exact source quotes, generate an editable brief, checklist and client questions, prepare versioned agreements, and log wallet-free deliveries.

## Quick start

Use Node 24 LTS. Verified with Node 24.24.0 and npm 11.19.0.

```sh
npm ci
npm run dev

# Release checks
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Start with the editable **Salon website** example or paste a new request. Open the highest-priority question, then go to **Brief & checklist** and try each copy action. **Prepare agreement** opens the wallet-free handoff.

For the optional local Worker, run `npm run build` and `npm run worker:dev`. The Worker starts with enrichment disabled.

## Architecture & routes

- `/` — Paste a client request or load an editable example (`Salon website`, `Video exports`, `Logo handover`).
- `/create` — Optional one-page guided request composer.
- `/review` — Sticky original request with inline UTF-16 quote highlights, scope review rows, status filters, highest-impact question, contextual SVG illustration and inspector.
- `/clarify` — Illustrative client-moment previews (`BookingScene`, `ClipMatrix`), private prediction, and manual client reply comparison.
- `/questions` — Editable greeting and prioritised client-ready questions with reorder, remove, restore and custom entries.
- `/brief` — Builder task checklist, separate private notes, editable brief preview, Copy brief, Copy checklist, Print / Save PDF (A4) and private review export.
- `/agreement` — Readiness gates by named blocker, fixed terms, immutable SHA-256 snapshots, allowlisted share JSON export and strict Zod import.
- `/delivery` — Versioned manual delivery log with HTTPS-only external preview URL validation.
- `/escrow` — Lazy-loaded experimental Stellar Testnet USDC route (read-only in this release).
- `/demo`, `/privacy` — Editable examples and privacy/limitations disclosure.

## Verified local status

- **Local engine & Worker tests**: 30/30 passing (Vitest, including all 30 synthetic fixtures in `execution/fixtures/review.json`).
- **Browser QA**: 12/12 passing (Playwright Chromium desktop 1440×900 & mobile 390×844, axe-core WCAG AA check, reduced-motion check, zero external requests in local mode).
- **Optional Groq Worker**: Implemented with strict JSON Schema validation, origin checks, rate-limiter binding, timeout and explicit per-request consent UI; disabled by default (`AI_ENABLED="false"`).
- **Optional Stellar Testnet Escrow**: Pure settlement guards and Soroban contract (`contracts/escrow/`) implemented locally; live funding and wallet signing are unavailable in this release.
- **Public URL**: Not deployed yet. The [Round 2 draft PDF](docs/ScopeHinge-Round2-Draft.pdf) uses the verified local build.

## Known limits

- Memory-only session by default; refreshing or closing the tab clears working data.
- Rule-based extraction covers common English scope clauses and leaves ambiguous text open for human review.
- No live multi-user collaboration, automated arbitration, or real-money escrow in Round 2.

See [docs/architecture.md](docs/architecture.md), [docs/testing.md](docs/testing.md), [docs/release.md](docs/release.md), and [docs/disclosure.md](docs/disclosure.md).
