# ScopeHinge testing record

[Docs index](README.md)

Verified on 30 December 2026 from a clean clone using macOS arm64, Node 24.24.0 and Chromium, on branch `feat/judge-ready`. All inputs are synthetic.

| Gate | Command | Result |
|---|---|---|
| Fresh install | `npm ci` | Passed |
| Types and lint | `npm run typecheck`, `npm run lint` | Passed |
| Engine, answers, projects and Worker | `npm test` | 89 passed over 9 files |
| Production bundle | `npm run build` | Passed. Main chunk 779 kB (248 kB gzip), over Vite's 500 kB warning |
| Browser end to end | `npm run test:e2e -- --workers=2` | 36 passed, desktop and mobile-emulated Chromium, against a local `wrangler dev` |
| Deploy dry run | `npx wrangler deploy --dry-run` | Passed. Nothing deployed |
| Rust contract | `cargo test` in `contracts/escrow` | 4 passed |

## Live site (30 December 2026)

Against <https://scopehinge.av555v5.workers.dev> with sample data: `/`, `/review`, `/brief` and `/privacy` returned 200, unknown `/api` paths returned JSON 404 (one Cloudflare 1042 in the first seconds after deploy), and one Chromium run completed review, AI suggestions, client link, phone-sized answer and brief with no page errors. The AI cooldown was active afterwards.

## Partial coverage

- Privacy sentinels are asserted on the proposal allowlist, not swept across copy, print and network together.
- First-response-wins is proven by a unit fake and one manual local smoke with six concurrent submits.
- Switching projects during a slow request, and print matching the selected draft, are not asserted.
- Firefox, WebKit, physical devices and screen readers are untested. One live Groq call with synthetic text returned 200 in 1.4 s on 29 December 2026.

## Self-run evaluation (28 December 2026, earlier build)

Ten original English requests and five paired variations were reserved outside the development fixture sweep. The first pass on the frozen candidate (`index-absIJpyW.js`) counted 32/33 explicit requirements retained, 1/33 unsupported confirmed classifications and 34/34 quote spans at the correct UTF-16 offsets. The missed requirement and unsupported classification were the same error. Online checkout was labelled as online payments. The follow-up regression corrected that classification. The reread of the same set is regression evidence. No volunteer or independent evaluator took part, and time to useful response was unmeasured.

| Family | Original | Variation |
|---|---|---|
| A | Create a landing page for the neighborhood repair cafe. We will provide the timetable. | You will provide the timetable. |
| B | Edit four training clips. Deliver vertical and square exports for every clip. No captions. | Remove “for every clip”. |
| C | Build a website for the planetarium. At most four pages. | Exactly four pages. |
| D | Design two logo concepts. Send the selected logo in PNG and SVG. | Send the selected logo in PNG only. |
| E | Add a cart to the farm shop. No online checkout at launch. | Add online checkout at launch. |
| F | Proofread six pages of the archive report. Do not rewrite the text. | |
| G | Create a website for a climbing gym with online booking. We will supply opening hours. | |
| H | Edit two clips. Rough cut by 14 August. We will provide footage. | |
| I | Prepare a logo for the cycling club. Maybe animate it later. | |
| J | Build a website for the volunteer library. Budget up to ₹42,000 if approved. | |

Each explicit task, owner assignment, milestone, constraint or exclusion counted once. Proposed work and derived quantities were outside explicit recall. The B input preserves the wording “four training clips” in its task but does not derive a clip-format total for that compound noun. This remains a rule-coverage limit.
