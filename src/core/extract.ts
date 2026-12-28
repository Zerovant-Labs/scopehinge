import { extractPhraseSpan, makeSpan, parseNumberToken } from './source.ts'
import { findVagueTerms, inspectQualifiers, isPromptInjectionOrGreeting } from './qualifiers.ts'
import type { Clause, DomainKind, EngineDeps, Point, PointOwner, Source, Span } from './types.ts'

const MONTH_PATTERN = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'
const DATE_REGEX = new RegExp(`\\b(?:\\d{1,2}\\s+(?:${MONTH_PATTERN})|(?:${MONTH_PATTERN})\\s+\\d{1,2}|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b`, 'i')
const NUMBER_TOKEN = '(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty)'

function makePoint(
  deps: EngineDeps,
  partial: Omit<Point, 'id' | 'affectedIds' | 'origin'> & { affectedIds?: string[]; origin?: Point['origin'] },
): Point {
  return {
    id: deps.createId('pt'),
    affectedIds: partial.affectedIds ?? [],
    origin: partial.origin ?? 'engine',
    ...partial,
  }
}

function ownerPrefix(owner: PointOwner, label: string): string {
  if (owner === 'client') return `Client supplies ${label}`
  if (owner === 'builder') return `Builder supplies ${label}`
  return label
}

function detectMilestone(norm: string): string {
  if (/\b(?:first cut|rough cut)\b/i.test(norm)) return 'first_cut'
  if (/\bdraft\b/i.test(norm)) return 'draft'
  if (/\bfinal(?:\s+edit|\s+delivery|\s+cut)?\b/i.test(norm)) return 'final'
  if (/\blaunch\b/i.test(norm)) return 'launch'
  return 'milestone'
}

export function detectDomain(points: Point[], raw: string): DomainKind {
  const text = `${raw} ${points.map((p) => p.label).join(' ')}`.toLowerCase()
  if (/\bproofread\b/.test(text) && /\breport\b/.test(text)) return 'general'
  if (/\b(?:clip|clips|reel|reels|footage|captions|vertical|square)\b/.test(text) && /\b(?:edit|video|reel|clip|footage|export)\b/.test(text)) {
    return 'video'
  }
  if (/\b(?:booking|appointment|reservation|salon)\b/.test(text) && points.some((p) => p.polarity === 'positive')) {
    return 'booking'
  }
  if (/\b(?:logo|svg|png|concepts?|revision rounds?|brand)\b/.test(text)) {
    return 'design'
  }
  if (/\b(?:checkout|cart|ecommerce|online payments?)\b/.test(text) && points.some((p) => p.subject === 'payments' && p.polarity === 'positive')) {
    return 'commerce'
  }
  if (/\b(?:website|landing page|homepage|web app)\b/.test(text)) {
    return 'web'
  }
  return 'general'
}

export function extractPoints(
  source: Source,
  clauses: Clause[],
  deps: EngineDeps,
): { points: Point[]; isNonActionable: boolean } {
  const points: Point[] = []
  const wholeNorm = clauses.map((c) => c.normalized).join(' ')
  if (clauses.length === 0 || isPromptInjectionOrGreeting(wholeNorm)) {
    return { points, isNonActionable: true }
  }

  for (const clause of clauses) {
    if (isPromptInjectionOrGreeting(clause.normalized)) continue
    const q = inspectQualifiers(clause.normalized)
    const clauseSpan = makeSpan(source, clause.start, clause.end)

    const vagueTerms = findVagueTerms(clause.text)
    for (const v of vagueTerms) {
      const span = extractPhraseSpan(source, clause, v.start, v.end - v.start)
      points.push(
        makePoint(deps, {
          kind: 'style',
          label: v.category === 'timing' ? `Timing phrase: "${v.word}"` : `Style preference: "${v.word}"`,
          status: 'unclear',
          spans: [span],
          owner: 'unknown',
          phase: q.phase,
          polarity: 'positive',
          modality: 'uncertain',
          condition: null,
          quantity: null,
          unit: null,
          subject: v.category === 'timing' ? 'timing' : 'style',
          reason:
            v.category === 'timing'
              ? `"${v.word}" does not specify an agreed calendar date or turnaround.`
              : `"${v.word}" is subjective and needs examples or concrete criteria.`,
        }),
      )
    }

    const budgetMatch = new RegExp(`((?:up to|at most|around|budget\\s+up\\s+to)?\\s*(?:₹|\\$|€|£|inr|usd)\\s*[\\d,]+(?:\\.\\d+)?)`, 'i').exec(clause.text)
    if (budgetMatch) {
      const span = makeSpan(source, clause.start, clause.end)
      const conditionLabel = q.isConditional
        ? q.condition
        : q.bound === 'ceiling'
          ? 'up to (ceiling)'
          : null
      points.push(
        makePoint(deps, {
          kind: 'constraint',
          label: q.isConditional ? `Conditional budget ceiling (${budgetMatch[1]?.trim()})` : `Budget note (${budgetMatch[1]?.trim()})`,
          status: 'confirmed',
          spans: [span],
          owner: 'client',
          phase: q.phase,
          polarity: 'positive',
          modality: q.isConditional ? 'conditional' : 'explicit',
          condition: conditionLabel ?? (q.bound ? `${q.bound}` : null),
          quantity: budgetMatch[1]?.trim() ?? null,
          unit: 'currency',
          subject: 'budget',
          reason: q.isConditional
            ? 'Conditional ceiling only — not an agreed spend or quote.'
            : 'Budget ceiling mentioned by client; not a committed invoice amount.',
        }),
      )
      continue
    }

    const ownerMatch = /\b(?:we|we'll|we will|i|i'll|i will|our team|you|you'll|you will|client|developer|builder)\s+(?:will\s+)?(?:supply|provide|send|share|give)\s+(?:the\s+)?([^.;,!]+)/i.exec(clause.normalized)
    if (ownerMatch && !/\b(?:selected logo|final pdf|svg and png|export)\b/i.test(clause.normalized)) {
      const itemRaw = clause.text.slice(ownerMatch.index + ownerMatch[0].length - (ownerMatch[1]?.length ?? 0), ownerMatch.index + ownerMatch[0].length)
      const item = itemRaw.trim().replace(/\s+for\s+.*$/i, '')
      const isLogoDeliver = /\bsend\s+the\s+(?:selected\s+)?(?:logo|final)/i.test(clause.normalized)
      if (!isLogoDeliver && item.length > 0 && q.owner !== 'unknown') {
        points.push(
          makePoint(deps, {
            kind: 'input',
            label: ownerPrefix(q.owner, item),
            status: q.ownerAmbiguous || q.isTentative ? 'unclear' : 'confirmed',
            spans: [clauseSpan],
            owner: q.owner,
            phase: q.phase,
            polarity: q.isExclusion ? 'negative' : 'positive',
            modality: q.modality,
            condition: q.condition,
            quantity: null,
            unit: null,
            subject: item.toLowerCase(),
            reason:
              q.ownerAmbiguous
                ? 'Ownership phrasing is ambiguous and needs confirmation.'
                : q.owner === 'client'
                  ? 'Client dependency stated explicitly.'
                  : 'Builder supply responsibility stated explicitly.',
          }),
        )
        continue
      }
    }

    const extractedFromClause = extractDomainClauses(source, clause, clauseSpan, q, deps)
    if (extractedFromClause.length > 0) {
      points.push(...extractedFromClause.map((point): Point => {
        if (!q.isTentative && !q.isConditional) return point
        return { ...point, label: clause.text, status: 'unclear', modality: q.modality, condition: q.condition }
      }))
      const dateMatchInDomain = DATE_REGEX.exec(clause.text)
      if (dateMatchInDomain && !extractedFromClause.some((p) => p.kind === 'date')) {
        const milestone = detectMilestone(clause.normalized)
        const labelMap: Record<string, string> = {
          first_cut: `First cut by ${dateMatchInDomain[0]}`,
          draft: `Draft milestone: ${dateMatchInDomain[0]}`,
          final: `Final deadline: ${dateMatchInDomain[0]}`,
          launch: `Launch target: ${dateMatchInDomain[0]}`,
          milestone: `Date noted: ${dateMatchInDomain[0]}`,
        }
        const dateSpan = extractPhraseSpan(source, clause, dateMatchInDomain.index, dateMatchInDomain[0].length)
        points.push(
          makePoint(deps, {
            kind: 'date',
            label: labelMap[milestone] ?? `Date noted: ${dateMatchInDomain[0]}`,
            status: q.isTentative || q.isConditional ? 'unclear' : 'confirmed',
            spans: [dateSpan],
            owner: 'shared',
            phase: milestone,
            polarity: 'positive',
            modality: q.modality,
            condition: q.condition,
            quantity: dateMatchInDomain[0].toLowerCase(),
            unit: 'date',
            subject: `date:${milestone}`,
            reason: 'Date preserved without inventing a year or timezone.',
          }),
        )
      }
      continue
    }

    const relDateMatch = /(\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+days?\s+after\s+[a-z]+)/i.exec(clause.text)
    if (relDateMatch) {
      points.push(
        makePoint(deps, {
          kind: 'date',
          label: `Relative milestone: ${clause.text}`,
          status: 'confirmed',
          spans: [clauseSpan],
          owner: 'shared',
          phase: detectMilestone(clause.normalized),
          polarity: 'positive',
          modality: 'conditional',
          condition: relDateMatch[1] ?? 'after approval',
          quantity: relDateMatch[1] ?? null,
          unit: 'relative_date',
          subject: 'date',
          reason: 'Trigger-based milestone preserved verbatim without inventing a calendar date.',
        }),
      )
      continue
    }

    const dateMatch = DATE_REGEX.exec(clause.text)
    if (dateMatch) {
      const milestone = detectMilestone(clause.normalized)
      const labelMap: Record<string, string> = {
        first_cut: `First cut by ${dateMatch[0]}`,
        draft: `Draft milestone: ${dateMatch[0]}`,
        final: `Final deadline: ${dateMatch[0]}`,
        launch: `Launch target: ${dateMatch[0]}`,
        milestone: `Date noted: ${dateMatch[0]}`,
      }
      points.push(
        makePoint(deps, {
          kind: 'date',
          label: labelMap[milestone] ?? clause.text,
          status: 'confirmed',
          spans: [clauseSpan],
          owner: 'shared',
          phase: milestone,
          polarity: 'positive',
          modality: 'explicit',
          condition: null,
          quantity: dateMatch[0].toLowerCase(),
          unit: 'date',
          subject: `date:${milestone}`,
          reason: 'Date preserved without inventing a year or timezone.',
        }),
      )
      continue
    }

    if (q.isExclusion) {
      points.push(
        makePoint(deps, {
          kind: 'exclusion',
          label: clause.text,
          status: 'confirmed',
          spans: [clauseSpan],
          owner: 'shared',
          phase: q.phase,
          polarity: 'negative',
          modality: 'negative',
          condition: null,
          quantity: null,
          unit: null,
          subject: normalizeSubject(clause.normalized),
          reason: 'Confirmed exclusion stated in the request.',
        }),
      )
      continue
    }

    if (q.isTentative) {
      points.push(
        makePoint(deps, {
          kind: 'task',
          label: clause.text,
          status: 'unclear',
          spans: [clauseSpan],
          owner: q.owner,
          phase: q.phase,
          polarity: 'positive',
          modality: 'uncertain',
          condition: q.condition,
          quantity: null,
          unit: null,
          subject: normalizeSubject(clause.normalized),
          reason: 'Tentative phrasing — confirm whether this is in scope.',
        }),
      )
      continue
    }

    if (/\b(?:build|design|create|edit|deliver|send|include|add|redesign|launch|publish|integrate|proofread|prepare|export)\b/i.test(clause.normalized)) {
      points.push(
        makePoint(deps, {
          kind: 'task',
          label: clause.text,
          status: q.isConditional ? 'unclear' : 'confirmed',
          spans: [clauseSpan],
          owner: q.owner === 'unknown' ? 'builder' : q.owner,
          phase: q.phase,
          polarity: 'positive',
          modality: q.modality,
          condition: q.condition,
          quantity: null,
          unit: null,
          subject: normalizeSubject(clause.normalized),
          reason: q.isConditional
            ? 'Conditional request — keep the condition explicit.'
            : 'Explicit requested work.',
        }),
      )
    } else if (vagueTerms.length === 0) {
      points.push(
        makePoint(deps, {
          kind: 'constraint',
          label: clause.text,
          status: 'unclear',
          spans: [clauseSpan],
          owner: q.owner,
          phase: q.phase,
          polarity: 'positive',
          modality: q.modality,
          condition: q.condition,
          quantity: null,
          unit: null,
          subject: normalizeSubject(clause.normalized),
          reason: 'General note preserved for human review.',
        }),
      )
    }
  }

  return { points, isNonActionable: false }
}

function normalizeSubject(norm: string): string {
  if (/\b(?:booking|appointment|reservation)\b/.test(norm)) return 'booking'
  if (/\b(?:payments?|checkout|stripe|razorpay)\b/.test(norm)) return 'payments'
  if (/\b(?:captions?|subtitles?)\b/.test(norm)) return 'captions'
  if (/\b(?:filming|shoot)\b/.test(norm)) return 'filming'
  if (/\b(?:source files?|editable|project file)\b/.test(norm)) return 'source_files'
  if (/\b(?:blog)\b/.test(norm)) return 'blog'
  if (/\b(?:rewrite|rewriting)\b/.test(norm)) return 'rewrite'
  if (/\b(?:animation|animate)\b/.test(norm)) return 'animation'
  if (/\b(?:logo)\b/.test(norm)) return 'logo'
  if (/\b(?:website|landing page|site)\b/.test(norm)) return 'website'
  if (/\b(?:pages?)\b/.test(norm)) return 'pages'
  if (/\b(?:clips?|reels?|videos?)\b/.test(norm)) return 'clips'
  return 'general'
}

function extractDomainClauses(
  source: Source,
  clause: Clause,
  clauseSpan: Span,
  q: ReturnType<typeof inspectQualifiers>,
  deps: EngineDeps,
): Point[] {
  const out: Point[] = []
  const norm = clause.normalized
  const text = clause.text

  if (/\bproofread\b/.test(norm)) {
    const numMatch = new RegExp(`(${NUMBER_TOKEN})\\s+pages?`, 'i').exec(norm)
    const count = numMatch ? parseNumberToken(numMatch[1] ?? '') : null
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: count !== null ? `Proofread ${count} pages (report)` : text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: count !== null ? String(count) : null,
        unit: count !== null ? 'pages' : null,
        subject: 'proofread',
        reason: 'Explicit proofreading task; report pages do not trigger website rules.',
      }),
    )
    return out
  }

  if (/\b(?:website|landing page)\b/.test(norm) && !q.isExclusion) {
    const siteMatch = /\b(?:[a-z]+\s+)?(?:salon\s+)?(?:website|landing page)\b/i.exec(text)
    const siteSpan = siteMatch ? extractPhraseSpan(source, clause, siteMatch.index, siteMatch[0].length) : clauseSpan
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: /\bsalon\b/.test(norm) ? 'Salon website' : 'Website build',
        status: q.isTentative ? 'unclear' : 'confirmed',
        spans: [siteSpan],
        owner: 'builder',
        phase: q.phase ?? 'launch',
        polarity: 'positive',
        modality: q.modality,
        condition: q.condition,
        quantity: null,
        unit: null,
        subject: 'website',
        reason: 'Website deliverable requested explicitly.',
      }),
    )
    if (/\bonline booking\b/.test(norm)) {
      const bm = /\bonline booking\b/i.exec(text)
      const bSpan = bm ? extractPhraseSpan(source, clause, bm.index, bm[0].length) : clauseSpan
      out.push(
        makePoint(deps, {
          kind: 'task',
          label: 'Online booking',
          status: 'confirmed',
          spans: [bSpan],
          owner: 'builder',
          phase: q.phase ?? 'launch',
          polarity: 'positive',
          modality: 'explicit',
          condition: null,
          quantity: null,
          unit: null,
          subject: 'booking',
          reason: 'Online booking requested, though confirmation rule is not specified.',
        }),
      )
    }
    return out
  }

  if (/\b(?:booking|appointment|reservation)\b/.test(norm)) {
    const bm = /\b(?:online\s+booking|request\s+an\s+appointment|booking|appointment|reservation)\b/i.exec(text)
    const bSpan = bm ? extractPhraseSpan(source, clause, bm.index, bm[0].length) : clauseSpan
    if (q.isExclusion) {
      const textStartMatch = /[A-Za-z0-9]/.exec(text)
      const cleanStart = textStartMatch ? textStartMatch.index : 0
      const exclSpan = cleanStart > 0 ? makeSpan(source, clause.start + cleanStart, clause.end) : clauseSpan
      const exclLabel = text.slice(cleanStart)
      out.push(
        makePoint(deps, {
          kind: 'exclusion',
          label: exclLabel,
          status: 'confirmed',
          spans: [exclSpan],
          owner: 'shared',
          phase: q.phase ?? 'launch',
          polarity: 'negative',
          modality: 'negative',
          condition: null,
          quantity: null,
          unit: null,
          subject: 'booking',
          reason: 'Booking explicitly excluded for this phase.',
        }),
      )
    } else if (q.isTentative) {
      out.push(
        makePoint(deps, {
          kind: 'task',
          label: text,
          status: 'unclear',
          spans: [clauseSpan],
          owner: 'builder',
          phase: q.phase ?? 'later',
          polarity: 'positive',
          modality: 'uncertain',
          condition: null,
          quantity: null,
          unit: null,
          subject: 'booking',
          reason: 'Tentative booking request — do not commit to current scope.',
        }),
      )
    } else {
      out.push(
        makePoint(deps, {
          kind: 'task',
          label: /\brequest an appointment\b/.test(norm) ? 'Customer appointment request' : 'Online booking',
          status: 'confirmed',
          spans: [bSpan],
          owner: 'builder',
          phase: q.phase ?? 'launch',
          polarity: 'positive',
          modality: 'explicit',
          condition: null,
          quantity: null,
          unit: null,
          subject: 'booking',
          reason: 'Explicit booking capability requested.',
        }),
      )
    }
    return out
  }

  if (/\b(?:staff approve|approve each request|slot unavailable|until they decide|multiple visitors can request)\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'constraint',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'shared',
        phase: q.phase ?? 'launch',
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: null,
        unit: null,
        subject: 'booking_rule',
        reason: 'Explicit booking workflow rule.',
      }),
    )
    return out
  }

  if (/\b(?:payments?|checkout)\b/.test(norm)) {
    const subject = /\bpayments?\b/.test(norm) ? 'payments' : 'checkout'
    out.push(
      makePoint(deps, {
        kind: q.isExclusion ? 'exclusion' : 'task',
        label: text,
        status: q.isTentative ? 'unclear' : 'confirmed',
        spans: [clauseSpan],
        owner: q.isExclusion ? 'shared' : 'builder',
        phase: q.phase,
        polarity: q.isExclusion ? 'negative' : 'positive',
        modality: q.modality,
        condition: q.condition,
        quantity: null,
        unit: null,
        subject,
        reason: q.isExclusion ? 'Explicit commerce exclusion.' : 'Explicit commerce requirement.',
      }),
    )
    return out
  }

  const pageMatch = new RegExp(`(${NUMBER_TOKEN})\\s+pages?`, 'i').exec(norm)
  if (pageMatch && !/\breport\b/.test(norm)) {
    const count = parseNumberToken(pageMatch[1] ?? '')
    const phase = q.phase ?? 'launch'
    const isCeiling = q.bound === 'ceiling'
    const namedPages = /\bhome\b/.test(norm) && /\bcontact\b/.test(norm)
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: namedPages
          ? isCeiling
            ? `Up to ${count} pages (incl. Home and Contact)`
            : `${count} pages (incl. Home and Contact)`
          : isCeiling
            ? `Up to ${count} pages`
            : `${count} pages (${phase})`,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: isCeiling ? 'up to (ceiling)' : null,
        quantity: count !== null ? String(count) : null,
        unit: 'pages',
        subject: 'pages',
        reason: isCeiling
          ? 'Upper limit only — not a commitment to build the maximum count.'
          : `Explicit page count for ${phase} phase.`,
      }),
    )
    return out
  }

  if (/\bonly\s+home\s+and\s+contact\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: 'Pages: Home and Contact only',
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase ?? 'launch',
        polarity: 'positive',
        modality: 'explicit',
        condition: 'only',
        quantity: '2',
        unit: 'pages',
        subject: 'pages',
        reason: 'Closed launch page list provided explicitly.',
      }),
    )
    return out
  }

  const reelMatch = new RegExp(`(${NUMBER_TOKEN})\\s+(\\d+[- ]second)\\s+reels?`, 'i').exec(norm)
  if (reelMatch) {
    const count = parseNumberToken(reelMatch[1] ?? '')
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: `${count ?? reelMatch[1]} reels (${reelMatch[2]} each)`,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: count !== null ? String(count) : null,
        unit: 'reels',
        subject: 'clips',
        reason: 'Count and per-reel duration kept distinct.',
      }),
    )
    return out
  }

  const clipMatch = new RegExp(`(${NUMBER_TOKEN})\\s+clips?`, 'i').exec(norm)
  if (clipMatch && !/\bvertical only for clip|\bsquare only for clip/.test(norm)) {
    const count = parseNumberToken(clipMatch[1] ?? '')
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: `Edit ${count ?? clipMatch[1]} clips`,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: count !== null ? String(count) : null,
        unit: 'clips',
        subject: 'clips',
        reason: 'Explicit edited clip count.',
      }),
    )
    return out
  }

  if (/\b(?:vertical only for clip|square only for clip)\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'constraint',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: '1',
        unit: 'export',
        subject: 'format_assignment',
        reason: 'Explicit per-clip format assignment.',
      }),
    )
    return out
  }

  if (/\b(?:square|vertical)\b/.test(norm) && /\bexport|need\b/.test(norm)) {
    const hasBothFormats = /\bsquare\b/.test(norm) && /\bvertical\b/.test(norm)
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: !hasBothFormats ? text : /\bfor every clip|for each clip\b/.test(norm)
          ? 'Square and vertical exports for every clip'
          : 'Square and vertical exports',
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: hasBothFormats ? '2' : '1',
        unit: 'formats',
        subject: 'formats',
        reason: 'Export formats listed explicitly.',
      }),
    )
    return out
  }

  const conceptMatch = new RegExp(`(${NUMBER_TOKEN})\\s+(?:logo\\s+)?concepts?`, 'i').exec(norm)
  if (conceptMatch) {
    const count = parseNumberToken(conceptMatch[1] ?? '')
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: `${count ?? conceptMatch[1]} logo concepts`,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: count !== null ? String(count) : null,
        unit: 'concepts',
        subject: 'logo',
        reason: 'Proposed concepts kept separate from final exported concept.',
      }),
    )
    return out
  }

  if (/\bselected(?: concept| logo)?\b/.test(norm) && /\b(?:svg|png|two sizes|2 sizes)\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: 'selected concept only',
        quantity: /\btwo sizes|2 sizes\b/.test(norm) ? '2' : null,
        unit: /\btwo sizes|2 sizes\b/.test(norm) ? 'sizes' : 'formats',
        subject: 'logo',
        reason: 'Applies only to the chosen concept, not every proposed concept.',
      }),
    )
    return out
  }

  if (/\bsvg\b/.test(norm) && /\bpng\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: 'Deliver logo in SVG and PNG',
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: null,
        unit: 'formats',
        subject: 'logo',
        reason: 'Final export formats requested explicitly.',
      }),
    )
    return out
  }

  const revMatch = new RegExp(`(${NUMBER_TOKEN})\\s+revision\\s+rounds?`, 'i').exec(norm)
  if (revMatch) {
    const count = parseNumberToken(revMatch[1] ?? '')
    out.push(
      makePoint(deps, {
        kind: 'constraint',
        label: `${count ?? revMatch[1]} revision rounds included`,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'shared',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: count !== null ? String(count) : null,
        unit: 'revisions',
        subject: 'revisions',
        reason: 'Revision limit stated explicitly.',
      }),
    )
    return out
  }

  if (/\bextra rounds?\b/.test(norm) && q.isConditional) {
    out.push(
      makePoint(deps, {
        kind: 'constraint',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'shared',
        phase: q.phase,
        polarity: 'positive',
        modality: 'conditional',
        condition: q.condition ?? 'requires approval',
        quantity: null,
        unit: null,
        subject: 'revisions',
        reason: 'Extra rounds require prior approval.',
      }),
    )
    return out
  }

  if (/\b(?:final pdf)\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'task',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'builder',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: null,
        unit: 'pdf',
        subject: 'design',
        reason: 'Final PDF delivery requested explicitly.',
      }),
    )
    return out
  }

  if (/\b(?:source files?|editable project file|editable files?)\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: q.isExclusion ? 'exclusion' : 'task',
        label: text,
        status: q.isTentative ? 'unclear' : 'confirmed',
        spans: [clauseSpan],
        owner: q.isExclusion ? 'shared' : 'builder',
        phase: q.phase,
        polarity: q.isExclusion ? 'negative' : 'positive',
        modality: q.modality,
        condition: q.condition,
        quantity: null,
        unit: null,
        subject: 'source_files',
        reason: q.isExclusion
          ? 'Editable project/source file excluded.'
          : 'Tentative request for source files.',
      }),
    )
    return out
  }

  if (/\bfilming\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: q.isExclusion ? 'exclusion' : 'task',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: q.isExclusion ? 'shared' : 'builder',
        phase: q.phase,
        polarity: q.isExclusion ? 'negative' : 'positive',
        modality: q.modality,
        condition: null,
        quantity: null,
        unit: null,
        subject: 'filming',
        reason: q.isExclusion ? 'Filming excluded from scope.' : 'Filming explicitly included as a task.',
      }),
    )
    return out
  }

  if (/\bcaptions?\b/.test(norm) && q.isExclusion) {
    out.push(
      makePoint(deps, {
        kind: 'exclusion',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'shared',
        phase: q.phase,
        polarity: 'negative',
        modality: 'negative',
        condition: null,
        quantity: null,
        unit: null,
        subject: 'captions',
        reason: 'Captions excluded from deliverables.',
      }),
    )
    return out
  }

  if (/\b(?:rewrite|rewriting)\b/.test(norm) && q.isExclusion) {
    out.push(
      makePoint(deps, {
        kind: 'exclusion',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'shared',
        phase: q.phase,
        polarity: 'negative',
        modality: 'negative',
        condition: null,
        quantity: null,
        unit: null,
        subject: 'rewrite',
        reason: 'Rewriting explicitly excluded.',
      }),
    )
    return out
  }

  if (/\bchoose one\b/.test(norm)) {
    out.push(
      makePoint(deps, {
        kind: 'constraint',
        label: text,
        status: 'confirmed',
        spans: [clauseSpan],
        owner: 'client',
        phase: q.phase,
        polarity: 'positive',
        modality: 'explicit',
        condition: null,
        quantity: '1',
        unit: 'selection',
        subject: 'selection',
        reason: 'Client selects one concept before final exports.',
      }),
    )
    return out
  }

  return out
}
