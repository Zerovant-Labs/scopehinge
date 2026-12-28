# ScopeHinge Architecture

## Module boundaries

- `src/core/`: Pure deterministic TypeScript engine with zero DOM, React, network, or wallet dependencies.
  - `source.ts`: Exact UTF-16 span creation, normalization, quote locating and clause segmentation.
  - `qualifiers.ts`: Modality, exclusion, tentative, conditional, phase, bound, ownership, vague-term and prompt-injection checks.
  - `extract.ts`: Domain-aware clause extraction across web, booking, video, design, commerce and general tasks.
  - `resolve.ts`: Conflict detection for incompatible exact quantities, same-milestone dates and contradictory polarities.
  - `gaps.ts` & `rules/`: Suppressed/applicable missing decisions and derived calculations (`3 × 2 = 6` only when explicitly distributed).
  - `questions.ts`: Priority ordering and client-ready message serialization.
  - `project.ts`: Single derived projection (`briefText`, `checklistText`, `selectedMessage`, tasks, inputs, exclusions, later work, proposals, warnings).
  - `verify.ts`: Evidence offset verification and edit proposal drift detection.
- `src/state/`: Single `useReducer` session store with bounded undo history (30 snapshots).
- `src/io/`: Browser side effects only (`copy.ts`, `print.ts`, `portable.ts`, `ai.ts`).
- `src/illustrations/`: Original inline SVG components (`HingeMark`, `RequestJourney`, `BookingScene`, `ClipMatrix`, `DecisionFork`, `ReceiptPath`) using `useId()`, Motion easing `[0.22, 1, 0.36, 1]` and `prefers-reduced-motion`.
- `src/features/settlement/`: Pure decimal USDC parsing and resolver-split guards with zero wallet import at startup.
- `worker/index.ts`: Optional same-origin Cloudflare Worker (`/api/capabilities`, `/api/review`) returning `no-store` JSON and strict 404 on unknown API routes.
- `contracts/escrow/`: Isolated Soroban Rust smart contract for single-stage testnet USDC escrow.

A private review import stages a parsed file for confirmation before changing the tab. Shared exports include only a version’s terms and frozen supporting excerpts. Import restores the version without adding evidence from the recipient’s existing review. Acknowledgement remains a manual record. The wallet-free delivery path stores attempts against version IDs.
