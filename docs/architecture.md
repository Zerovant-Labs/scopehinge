# ScopeHinge Architecture

[Docs index](README.md)

## Data flow

```mermaid
flowchart LR
    subgraph Browser
        UI[React pages] --> Store[Session reducer]
        Store --> Core[Review engine]
        Core --> Store
        Store --> Local[(Saved projects)]
    end
    subgraph Worker[Cloudflare Worker]
        API["/api routes"] --> Rooms[(QuestionRoom)]
    end
    UI -->|client links, AI request| API
    Client[Client browser] -->|answer or response| API
    API -->|on button press| Groq[Groq API]
```

The review engine has no network access. Text leaves the browser only for client links, proposals and AI requests.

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
  - `coverage.ts`: Maps each sentence to linked, unresolved or background.
  - `answers.ts`, `evidence.ts`: One pure function previews and applies a client answer.
  - `snapshot.ts`: The single list of agreement terms, material-change detection and the one approval rule. Proposals, exports and checks all read it.
  - `changes.ts`: Compares a later client message with the approved snapshot (or the draft) by quantity, money, date and wording, and drafts a reply. Advisory.
- `src/state/`: Single `useReducer` session store with bounded undo history (30 snapshots).
- `src/io/`: Browser side effects only (`copy.ts`, `print.ts`, `portable.ts`, `ai.ts`, `projects.ts` (saved projects), `links.ts` (owner link keys, kept outside project state), `rooms.ts` (Worker client)).
- `src/illustrations/`: Original inline SVG components (`HingeMark`, `HeroScene`, `ReplyScene`, `EmptyArt`, `BookingScene`, `ClipMatrix`, `DecisionFork`, `ReceiptPath`, `QuantityShift`) using `useId()`, Motion easing `[0.22, 1, 0.36, 1]` and `prefers-reduced-motion`.
- `src/fx/`: Canvas particle field, GSAP helpers, page transition and success burst. All are no-ops under reduced motion.
- `src/ui/AiAssist.tsx`: AI request button, cooldown countdown and suggestion dialog. `src/ui/Landing.tsx`, `Preloader.tsx`: home page sections.
- `src/features/settlement/`: Pure decimal USDC parsing and resolver-split guards with zero wallet import at startup.
- `worker/index.ts`: Optional same-origin Cloudflare Worker (`/api/capabilities`, `/api/review`, `/api/room`, `/api/proposal`) returning `no-store` JSON and strict 404 on unknown API routes. `/api/review` allows one successful request per IP every 15 minutes, off on localhost.
- `worker/rooms.ts`, `shared/room.ts`: SQLite-backed `QuestionRoom` Durable Object. Separate owner and guest tokens, one response, 72-hour expiry, revoke.
- `contracts/escrow/`: Isolated Soroban Rust smart contract for single-stage testnet USDC escrow.

A private review import stages a parsed file for confirmation before changing the tab. Shared exports include only a version’s terms and frozen supporting excerpts. Import restores the version without adding evidence from the recipient’s existing review. Acknowledgement remains a manual record. The wallet-free delivery path stores attempts against version IDs.

## Migrations

Saved projects use `envelopeVersion: 1`. Earlier private JSON exports (schema version 1) still import. `wrangler.jsonc` declares the initial Durable Object migration for `QuestionRoom`.
