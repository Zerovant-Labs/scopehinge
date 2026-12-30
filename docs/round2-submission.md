# Round 2 form answers

[Docs index](README.md)

## Working project link

<https://scopehinge.av555v5.workers.dev/>

## Source repository

<https://github.com/Zerovant-Labs/scopehinge>

## Updated PDF

<https://github.com/Zerovant-Labs/scopehinge/blob/main/docs/ScopeHinge-Round2.pdf>

Direct download: <https://github.com/Zerovant-Labs/scopehinge/raw/main/docs/ScopeHinge-Round2.pdf>

## Completed features

- Review of a pasted client request: confirmed, unclear, missing and excluded items with exact source quotes
- Editable brief and builder checklist with copy, download and print
- Prioritised client questions, sent as expiring anonymous links
- Preview, apply and reopen client answers
- Versioned proposal with the client's response, and a delivery log
- Advisory comparison of a later request with the approved scope
- Guided project creation, local save and private backup
- Optional AI suggestions

## Technology and implementation

React 19, TypeScript, Vite, React Router, Tailwind CSS 4, Motion, GSAP, Zod. A deterministic English rule engine runs in the browser. A Cloudflare Worker with SQLite Durable Objects holds expiring client links.

## APIs, models, datasets, libraries, templates, services

- AI: Groq API, `openai/gpt-oss-20b`, optional and on a button press
- Services: Cloudflare Workers and Durable Objects, GitHub Actions
- Libraries: listed above, plus Lucide icons and DM Sans, Fraunces and DM Mono fonts
- Data: hand-written synthetic test fixtures only. No dataset or model training
- Templates: none purchased; original inline SVG art
- Experimental: a Soroban contract for Stellar Testnet, not part of any workflow

## Changes from Round 1

Delivered the planned local review, labels, quotes, exclusions, questions and copy. Changed the optional AI provider from Gemini to Groq and hosting from Pages with a Function to a Worker with Durable Objects. Added client question links, proposals, local saving and a later-request check. The planned 30-request dataset and volunteer study were not done.

## Testing and feedback

132 unit and Worker tests, 56 browser cases (desktop and mobile emulation) and 4 contract tests passed on commit `c702d27`, 30 December 2026. On the public site 50 review checks and 112 client-link checks passed. No independent user testing was available.

## Contribution statement

Ayush Verma is the sole participant and team leader of Zerovant-Labs: problem choice, scope, direction, build review, credentials, release direction and submission. ChatGPT and Gemini helped with planning and mockups. OpenAI Codex and Anthropic Claude Code did substantial implementation, testing and documentation.

## Three Round 3 improvements

1. **Adaptive clarification across stakeholders.** Move from a guest answer and limited follow-ups to assigned reviewers, separate answers, disagreement handling, reassignment and follow-ups for pages, file handover and dates. A designer and client give incompatible page lists. The decision remains unresolved until reconciled, then only dependent questions change.
2. **Acceptance evidence and client-approved changes per requirement.** Move from general criteria, a delivery log and advisory comparison to observable checks grounded in answers, attached delivery evidence, defect versus new-work review, a copyable change recap, exact approval history and reapproval of affected work. Demonstrate an approved three-page site, an extra-page request and a defect. Preserve unaffected checks and show the approved revision.
3. **Milestone approval and recovery on Stellar Testnet.** Extend the experimental contract and off-platform payment baseline to wallet-backed test USDC milestones, independent acceptance, partial release and a defined dispute, timeout and refund path. Demonstrate a two-milestone test in which one releases once and the other remains held until a tested resolution. Require wallet, contract, network, duplicate-action and recovery verification. No real money, mainnet, fraud guarantee or live payment claim. Keep payment functionality optional and outside the Round 2 build.
