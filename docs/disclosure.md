# ScopeHinge Disclosures

[Docs index](README.md)

## Participant & authorship

- **Sole participant**: Ayush Verma (`Zerovant-Labs`).

## AI assistance disclosure

- Gemini assisted with the initial plan, specification and reference mockups. OpenAI Codex continued implementation, regression testing, browser verification and the submission draft. Anthropic Claude Code implemented the follow-up round (extraction fixes, saved projects, client links, proposal handoff, motion and illustrations, tests and documentation). Ayush Verma supplied the product direction and remains the sole participant.
- Local development and planning materials (including executor instructions and AI-generated UI reference PNGs) are intentionally excluded from Git tracking via commit `56a3a2c` (`chore: exclude local development and planning materials`), while application code, synthetic test fixtures (`execution/fixtures/review.json`) and documentation remain tracked.
- All UI artwork in the local release (`src/illustrations/`) is original inline SVG code; no mockup PNGs are embedded in the application.

## Dependencies & fonts

- React, React Router, Zod, Lucide React, Motion for React (`motion/react`), GSAP and `@gsap/react` (GSAP standard license), Tailwind CSS (`@tailwindcss/vite`), Vite, Vitest, Playwright, axe-core, Wrangler.
- Locally bundled fonts via Fontsource: DM Sans Variable, Fraunces Variable, DM Mono.
- AI suggestions use Groq (`openai/gpt-oss-20b`) when the user presses Get AI suggestions, without a further consent prompt. See https://console.groq.com/docs/your-data for provider data controls.
- Optional testnet contract targets Soroban (`soroban-sdk`) on Stellar Testnet with Circle's testnet USDC issuer.
