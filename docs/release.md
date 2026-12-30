# ScopeHinge Round 2 release

[Docs index](README.md)

| Item | Status |
|---|---|
| Participant | Ayush Verma · Zerovant-Labs · Solo |
| Source | [Zerovant-Labs/scopehinge](https://github.com/Zerovant-Labs/scopehinge), private, branch `feat/judge-ready` |
| Live website | <https://scopehinge.av555v5.workers.dev> |
| Local app | `npm run dev` |
| Submission deck | [Round 2 draft](ScopeHinge-Round2-Draft.pdf), rebuilt 30 December 2026. Stays a draft until public links are verified |
| Public app, source and PDF | App verified on 30 December 2026. Signed-out access to source and PDF is not: the repository is private |

## Automatic deployment

`.github/workflows/deploy.yml` runs lint, tests, build and browser tests on every push to `main`, then deploys if the repository variable `DEPLOY_ENABLED` is `true`. One-time setup:

1. `npx wrangler login`
2. `npx wrangler secret put GROQ_API_KEY` and accept creating the `scopehinge` Worker.
3. Create a Cloudflare API token from the "Edit Cloudflare Workers" template.
4. `gh secret set CLOUDFLARE_API_TOKEN` and `gh secret set CLOUDFLARE_ACCOUNT_ID`, pasting each value at the prompt.
5. `gh variable set DEPLOY_ENABLED --body true`, then `gh workflow run deploy.yml`.

Set `DEPLOY_ENABLED` to `false` to pause deployment.

## Manual release checklist

1. Check out `feat/judge-ready` with a clean tree.
2. Run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
3. Run `npx wrangler deploy --dry-run`. Expect `ROOMS`, `ROOM_LIMITER`, `AI_LIMITER` and `ASSETS`.
4. Set the Groq key as a Worker secret with `npx wrangler secret put GROQ_API_KEY`. `AI_ENABLED` is already `true` in `wrangler.jsonc`. Never commit the key. Anyone who can open the site can use it, limited to one successful AI request per IP every 15 minutes (off on localhost), so set a spend limit in Groq.
5. Deploy assets and Worker together with `npm run deploy`. The first deploy applies the Durable Object migration.
6. In a private window on two devices: paste a request, create a client link, answer it, apply the answer, send a proposal.
7. Close a link and confirm the client page stops working.
8. Check source and PDF access while signed out.
9. Rollback: `npx wrangler rollback`. Keep the `QuestionRoom` class and migration history.

## Round 3 commitments

1. Multiple named stakeholders, independent answers, conflict reconciliation and reviewer reassignment.
2. Requirement-level acceptance evidence, defect versus scope-change review and approved change history across revisions.
3. Independent milestone approvals, partial release and recovery on Stellar Testnet, only after end-to-end wallet, contract, dispute and timeout tests.
