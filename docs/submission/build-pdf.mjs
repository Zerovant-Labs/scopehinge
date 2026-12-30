import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = fileURLToPath(new URL('../../', import.meta.url))
const data = (file, type) => `data:${type};base64,${readFileSync(root + file).toString('base64')}`
const font = (family, file, weight) =>
  `@font-face{font-family:'${family}';font-weight:${weight};src:url(${data(`node_modules/${file}`, 'font/woff2')}) format('woff2')}`

const TESTED = 'c702d27'
const LIVE = 'https://scopehinge.av555v5.workers.dev/'
const SOURCE = 'https://github.com/Zerovant-Labs/scopehinge'
const LIVE_NOTE = `On 30 December 2026 the public site served the earlier build e38631c. The corrections in this report are in commit ${TESTED} and are not live until it is deployed.`

const fig = (name, caption, height) =>
  `<figure><img src="${data(`docs/submission/img/${name}.png`, 'image/png')}"${height ? ` style="max-height:${height}"` : ''}><figcaption>${caption}</figcaption></figure>`
const table = (head, rows, cls = '') =>
  `<table class="${cls}"><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`
const card = (title, body) => `<div class="card"><h3>${title}</h3>${body}</div>`
const list = (items, tag = 'ul') => `<${tag}>${items.map((i) => `<li>${i}</li>`).join('')}</${tag}>`
const grid = (cols, items) => `<div class="grid" style="grid-template-columns:${cols}">${items.join('')}</div>`
const tag = (kind, text) => `<span class="tag ${kind}">${text}</span>`

const pages = [
  ['Cover and access', `
    <p class="eyebrow">HackTheFuture Hackathon · Round 2 — The Build</p>
    <h1 class="cover">ScopeHinge</h1>
    <p class="lead">BriefReady — Project Brief Review</p>
    <p class="lead">I built ScopeHinge to turn one client message into a brief, a checklist and questions, with every confirmed line linked to the client's own words.</p>
    ${table(['', ''], [
      ['Participant', 'Ayush Verma, solo participant and team leader'],
      ['Team', 'Zerovant-Labs'],
      ['Report date', '30 December 2026'],
      ['Tested application commit', TESTED],
      ['Live website', `<a href="${LIVE}">${LIVE}</a>`],
      ['Source repository', `<a href="${SOURCE}">${SOURCE}</a>`],
    ], 'facts')}
    <p class="note">${LIVE_NOTE}</p>
    ${fig('review', 'Review of a fictional bakery request (tested commit, local run)', '95mm')}`],

  ['Problem, users and brief', `
    <p>Solo freelancers and developers often quote from a short message. Vague words, missing choices and exclusions get lost, and the disagreement appears after work starts. The intended benefit is a faster, safer first reply. I have not measured that benefit.</p>
    <p class="quote">“Build a modern website for our bakery. We will supply photos. No payments. Budget up to ₹40,000 if approved. Launch ASAP.” <small>Illustrative request.</small></p>
    ${table(['Result', 'What ScopeHinge records', 'Source words'], [
      [tag('ok', 'Confirmed'), 'Website build (builder work)', '“a modern website”'],
      [tag('ok', 'Confirmed'), 'Client supplies photos', '“We will supply photos”'],
      [tag('no', 'Excluded'), 'Payments', '“No payments”'],
      [tag('ok', 'Confirmed'), 'Conditional budget ceiling, not an agreed fee', '“Budget up to ₹40,000” (“if approved”)'],
      [tag('warn', 'Unclear'), 'Style preference', '“modern”'],
      [tag('warn', 'Unclear'), 'Timing, no date settled', '“ASAP”'],
      [tag('miss', 'Missing'), 'Launch page list, page text owner, acceptance criteria', 'No quote. Shown as To be confirmed'],
    ])}
    ${grid('1fr 1fr', [
      card('Checklist (confirmed builder work only)', '<p>[ ] Website build</p>'),
      card('Prioritised client message', list(['Which pages or sections should be included at launch?', 'Who will write the page text, and when will it be ready?', 'What target launch or delivery date are you aiming for?'], 'ol')),
    ])}
    ${fig('brief', 'Editable brief and checklist', '88mm')}`],

  ['What works today', `
    <p><b>Short judge path, no account:</b> paste a request → Review request → select a finding to see its quote → edit on Review → Brief → Copy brief.</p>
    <p><b>Client path:</b> Questions → create a link → client answers → preview the change → apply → freeze a proposal → client responds → record delivery.</p>
    ${grid('1.55fr .75fr', [fig('questions', '1. Questions and the client link'), fig('guest-answer', '2. Client answers on a phone', '68mm')])}
    ${grid('1fr 1fr', [fig('apply', '3. Preview before anything changes', '60mm'), fig('proposal', '4. What the client is asked to approve', '60mm')])}
    ${grid('1fr 1fr', [fig('agreement', '5. Approval and readiness', '56mm'), fig('delivery', '6. Delivery log against the approved version', '56mm')])}`],

  ['Completed feature list', `
    ${table(['Feature', 'Status'], [
      ['Review with exact quotes, confirmed, unclear, missing and excluded', 'Local and deployed'],
      ['Original-text coverage and adding a missed detail', 'Local and deployed'],
      ['Editable brief, builder checklist, copy with fallback, download and print', 'Local and deployed; stale-draft blocking is local only'],
      ['Guided project creation, save and resume in the browser, private backup', 'Local and deployed'],
      ['Booking clarification and prioritised client message', 'Local and deployed; approval handling corrected locally'],
      ['Expiring guest question links, answer preview, apply and reopen', 'Local and deployed; evasive-reply checks local only'],
      ['Versioned proposal and guest response', 'Local and deployed; full snapshot and approval rules local only'],
      ['Delivery attempt log', 'Local and deployed'],
      ['Later-request comparison (advisory)', 'Local and deployed; quantity, money and date rules local only'],
      ['AI suggestions through Groq', 'Optional; needs a server key'],
      ['Soroban escrow contract on Stellar Testnet', 'Experimental research; not part of any workflow'],
    ])}
    <p class="note">“Deployed” means present in build e38631c on the public site. “Local” means verified in commit ${TESTED} on my machine. There is no funded escrow, verified client identity or legally binding signature.</p>`],

  ['Evidence of correctness', `
    <p>Same fictional steps run on the old build (e38631c) and the tested build. The client answered “Home, Menu and Contact”, approved, then asked for “5 pages and online payments”.</p>
    ${grid('1fr 1fr', [fig('before-proposal', 'Before: no page names, no budget, “Launch ASAP” listed as a deliverable', '70mm'), fig('proposal', 'After: pages, payment exclusion and budget mention travel to the client', '70mm')])}
    ${grid('1fr 1fr', [fig('before-change', 'Before: the new message, payments included, listed as already covered', '66mm'), fig('change', 'After: increase and excluded work shown with old and new wording', '66mm')])}
    ${table(['Reproduced defect', 'Now'], [
      ['Approved 3 blog posts → 9 reported as agreed', 'Increased'],
      ['“Newsletter signup” recorded as Login', 'Newsletter subscription'],
      ['Teacher upload and student download lost', 'Both role actions kept'],
      ['“Ask me tomorrow” accepted as page names', 'Question stays open'],
      ['Brief edited 12 → 10 could be silently replaced', 'Difference shown; freezing waits for a choice'],
      ['AI reply for an old revision accepted', 'Rejected'],
      ['Budget lost “if approved” (found in my final check)', 'Condition kept'],
      ['“Ready to start” with open items in the approved scope (same)', 'Blocked with the item named'],
      ['Copied brief lost “if approved” (same)', 'Condition kept'],
    ])}`],

  ['Architecture and technical decisions', `
    <div class="flow">${['Request text', 'Browser rules and source spans', 'Reviewed records', 'Brief, checklist, questions, snapshot', 'Optional Worker and Durable Object room', 'Client response', 'Human review'].map((s) => `<span>${s}</span>`).join('<i>→</i>')}</div>
    ${table(['Area', 'Decision'], [
      ['Browser', 'React 19.3.1, TypeScript 6.0.3, Vite 8.4.6, React Router 8.5.5, Tailwind CSS 4.3.5, Motion 15.0.3, GSAP 3.15.1, Lucide 1.96.0, Zod 4.6.7'],
      ['Review engine', 'Deterministic TypeScript rules in the browser; quotes stored as exact offsets. English only'],
      ['Server', 'Cloudflare Worker (Wrangler 4.177.0) with static assets and SQLite-backed Durable Objects for links and proposals'],
      ['Storage and expiry', 'Tab memory by default; browser storage only when saved, unencrypted. Links expire after 72 hours, take one response and can be closed'],
      ['Validation', 'Strict Zod schemas and size limits on both sides; oversized content blocks sharing instead of being cut'],
      ['Runtime AI', 'Optional Groq openai/gpt-oss-20b on a button press. Sends the request text, confirmed and excluded labels and open questions. A notice says so before the press. No key still gives the full review'],
      ['Human oversight', 'Nothing applies without preview; AI output stays a suggestion; comparison is advisory'],
      ['Privacy', 'Clients receive an allowlist of approved wording. Private notes, raw messages, full replies and link keys stay local'],
      ['Security', 'Separate owner and guest tokens, per-IP rate limits, same-origin checks, strict 404 on unknown API routes. The AI key is a Worker secret and never reaches the browser'],
      ['Accessibility', 'Keyboard navigation, labelled controls, reduced motion, desktop and phone layouts. Screen readers not tested'],
      ['Libraries and assets', 'DM Sans, Fraunces and DM Mono via Fontsource; Lucide icons; original inline SVG art. No purchased UI template'],
      ['Data', 'Hand-written synthetic fixtures for tests. No dataset, scraping at runtime or model training'],
      ['Development tools (not runtime)', 'Gemini, ChatGPT, OpenAI Codex, Claude Code; Vitest 5.1.2, Playwright 1.66.1, ESLint'],
    ])}
    <h3>Limitations</h3>
    ${list(['Rule-based extraction can miss phrasing outside its cues and verb list.', 'Later-request comparison works on wording and leans to “Needs review”.', 'Client links are bearer links; identity is not verified.', 'The main script is 752 kB (244 kB compressed), above the 500 kB warning.'])}`],

  ['Round 1 plan versus Round 2 build', `
    <p>Plan: <i>ScopeHinge-Final-Submission.pdf</i>, my solo Round 1 proposal, pages 5–10.</p>
    ${table(['Planned', 'Delivered', 'Reason', 'Evidence'], [
      ['Paste to copy, labels, exact quotes, exclusions, missing fields, prioritised questions, booking example', 'Yes', 'Core of the problem statement', 'Unit and browser tests'],
      ['Local review with React, Vite and TypeScript rules', 'Yes', 'Works without a key or account', 'src/core'],
      ['Optional Gemini call with explicit consent', 'Groq, button press with a notice', 'Provider changed during the build; I removed the extra dialog', 'worker/index.ts'],
      ['Cloudflare Pages with a Function', 'Worker plus Durable Objects', 'Client links need shared, expiring state', 'wrangler.jsonc'],
      ['No database or messaging', 'Added anonymous question links and proposals', 'So a client can answer in a browser instead of by copy and paste', 'Two-browser tests'],
      ['Resume later (listed as future scope)', 'Optional local save and backup', 'Replies can arrive days later', 'Browser tests'],
      ['Round 3 Finish goals: adaptive follow-ups, acceptance checks, change reconciliation', 'Early pieces only: booking follow-up, answer preview, advisory change check', 'Full versions stay in Round 3', 'This report, page 9'],
      ['30 labelled requests, 15 variants, volunteer study', 'Smaller synthetic sets; no volunteers', 'I did not recruit participants', 'docs/testing.md'],
    ])}
    <p class="note">Stellar was not a Round 1 commitment. The Testnet contract is a later experiment and is not part of the submitted workflow.</p>`],

  ['Testing, participation and disclosures', `
    <p>Measured on commit ${TESTED}, 30 December 2026, from a clean clone on macOS 27.3 (arm64), Node 24.24.0, npm 11.19.0, Playwright 1.66.1 with Chromium.</p>
    ${table(['Check', 'Result'], [
      ['npm ci, typecheck, lint, production build', 'Passed'],
      ['npm test (engine, projects, Worker)', '132 passed'],
      ['Browser tests, desktop and phone emulation, against local Wrangler', '56 passed'],
      ['wrangler deploy --dry-run', 'Passed on d379fcf; not rerun on this commit'],
      ['Soroban contract tests', '4 passed'],
      ['Earlier baseline (e38631c)', '89 unit and 36 browser'],
    ])}
    <p>Owner and guest were tested in separate browser contexts, including a check that a private marker never appears in guest traffic. All inputs are synthetic. No independent evaluator or user study took part, so I claim no accuracy or time saving.</p>
    <p><b>Not verified:</b> the tested commit on the public site, Firefox, Safari, physical devices, screen readers, a live AI call on this commit (one earlier call with synthetic text succeeded on 29 December), and Testnet transfers.</p>
    ${card('My contribution', '<p>I am the sole participant. I chose the problem and product scope, wrote direction and priorities, reviewed builds and asked for changes, configured the Cloudflare and GitHub credentials, direct the release and submit the entry.</p>')}
    ${card('Assistance', '<p>ChatGPT helped with Round 1 research, planning and layout. Gemini helped with planning and interface mockups. OpenAI Codex and Anthropic Claude Code did substantial implementation, interface work, testing, documentation and this report. Claude Code ran the checks above.</p>')}`],

  ['Exactly three Round 3 improvements', `
    <p>Round 1 proposed adaptive follow-ups, answer-derived acceptance checks and change reconciliation. I refine these into three, adding stakeholders and milestone settlement. These are proposals, not shipped features.</p>
    ${[
      ['Adaptive clarification across stakeholders', 'One guest answer per link and limited follow-ups.', 'Assigned reviewers, separate answers, disagreement handling, reassignment and follow-ups for pages, file handover and dates.', 'A project can have several decision makers who do not agree.', 'A designer and client give incompatible page lists. The decision stays unresolved until reconciled, then only dependent questions change.', 'Fewer decisions taken from the wrong person.'],
      ['Acceptance evidence and client-approved changes per requirement', 'General criteria, a delivery log and an advisory comparison.', 'Observable checks grounded in answers, attached delivery evidence, defect versus new-work review, a copyable change recap, exact approval history and reapproval of affected work.', 'So a change or defect in one requirement does not reopen the rest.', 'An approved three-page site gets an extra-page request and a defect. Unaffected checks are preserved and the approved revision is shown.', 'Clearer separation of fixes from paid extras.'],
      ['Milestone approval and recovery on Stellar Testnet', 'An experimental contract and off-platform payment.', 'Wallet-backed test USDC milestones, independent acceptance, partial release and a defined dispute, timeout and refund path. Payment stays optional.', 'Staged approval limits how much is at risk at once.', 'Two milestones: one releases once, the other stays held until a tested resolution. Wallet, contract, network, duplicate-action and recovery checks are required.', 'A testable model for staged acceptance. No real money, mainnet, fraud guarantee or live payment claim.'],
    ].map(([t, base, add, why, scenario, impact], i) => card(`${i + 1}. ${t}`, `<p><b>Today:</b> ${base}</p><p><b>Adds:</b> ${add}</p><p><b>Why:</b> ${why}</p><p><b>Done when:</b> ${scenario}</p><p><b>Expected impact (hypothesis):</b> ${impact}</p>`)).join('')}`],
]

const css = `
${font('DM Sans', '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2', '100 1000')}
${font('DM Sans Ext', '@fontsource-variable/dm-sans/files/dm-sans-latin-ext-wght-normal.woff2', '100 1000')}
${font('Fraunces', '@fontsource-variable/fraunces/files/fraunces-latin-wght-normal.woff2', '100 900')}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{font:10.5pt/1.45 'DM Sans','DM Sans Ext',sans-serif;color:#19152D;-webkit-print-color-adjust:exact}
section{width:210mm;height:296.8mm;padding:12mm 14mm 16mm;position:relative;overflow:hidden;break-after:page}
header{display:flex;justify-content:space-between;color:#5B35C8;font-weight:700;border-bottom:1px solid #E3DFEF;padding-bottom:5px;font-size:9pt}
h1,h2{font-family:Fraunces,serif;font-weight:600}
h1.cover{font-size:46pt;line-height:1.1;margin:8px 0}
h2{font-size:19pt;margin:10px 0 6px}
h3{font-size:11pt;margin-bottom:3px;color:#4424AA}
p{margin:6px 0}
.eyebrow{color:#5B35C8;font-weight:700;margin-top:14px}
.lead{font-size:13pt}
.note{background:#FFF0D6;border-radius:8px;padding:7px 10px;font-size:9.5pt}
.quote{background:#19152D;color:#fff;border-radius:10px;padding:10px 14px;font-size:12pt}
.quote small{display:block;color:#C9C0EA;font-size:8.5pt}
table{border-collapse:collapse;width:100%;margin:8px 0;font-size:9.5pt}
th{text-align:left;background:#19152D;color:#fff;padding:5px 8px}
td{padding:4.5px 8px;border-bottom:1px solid #E3DFEF;vertical-align:top}
.facts thead{display:none}.facts td:first-child{color:#58566D;width:48mm}
a{color:#4424AA;text-decoration:underline}
.grid{display:grid;gap:8px;margin:6px 0;align-items:start}
figure{text-align:center;margin:4px 0}
figure img{max-width:100%;max-height:74mm;border:1px solid #E3DFEF;border-radius:8px}
figcaption{font-size:8.5pt;color:#58566D}
.card{background:#F3F0FD;border-radius:9px;padding:8px 11px;margin:7px 0}
ul,ol{padding-left:16px}li{margin:2px 0}
.tag{border-radius:6px;padding:1px 7px;font-weight:700;font-size:8.5pt}
.ok{background:#E3F6EC;color:#116648}.warn{background:#FFF0D6;color:#884007}.no{background:#FDE8EC;color:#A62637}.miss{background:#EFEAFF;color:#5130A9}
.flow{display:flex;flex-wrap:wrap;gap:5px;align-items:center;margin:8px 0}
.flow span{background:#EFEAFF;border-radius:8px;padding:5px 9px;font-size:9pt;font-weight:700}
.flow i{color:#5B35C8}
footer{position:absolute;bottom:7mm;left:14mm;right:14mm;display:flex;justify-content:space-between;color:#58566D;font-size:8.5pt}`

const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>ScopeHinge — Round 2 report</title><style>${css}</style></head><body>${pages
  .map(([title, body], i) => `<section><header><span>ScopeHinge</span><span>HackTheFuture · Round 2</span></header>${i ? `<h2>${title}</h2>` : ''}${body}<footer><span>Ayush Verma · Zerovant-Labs</span><span>${i + 1} / ${pages.length}</span></footer></section>`)
  .join('')}</body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 794, height: 1122 } })
await page.setContent(html, { waitUntil: 'load' })
await page.emulateMedia({ media: 'print' })
await page.evaluate(() => document.fonts.ready)
const spare = await page.$$eval('section', (sections) =>
  sections.map((section) => {
    const limit = section.querySelector('footer').getBoundingClientRect().top
    const bottom = Math.max(...[...section.children].filter((n) => n.tagName !== 'FOOTER').map((n) => n.getBoundingClientRect().bottom))
    return Math.round(limit - bottom)
  }),
)
console.log('space above footer per page (px):', spare.join(' '))
if (spare.some((s) => s < 0)) process.exitCode = 1
await page.pdf({ path: `${root}docs/ScopeHinge-Round2.pdf`, preferCSSPageSize: true, printBackground: true, tagged: true })
await browser.close()
