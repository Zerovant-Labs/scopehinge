# ScopeHinge testing record

[Docs index](README.md)

Verified on 30 December 2026 from a clean clone of application commit `c702d27` on macOS 27.3 (arm64), Node 24.24.0, npm 11.19.0, Playwright 1.66.1 with Chromium. All inputs are synthetic.

| Gate | Command | Result |
|---|---|---|
| Fresh install | `npm ci` | Passed |
| Types and lint | `npm run typecheck`, `npm run lint` | Passed |
| Engine, answers, projects and Worker | `npm test` | 132 passed over 12 files |
| Production bundle | `npm run build` | Passed. Main chunk 752 kB (244 kB gzip), over Vite's 500 kB warning |
| Browser end to end | `npm run test:e2e -- --workers=2` | 56 passed, desktop and mobile-emulated Chromium, against a local `wrangler dev` |
| Deploy dry run | `npx wrangler deploy --dry-run` | Passed. Nothing deployed by this command |
| Rust contract | `cargo test` in `contracts/escrow` | 4 passed |

Earlier baseline at `e38631c`: 89 unit and Worker tests, 36 browser cases. Browser cases run in two emulated profiles; they are not two people.

## Regressions fixed in this round

| Reproduce with | Before | After |
|---|---|---|
| Approve 3 blog posts, then check "Make it 9 blog posts" | Already agreed | Increased |
| "Visitors can join the newsletter" | Login recorded | Newsletter subscription |
| "Teachers can upload files and students can download them" | Actions lost | Both role actions kept |
| Guest answers "Ask me tomorrow" to the page question | Accepted as page names | Question stays open |
| Edit "12" to "10" in the brief, then open Agreement | Draft could be replaced silently | Difference shown, freezing waits for a choice |
| Approve a bakery site with page names, open the guest proposal | No page names or budget | Pages, exclusions and budget mention shown |
| AI reply for another revision | Accepted | Rejected |
| "Budget up to ₹25,000 if approved", open the guest proposal | "if approved" dropped | Condition kept |
| Same request, copy the brief | "if approved" dropped | Condition kept |
| Filled acceptance criteria, then create a proposal | Also listed as "To be confirmed" | Listed once |
| Approve a scope with open items | Ready to start: Ready | Open, with the item named |
| "Make it 6 pages, budget $900" after approval | No amount recorded before | Page count and budget compared |

Tests: `tests/core/` (`integration`, `snapshot`, `changes`, `extraction`, `answers`) and `tests/e2e/`.

## Live site (30 December 2026)

Commit `e6cc95f` (application code `c702d27`) deployed through [GitHub Actions run 52721045561](https://github.com/Zerovant-Labs/scopehinge/actions/runs/52721045561), Cloudflare version `cd847064`. The site served bundle `index-DQvXaVCa.js`, the same name as the tested local build.

Against <https://scopehinge.av555v5.workers.dev> with fictional data, desktop and 390 px emulation:

- 50 review and brief checks and 112 client-link checks passed (scripted journeys, not part of the repository). Created links were closed.
- `/`, `/review`, `/brief`, `/privacy` and `/api/capabilities` returned 200; an unknown `/api` path returned JSON 404.
- One AI request with synthetic text returned 200 with suggestions.
- One script check first failed because it did not wait for a lazy-loaded page. The wait was fixed and the run repeated.

## Not covered

- Privacy sentinels are checked on proposals and guest traffic, not swept across copy, print and network together.
- First-response-wins is proven by a unit fake and one manual local run with six concurrent submits.
- Switching projects during a slow request, and print matching the selected draft, are not asserted.
- Firefox, WebKit, physical devices and screen readers are untested.
- 72-hour link expiry is covered by a Worker test, not run in a browser.
- No independent evaluator, interview or user study.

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
