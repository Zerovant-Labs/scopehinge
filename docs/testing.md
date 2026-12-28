# ScopeHinge testing record

Verified on 28 December 2026 using macOS arm64, Node 24.24.0, npm 11.19.0 and Chromium 161.0.8219.4. Browser tests used the production bundle from an isolated source copy with a fresh lockfile install from the committed source archive, application commit `a8c982a`. The production JavaScript entry point was `index-DepxEYTe.js`.

| Gate | Command | Result |
|---|---|---|
| Fresh install | `npm ci --offline --no-audit --no-fund` | 303 packages from the local npm cache. npm printed install-script advisory messages. |
| Types and lint | `npm run typecheck`, `npm run lint` | Passed |
| Engine, portability and Worker | `npm test` | 30 passed over 3 files, including the sweep of 20 original synthetic fixtures and 10 variations. |
| Production bundle | `npm run build` | Passed. Escrow code splits into a lazy chunk. Vite reported a main chunk over 500 kB minified. |
| Browser end to end | `npm run test:e2e -- --workers=2` | 12 passed across 1440×900 desktop and 390×844 mobile-emulated Chromium. |
| Worker preview | `npm run worker:dev -- --local --ip 127.0.0.1 --port 18788` | Four SPA routes returned 200 with CSP. Capability returned disabled and no-store. Unknown API returned JSON 404 and review POST returned 503. |
| Rust format and lint | `cargo fmt --all -- --check`, `cargo clippy --offline --locked --all-targets -- -D warnings` in `contracts/escrow` | Passed |
| Rust contract tests | `cargo test --offline --locked` in `contracts/escrow` | 4 passed |
| Rust WASM | `stellar contract build --locked --manifest-path contracts/escrow/Cargo.toml` using Stellar CLI 30.1.0 | Passed, 13,304 bytes optimized. Plain Cargo WASM build requires the Stellar CLI build system for this SDK. |
| Live testnet and public URL | — | Unverified |

The browser suite covered fresh-input review, all three clipboard outputs, simulated clipboard denial, reduced motion, empty and direct routes, the shared agreement download and fresh-tab import, malformed import, cancellation and manual delivery. Axe reported zero critical or serious violations on the tested review screen. The local Worker journey recorded zero external requests, request bodies or browser errors. The review had no horizontal overflow at 320, 390, 768, 1024 and 1440px. Screenshots are in the [draft deck](ScopeHinge-Round2-Draft.pdf). The one-page A4 brief print sample retained the proposal and excluded the synthetic private note.

Open checks include live Groq consent and retention configuration, signed wallet and recovery paths, physical devices, Firefox and WebKit, comprehensive assistive-technology testing and signed-out public access. The Worker mocks verify status handling and provider timeout. Full browser coverage of stale AI responses and every edit permutation remains open.

## Self-run evaluation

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
