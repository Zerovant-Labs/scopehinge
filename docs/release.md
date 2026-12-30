# ScopeHinge Round 2 release

[Docs index](README.md)

| Item | Status |
|---|---|
| Participant | Ayush Verma · Zerovant-Labs · Solo |
| Source | [Zerovant-Labs/scopehinge](https://github.com/Zerovant-Labs/scopehinge), public |
| Live website | <https://scopehinge.av555v5.workers.dev>, deployed 30 December 2026, Cloudflare version `cd847064` |
| Release | Application commit `c702d27`, deployed from `main` at `e6cc95f` by [run 52721045561](https://github.com/Zerovant-Labs/scopehinge/actions/runs/52721045561) |
| Local app | `npm run dev` |
| Report | [ScopeHinge-Round2.pdf](ScopeHinge-Round2.pdf), built with `npm run report` |

## Automatic deployment

`.github/workflows/deploy.yml` runs lint, tests, build and browser tests on every push to `main`, then deploys if the repository variable `DEPLOY_ENABLED` is `true`. One-time setup:

1. `npx wrangler login`
2. `npx wrangler secret put GROQ_API_KEY` and accept creating the `scopehinge` Worker.
3. Create a Cloudflare API token from the "Edit Cloudflare Workers" template.
4. `gh secret set CLOUDFLARE_API_TOKEN` and `gh secret set CLOUDFLARE_ACCOUNT_ID`, pasting each value at the prompt.
5. `gh variable set DEPLOY_ENABLED --body true`, then `gh workflow run deploy.yml`.

Set `DEPLOY_ENABLED` to `false` to pause deployment.

## Manual release checklist

1. On a clean tree run `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run test:e2e`.
2. Run `npx wrangler deploy --dry-run`. Expect `ROOMS`, `ROOM_LIMITER`, `AI_LIMITER` and `ASSETS`.
3. Push `main`. **This deploys automatically.**
4. The Groq key is a Worker secret (`npx wrangler secret put GROQ_API_KEY`). Never commit it. One successful AI request per IP every 15 minutes (off on localhost), so set a spend limit in Groq.
5. Check the client-link flow on the live site, then close the test links.
6. Submit the form once, using [round2-submission.md](round2-submission.md).
7. Rollback: `npx wrangler rollback`. Keep the `QuestionRoom` class and migration history.

## Round 3 commitments

1. **Adaptive clarification across stakeholders.** Move from a guest answer and limited follow-ups to assigned reviewers, separate answers, disagreement handling, reassignment and follow-ups for pages, file handover and dates. A designer and client give incompatible page lists. The decision remains unresolved until reconciled, then only dependent questions change.
2. **Acceptance evidence and client-approved changes per requirement.** Move from general criteria, a delivery log and advisory comparison to observable checks grounded in answers, attached delivery evidence, defect versus new-work review, a copyable change recap, exact approval history and reapproval of affected work. Demonstrate an approved three-page site, an extra-page request and a defect. Preserve unaffected checks and show the approved revision.
3. **Milestone approval and recovery on Stellar Testnet.** Extend the experimental contract and off-platform payment baseline to wallet-backed test USDC milestones, independent acceptance, partial release and a defined dispute, timeout and refund path. Demonstrate a two-milestone test in which one releases once and the other remains held until a tested resolution. Require wallet, contract, network, duplicate-action and recovery verification. No real money, mainnet, fraud guarantee or live payment claim. Keep payment functionality optional and outside the Round 2 build.
