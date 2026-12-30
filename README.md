<div align="center">

# ScopeHinge

### What needs to be clear before you quote?

Paste a client request. Get an editable brief, a checklist and the questions worth asking,<br>each finding linked to the client's exact words.

![React 19](https://img.shields.io/badge/React-19-5B35C8?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-5B35C8?logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-FFAC78?logo=cloudflare&logoColor=white)
![Tests](https://img.shields.io/badge/tests-132_unit_%7C_56_browser-116648)

**[Live application](https://scopehinge.av555v5.workers.dev/)** · **[Round 2 submission PDF](docs/ScopeHinge-Round2.pdf)** · **[Architecture](docs/architecture.md)** · **[Testing evidence](docs/testing.md)** · **[Round 3 roadmap](#round-3-plan-not-shipped)**

[Screenshots](#screenshots) · [How it works](#how-it-works) · [Setup](#setup-and-run) · [Deploy](#deploy) · [Docs](docs/README.md)

<img src="docs/submission/img/home.png" alt="ScopeHinge home page" width="900">

</div>

Built for solo freelancers and developers. Solo project by Ayush Verma, team Zerovant-Labs.

| Link | URL |
|---|---|
| Live website | <https://scopehinge.av555v5.workers.dev> |
| Source | <https://github.com/Zerovant-Labs/scopehinge> |
| Round 2 report | [docs/ScopeHinge-Round2.pdf](docs/ScopeHinge-Round2.pdf) |

## How it works

![Animated walkthrough on the home page](docs/submission/img/workflow.png)

```mermaid
flowchart LR
    A[Paste request] --> B[Review findings]
    B --> C[Ask the client by link]
    C --> D[Preview and apply answers]
    D --> E[Freeze a proposal]
    E --> F[Record delivery]
    F --> G[Check later requests]
```

| Step | You get |
|---|---|
| **Review** | Confirmed, unclear, missing and excluded items, each with its source quote |
| **Ask** | Editable client questions, sent as a private link. No client account |
| **Apply** | A preview of what each answer changes before you accept it |
| **Agree and deliver** | A frozen proposal version, the client's response and delivery records |
| **Check a change** | Whether a new message is covered, was excluded or is new work |

AI suggestions (Groq) are an optional button. The review itself is rule-based and runs in the browser.

## Screenshots

| Review | Client questions |
|---|---|
| ![Review](docs/submission/img/review.png) | ![Client questions](docs/submission/img/questions.png) |
| **Brief and checklist** | **Agreement and readiness** |
| ![Brief](docs/submission/img/brief.png) | ![Agreement](docs/submission/img/agreement.png) |
| **Later-request check** | **Client view on a phone** |
| ![Later-request check](docs/submission/img/change.png) | <img src="docs/submission/img/guest-answer.png" alt="Client questions on a phone" width="260"> |

Screenshots show sample data.

## Setup and run

### Requirements

- Node 24 LTS (verified with Node 24.24.0 and npm 11.19.0)
- A [Groq API key](https://console.groq.com/keys), only for AI suggestions
- No Cloudflare account is needed to run locally

### 1. Install

```sh
git clone https://github.com/Zerovant-Labs/scopehinge.git
cd scopehinge
npm ci
```

### 2. Add the AI key (optional)

Create `.dev.vars` in the project root. It is gitignored; never commit it.

```sh
GROQ_API_KEY=your_key_here
AI_ENABLED=true
```

Skip this step to run without AI: Wrangler prints a `Missing required secrets: GROQ_API_KEY` warning, the app starts and every other feature works.

### 3. Run

```sh
npm run dev
```

Open <http://localhost:5173>. This builds the app and serves it with a local Worker, so client links and AI work. Run it again after changing code.

`npm run dev:ui` starts Vite with hot reload, without the `/api` routes.

### 4. Try it

1. Click **Salon website**, then **Review request**.
2. Open **Questions**, edit a question and create a client link.
3. Open that link in a private window and answer.
4. Back in the first window, preview and apply the answer.
5. Open **Brief** and copy it, or use **Check a change**.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Build and run the full app locally |
| `npm run typecheck` | TypeScript checks |
| `npm run lint` | ESLint, no warnings allowed |
| `npm test` | Unit and Worker tests (Vitest) |
| `npm run build` | Type check and production build |
| `npm run test:e2e` | Browser tests (Playwright); build first |
| `npm run report` | Regenerate the Round 2 PDF |
| `npm run report:shots` | Retake report screenshots (needs `npm run dev` running) |
| `npm run deploy` | Build and deploy to Cloudflare |

For the first browser test run, install Chromium with `npx playwright install chromium`.

## Deploy

Pushes to `main` run all checks and can deploy automatically; see [release](docs/release.md#automatic-deployment). To deploy by hand:

```sh
npx wrangler login
npx wrangler secret put GROQ_API_KEY
npm run deploy
```

AI is limited to one successful request per IP every 15 minutes (off on localhost). Anyone who can open the site can use your key, so set a spend limit in Groq. Full checklist: [release](docs/release.md).

## Stack

React 19, TypeScript, Vite, React Router, Tailwind CSS 4, Motion, GSAP, Zod, Cloudflare Workers with Durable Objects, Groq `openai/gpt-oss-20b`.

## Project layout

| Path | Contents |
|---|---|
| `src/core/` | Review engine, pure TypeScript |
| `src/pages/`, `src/ui/` | Screens and components |
| `src/illustrations/`, `src/fx/` | SVG art and animation |
| `worker/` | API: AI proxy, client links, proposals |
| `shared/` | Schemas and limits used by both sides |
| `tests/` | Unit, Worker and browser tests |
| `contracts/escrow/` | Experimental testnet escrow contract, not part of the app flow |

## Privacy

Work stays in the browser tab unless you save it, create a client link or request AI suggestions. AI requests send your text to Groq, so remove sensitive details first.

## Known limits

- Extraction is rule-based English and can miss things. Unmatched text stays visible as unresolved.
- AI suggestions are unverified.
- Client links expire after 72 hours. Anyone holding a link can use it; identity is not verified.
- No accounts, multi-stakeholder review or payments.
- Firefox, Safari and real devices are untested.

## Round 3 plan (not shipped)

1. **Adaptive clarification across stakeholders.** Move from a guest answer and limited follow-ups to assigned reviewers, separate answers, disagreement handling, reassignment and follow-ups for pages, file handover and dates. A designer and client give incompatible page lists. The decision remains unresolved until reconciled, then only dependent questions change.
2. **Acceptance evidence and client-approved changes per requirement.** Move from general criteria, a delivery log and advisory comparison to observable checks grounded in answers, attached delivery evidence, defect versus new-work review, a copyable change recap, exact approval history and reapproval of affected work. Demonstrate an approved three-page site, an extra-page request and a defect. Preserve unaffected checks and show the approved revision.
3. **Milestone approval and recovery on Stellar Testnet.** Extend the experimental contract and off-platform payment baseline to wallet-backed test USDC milestones, independent acceptance, partial release and a defined dispute, timeout and refund path. Demonstrate a two-milestone test in which one releases once and the other remains held until a tested resolution. Require wallet, contract, network, duplicate-action and recovery verification. No real money, mainnet, fraud guarantee or live payment claim. Keep payment functionality optional and outside the Round 2 build.

## More

[Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release](docs/release.md) · [Disclosure](docs/disclosure.md)
