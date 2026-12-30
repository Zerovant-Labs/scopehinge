# ScopeHinge Disclosures

[Docs index](README.md)

## Participant & authorship

- **Sole participant**: Ayush Verma (`Zerovant-Labs`).

## AI assistance disclosure

- ChatGPT helped with Round 1 research, planning and layout. Gemini helped with planning and interface mockups.
- OpenAI Codex and Anthropic Claude Code did substantial implementation, interface work, testing, documentation and the Round 2 report.
- Ayush Verma chose the problem and scope, set direction, reviewed builds, configured credentials, directs the release and submits the entry.
- Claude Code carried out the 30 December 2026 merge and deployment at that direction. Commit authorship does not mean every line was typed by hand.
- Local development and planning materials (including executor instructions and AI-generated UI reference PNGs) are intentionally excluded from Git tracking via commit `56a3a2c` (`chore: exclude local development and planning materials`), while application code, synthetic test fixtures (`execution/fixtures/review.json`) and documentation remain tracked.
- All UI artwork in the local release (`src/illustrations/`) is original inline SVG code; no mockup PNGs are embedded in the application.

## Dependencies & fonts

- React, React Router, Zod, Lucide React, Motion for React (`motion/react`), GSAP and `@gsap/react` (GSAP standard license), Tailwind CSS (`@tailwindcss/vite`), Vite, Vitest, Playwright, axe-core, Wrangler.
- Locally bundled fonts via Fontsource: DM Sans Variable, Fraunces Variable, DM Mono.
- AI suggestions use Groq (`openai/gpt-oss-20b`) when the user presses Get AI suggestions, without a further consent prompt. See https://console.groq.com/docs/your-data for provider data controls.
- Optional testnet contract targets Soroban (`soroban-sdk`) on Stellar Testnet with Circle's testnet USDC issuer.
