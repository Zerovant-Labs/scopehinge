# ScopeHinge | Launch on your Mac

The archive contains a single top-level scopehinge directory. Use this archive instead of the earlier handoff. Extract once inside ~/Developer, then start Gemini in ~/Developer/scopehinge, the same directory as AGENTS.md and GEMINI.md. Do not nest it inside another repository. For an existing project compare before merging. Never unzip over active work.

Check node --version (Node 24 LTS recommended), git --version, gh auth status --hostname github.com, gh api user --jq .login and gemini --version. If needed install the CLI using npm install -g @google/gemini-cli. Run gh auth login --hostname github.com only if the existing login needs repair. GitHub organisation rules must allow repository creation. Start gemini interactively. Trust only the inspected project folder. Approve the appropriate local Git, GitHub and build commands when requested. Do not paste credentials or use blanket approval mode.

## Paste into Gemini

> Execute ScopeHinge Round 2 now. Read AGENTS.md from disk through the end marker, PROGRESS.md and execution/GITHUB.md. Use my existing gh login to create or safely reuse the private Zerovant-Labs/scopehinge repository, then inspect execution/references/00-final-review.png and the other three UI references. Follow the repository protocol. Commit the planning handoff, then implement M00 through M11. Run node execution/step.mjs for each current ID, run real tests, fix failures, update progress and commit and push each verified milestone. Keep going until complete. If optional credentials are missing continue locally. Do not make it public, sign wallet transactions for me, deploy publicly or submit the event form.

## Reopen after interruption

In the same project folder run gemini and give it the same prompt. The agent should inspect the active branch, GitHub target, prior tests and tracker before resuming. Do not unzip again.

## What should be present

- AGENTS.md, GEMINI.md, PROGRESS.md, START-HERE.md and .gitignore in the project root.
- execution/GITHUB.md, SETUP.md and SETTLEMENT.md as runbooks.
- execution/github.mjs for scoped repository operations. execution/step.mjs reads milestone instructions.
- execution/references/00-final-review.png is the main visual target. The other three images explain its components. These are AI-generated mockups.
- execution/fixtures/review.json contains 30 synthetic developer cases.

Gemini creates package.json, src/, worker/, tests/, docs/ and other application files here. Do not run npm install in the project before the agent creates the manifest. No separate Gemini copy of the folder is needed. Keep the GitHub repository private during development. Arrange judge access before submission.
