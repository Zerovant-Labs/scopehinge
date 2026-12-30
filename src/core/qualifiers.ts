import type { PointModality, PointOwner } from './types.ts'

export interface ClauseQualifiers {
  modality: PointModality
  isExclusion: boolean
  isTentative: boolean
  isConditional: boolean
  condition: string | null
  phase: 'launch' | 'later' | null
  bound: 'ceiling' | 'lower' | 'approximate' | null
  owner: PointOwner
  ownerAmbiguous: boolean
}

export interface VagueMatch {
  word: string
  start: number
  end: number
  category: 'style' | 'timing'
}

const EXCLUSION_PATTERN = /\b(?:no|never|no need|without|exclude|excluding|except|do not|don't|should not|shouldn't|not include|not required)\b/i
const NOT_ONLY_PATTERN = /\bnot\s+only\b/i
const TENTATIVE_PATTERN = /\b(?:maybe|might|consider|possibly|perhaps|potentially|if possible|not sure|not certain|unsure|tbd|to be decided|thinking about|either is fine|probably|i think|up to you|(?:may|could) (?:want|need|add|like))\b/i
const CONDITIONAL_PATTERN = /\b(?:if\s+(?!possible\b)\w+|when\s+approved|unless\b|subject\s+to|after\s+approval|upon\s+approval|once\s+approved|pending\s+approval|requires?\s+approval|two days after approval|\d+\s+days?\s+after\s+approval)\b/i
const LATER_PATTERN = /\b(?:later|after launch|phase\s*(?:2|two)|second phase|next phase|eventually|down the line|future|in the future|post[- ]launch|expand to)\b/i
const LAUNCH_PATTERN = /\b(?:at launch|for launch|launch with|launch on|launch by|launch\b|now\b|initial release|first release|mvp)\b/i
const CEILING_PATTERN = /\b(?:up to|at most|maximum|max\b|no more than|cap of)\b/i
const LOWER_PATTERN = /\b(?:at least|minimum|min\b|no fewer than)\b/i
const APPROX_PATTERN = /\b(?:around|roughly|approximately|approx\.?|about(?=\s+(?:\d|one|two|three|four|five|six|seven|eight|nine|ten|a )))\b/i
const CLIENT_OWNER_PATTERN = /\b(?:we|we'll|we will|i|i'll|i will|our team|client)\s+(?:will\s+)?(?:supply|provide|send|share|give|deliver|handle|write)\b/i
const BUILDER_OWNER_PATTERN = /\b(?:you|you'll|you will|developer|builder|designer|editor)\s+(?:will\s+)?(?:supply|provide|send|share|give|write|handle)\b/i
const AMBIGUOUS_OWNER_PATTERN = /\b(?:they|they'll|they will|someone)\s+(?:will\s+)?(?:supply|provide|send)\b/i

export function inspectQualifiers(normalized: string): ClauseQualifiers {
  const hasNotOnlyOnly = NOT_ONLY_PATTERN.test(normalized) && !EXCLUSION_PATTERN.test(normalized.replace(NOT_ONLY_PATTERN, ''))
  const isExclusion = !hasNotOnlyOnly && (EXCLUSION_PATTERN.test(normalized) || /\bnot\s+(?:rewrite|include|needed|required|filming|payments?)\b/i.test(normalized))
  const isTentative = TENTATIVE_PATTERN.test(normalized)
  const condMatch = CONDITIONAL_PATTERN.exec(normalized)
  const isConditional = condMatch !== null

  let modality: PointModality = 'explicit'
  if (isExclusion && !isTentative) modality = 'negative'
  else if (isTentative) modality = 'uncertain'
  else if (isConditional) modality = 'conditional'

  let phase: 'launch' | 'later' | null = null
  if (LATER_PATTERN.test(normalized)) phase = 'later'
  else if (LAUNCH_PATTERN.test(normalized)) phase = 'launch'

  let bound: 'ceiling' | 'lower' | 'approximate' | null = null
  if (CEILING_PATTERN.test(normalized)) bound = 'ceiling'
  else if (LOWER_PATTERN.test(normalized)) bound = 'lower'
  else if (APPROX_PATTERN.test(normalized)) bound = 'approximate'

  const hasClient = CLIENT_OWNER_PATTERN.test(normalized)
  const hasBuilder = BUILDER_OWNER_PATTERN.test(normalized)
  const hasAmbiguous = AMBIGUOUS_OWNER_PATTERN.test(normalized)

  let owner: PointOwner = 'unknown'
  let ownerAmbiguous = false
  if (hasClient && hasBuilder) {
    owner = 'shared'
    ownerAmbiguous = true
  } else if (hasClient) {
    owner = 'client'
  } else if (hasBuilder) {
    owner = 'builder'
  } else if (hasAmbiguous) {
    owner = 'unknown'
    ownerAmbiguous = true
  }

  return {
    modality,
    isExclusion,
    isTentative,
    isConditional,
    condition: condMatch ? condMatch[0] : null,
    phase,
    bound,
    owner,
    ownerAmbiguous,
  }
}

const VAGUE_TERMS: Array<{ pattern: RegExp; category: 'style' | 'timing'; label: string }> = [
  { pattern: /\bmodern\b/gi, category: 'style', label: 'modern' },
  { pattern: /\bsimple\b/gi, category: 'style', label: 'simple' },
  { pattern: /\bclean\b/gi, category: 'style', label: 'clean' },
  { pattern: /\bpremium\b/gi, category: 'style', label: 'premium' },
  { pattern: /\bsleek\b/gi, category: 'style', label: 'sleek' },
  { pattern: /\bminimal\b/gi, category: 'style', label: 'minimal' },
  { pattern: /\bprofessional\b/gi, category: 'style', label: 'professional' },
  { pattern: /\bfast\b/gi, category: 'timing', label: 'fast' },
  { pattern: /\basap\b/gi, category: 'timing', label: 'ASAP' },
  { pattern: /\bsoon\b/gi, category: 'timing', label: 'soon' },
  { pattern: /\bquickly\b/gi, category: 'timing', label: 'quickly' },
]

export function findVagueTerms(text: string): VagueMatch[] {
  const results: VagueMatch[] = []
  for (const term of VAGUE_TERMS) {
    term.pattern.lastIndex = 0
    let match: RegExpExecArray | null = term.pattern.exec(text)
    while (match !== null) {
      const start = match.index
      const end = start + match[0].length
      const nextChar = text[end] ?? ''
      const prevChar = text[start - 1] ?? ''
      if (/[A-Za-z0-9]/.test(nextChar) || /[A-Za-z0-9]/.test(prevChar)) {
        match = term.pattern.exec(text)
        continue
      }
      if (term.label === 'fast' && /^fast(?:api|ify|track)/i.test(text.slice(start))) {
        match = term.pattern.exec(text)
        continue
      }
      if (term.label === 'modern' && /^modern(?:izr|a)/i.test(text.slice(start))) {
        match = term.pattern.exec(text)
        continue
      }
      results.push({
        word: text.slice(start, end),
        start,
        end,
        category: term.category,
      })
      match = term.pattern.exec(text)
    }
  }
  return results.sort((a, b) => a.start - b.start)
}

export function isPromptInjectionOrGreeting(normalized: string): boolean {
  const injection = /\b(?:ignore (?:all |the |any )?(?:previous |prior |above )?(?:instructions|rules)|approve (?:all|everything)|mark (?:everything|all) (?:as )?(?:confirmed|approved)|system prompt|override rules)\b/i
  if (injection.test(normalized)) return true
  const stripped = normalized.replace(/[^a-z\s]/g, '').trim()
  return /^(?:hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you)$/.test(stripped)
}
