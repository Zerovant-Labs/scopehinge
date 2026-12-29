# ScopeHinge

Evidence-backed project brief review for one freelancer and one client. Paste a request, check every finding against the original, ask the client by link, preview what each answer changes, then send a frozen version for a response.

## Quick start

Use Node 24 LTS. Verified with Node 24.24.0 and npm 11.19.0.

```sh
npm ci
npm run dev

# Release checks
npm run typecheck
npm run lint
npm test
npm run build
npm run test:e2e
```

Start with the editable **Salon website** example or paste a new request. Open the highest-priority question, then go to **Brief & checklist** and try each copy action. **Prepare agreement** opens the wallet-free handoff.

`npm run dev` builds and serves the full app with a local Worker on port 5173. No cloud account is needed. `npm run dev:ui` runs Vite alone, without `/api`. AI enrichment is disabled by default.

## Routes

- `/` - paste a request, open an editable example, import, or resume a saved project.
- `/create` - guided request composer.
- `/review` - original beside findings, quote jump, edit, undo, add missed detail, "Check the original".
- `/questions`, `/clarify` - outgoing questions, client link, reply inbox and change preview.
- `/brief` - editable brief, checklist, copy and print.
- `/agreement`, `/delivery` - frozen versions, client proposal link, delivery records.
- `/respond`, `/proposal` - client pages opened from a link. No owner data or navigation.
- `/demo`, `/privacy`, `/escrow` (research status only).

## Status

- 84 Vitest and 32 Playwright tests pass locally. See [testing](docs/testing.md).
- No deployment or public URL is verified.

## Known limits

- Unsaved by default. Saving on a device or creating a client link stores the project in the browser.
- Client links are bearer links that expire after 72 hours. Identity is not verified.
- Extraction is rule-based English. Unmatched text stays visible as unresolved.
- No accounts, multi-stakeholder review or payments.

See [architecture](docs/architecture.md), [release](docs/release.md) and [disclosure](docs/disclosure.md).
