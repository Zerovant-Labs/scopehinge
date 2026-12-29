# ScopeHinge

**What needs to be clear before you quote?** Paste a client request and get an editable brief, a checklist and the questions worth asking, each finding linked to the client's exact words.

Built for solo freelancers and developers. Solo project by Ayush Verma, team Zerovant-Labs.

| Link | URL |
|---|---|
| Live website | _TODO: add live URL_ |
| Demo video | _TODO: add video link_ |
| Presentation | _TODO: add deck link_ |

![Home page](docs/screenshots/home.png)

## What it does

1. **Review.** Sorts the request into confirmed, unclear, missing and excluded, with the source quote for each.
2. **Ask.** Drafts client questions. Send them as a private link; the client answers without an account.
3. **Apply.** Preview what each answer changes before accepting it.
4. **Agree and deliver.** Freeze a proposal version, collect the client's response and record delivery.
5. **Check later requests.** See whether a new message is covered, was excluded or is new work.

AI suggestions (Groq) are an optional button. The review itself is rule-based and runs in the browser.

## Screenshots

| Review | Client questions |
|---|---|
| ![Review](docs/screenshots/review.png) | ![Client questions](docs/screenshots/questions.png) |
| **AI suggestions** | **Brief and checklist** |
| ![AI suggestions](docs/screenshots/ai-suggestions.png) | ![Brief](docs/screenshots/brief.png) |
| **Scope change check** | **Client view on a phone** |
| ![Scope change check](docs/screenshots/change-check.png) | <img src="docs/screenshots/client-mobile.png" alt="Client questions on a phone" width="260"> |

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
| `npm run deploy` | Build and deploy to Cloudflare |

For the first browser test run, install Chromium with `npx playwright install chromium`.

## Deploy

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
- No deployment is verified yet. Firefox, Safari and real devices are untested.

## More

[Architecture](docs/architecture.md) · [Testing](docs/testing.md) · [Release](docs/release.md) · [Disclosure](docs/disclosure.md)
