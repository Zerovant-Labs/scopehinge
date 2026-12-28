# ScopeHinge | Owner setup and executor runbook

This folder contains planning inputs. Put its parent directory contents in the target repository. Start the agent in that root. Keep all execution files outside public assets. The kit is not an npm application until the executor completes M00.

## Owner checklist

| When | Need | Who handles it |
|---|---|---|
| Start | Writable target folder, Git, Node 24 LTS with npm, dependency downloads | Agent can verify and bootstrap using available tools. No database, no key. |
| Browser QA | Playwright browsers, local browser dependencies | Agent installs where authorised. |
| Public submission | GitHub repository, authorised publisher, Cloudflare account, signed-out access to app, source and PDF | Owner provides access via normal secure login. A workers.dev URL is sufficient. Custom domain optional. |
| Groq | Only for opt-in extraction. Groq API key and working rate limit, account usage caps where available | Owner configures secrets locally or on Cloudflare. No Gemini or OpenAI key. |
| Stellar | Only for live tests. Rust, Stellar CLI, separate test client, developer and resolver accounts, wallet, test XLM and test USDC, successful deploy | User-controlled wallets sign test actions. The executor can write and test the adapter without access to private keys. |
| Feedback | Optional participants and unseen synthetic requests | Record only real observations. |

Do not provision PostgreSQL, Supabase, Neon, Firebase, Redis, R2, D1, email, OAuth, paid RPC, analytics, database migrations or custom DNS for this round. Cloudflare hosting is selected, not required for local development. If deployment credentials are unavailable, produce dist and a verified handoff. Never block the local build on them.

## Initial setup

The following commands assume a new repository. In an existing application merge only the needed dependencies and scripts. Never run scaffold over the handoff. Check node --version, npm --version and git status first. Use npm create vite@latest in a disposable sibling folder with --template react-ts. Copy the app files into the real root and set package name scopehinge. Follow current compatibility warnings. Capture the installed versions. Use these dependency groups.

```sh
npm install --save-exact react-router zod lucide-react motion @fontsource-variable/dm-sans @fontsource-variable/fraunces @fontsource/dm-mono
npm install --save-dev --save-exact tailwindcss @tailwindcss/vite vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom @playwright/test @axe-core/playwright wrangler
npx playwright install chromium firefox webkit
```

Use installed React Router declarative imports from react-router, Motion imports from motion/react and Fontsource imports that actually exist. Native browser controls first. Use direct Worker fetch for Groq. No AI SDK required. Install @stellar/stellar-sdk and @stellar/freighter-api only for the optional settlement adapter. Avoid a browser bundle importing Node-only SDK modules.

## Hosting

Create wrangler.jsonc. Set name scopehinge or a unique owner-authorised alternative, main worker/index.ts and a valid compatibility date supported by installed Wrangler and the account. Set workers_dev true. For a new unconfigured project choose 2025-09-01 as the compatibility baseline. Do not set a future date. Use assets.directory ./dist, assets.binding ASSETS, assets.not_found_handling single-page-application and assets.run_worker_first ["/api/*"]. Route /api/* in the Worker. Other requests use env.ASSETS.fetch. Return no-store JSON for every API response. Keep dist limited to public app assets. Generate type definitions via npx wrangler types and typecheck Worker separately.

Local app-only Vite may return index.html at /api/capabilities. Check content type and JSON shape. Default to aiEnabled=false on anything unexpected. Test Worker mode after npm run build using npx wrangler dev. Include static response headers via public/_headers for no-referrer, nosniff and appropriate CSP. Disallow framing. Bundle fonts, artwork and styles locally. Test production CSP with Motion, print, wallet and clipboard. Do not cache client records or model responses.

Only on an authorised Cloudflare account, npx wrangler login then npx wrangler whoami, verify target account and project before npm run deploy. For CI, use narrowly scoped Cloudflare credentials in the deployment secret store. No CI or API token needed for local development. No public repository mutation unless authorised. Validate the actual URL returned by deployment. Record it and the corresponding commit in docs/release.md.

## Optional Groq

Groq is a recommendation for the optional second pass, not a required purchase. Confirm model availability and retention terms at execution. If unavailable, remain local rather than substituting providers.

| Name | Where | Value and rules |
|---|---|---|
| AI_ENABLED | Worker var or local .dev.vars | "false" by default. Change to "true" only when the provider and rate protection are ready. |
| GROQ_MODEL | Worker var or local .dev.vars | openai/gpt-oss-20b. Unsupported value disables AI until reviewed. |
| GROQ_API_KEY | Worker secret or local .dev.vars | Owner supplies privately. Never VITE_ or a public repo file. |
| AI_LIMITER | Wrangler ratelimits binding | Use an unused numeric namespace_id for this application and simple limit 5, period 60. Reject excess calls with 429. |
| VITE_ESCROW_ENABLED | Public Vite build flag | "false" by default. Requires rebuild. Enable only for verified testnet release. |
| VITE_ESCROW_CONTRACT_ID | Public Vite build configuration | Real deployed and verified C-address. Empty disables live escrow. Never a wallet seed. |

Secrets and Vite build variables have different lifecycles. Configure .dev.vars for local Wrangler and .env.local for the two public build variables if needed. Before creating them ignore .dev.vars, .dev.vars.*, .env, .env.*, .wrangler/, local key files, raw exports and temporary test artifacts. Track only deliberately safe examples. Do not log secret values or copy them into prompts. Missing credentials should be reported by variable name only.

For a configured deployment use npx wrangler secret put GROQ_API_KEY in an authorised terminal. The command can deploy an updated Worker immediately. Verify the target first. Keep AI_ENABLED false until smoke tests pass. The worker validates the request Origin matches its own origin, rejects oversized payloads and checks the limiter before the only outbound request. Do not treat origin checks or location-based limits as cost guarantees. Add provider-side usage controls where available and leave the endpoint off if budget protection is insufficient. No content in logs. Groq documents limited retention exceptions, so never promise zero retention without a verified account configuration.

Verify local-only on a clean browser by inspecting outgoing requests. With AI off, no project content should leave the device. For a synthetic consented test, verify one same-origin POST and no client-side secret. Confirm failure and stale result paths independently.

## Official references to consult before implementation

- [Node releases](https://nodejs.org/en/about/previous-releases), [Vite](https://vite.dev/guide/), [Tailwind Vite plugin](https://tailwindcss.com/docs/installation/using-vite), [React state](https://react.dev/learn/choosing-the-state-structure), [React Router](https://reactrouter.com/start/declarative/installation)
- [SVG motion](https://motion.dev/docs/react-svg-animation), [reduced motion](https://motion.dev/docs/react-accessibility), [W3C quote selectors](https://www.w3.org/TR/annotation-model/#text-quote-selector), [Clipboard](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText), [print CSS](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Printing)
- [Vitest](https://vitest.dev/guide/), [Playwright](https://playwright.dev/docs/intro), [Zod](https://zod.dev/basics)
- [Cloudflare Worker assets](https://developers.cloudflare.com/workers/static-assets/), [SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/), [secrets](https://developers.cloudflare.com/workers/configuration/secrets/), [rate limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- [Groq keys](https://console.groq.com/keys), [structured outputs](https://console.groq.com/docs/structured-outputs), [data controls](https://console.groq.com/docs/your-data)
- [Stellar environment](https://developers.stellar.org/docs/build/smart-contracts/getting-started/setup), [authorisation](https://developers.stellar.org/docs/learn/fundamentals/contract-development/authorization), [testnet deploy](https://developers.stellar.org/docs/build/smart-contracts/getting-started/deploy-to-testnet), [RPC](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction), [Freighter](https://github.com/stellar/freighter-developer-docs), [Circle addresses](https://developers.circle.com/stablecoins/usdc-contract-addresses)
