import { DEFAULT_QUESTION_GREETING } from '../../shared/constants.ts'
import type { Decision } from './types.ts'

export function selectInitialQuestionIds(decisions: Decision[]): string[] {
  return decisions.filter((d) => d.applicable).slice(0, 3).map((d) => d.id)
}

export function formatClientMessage(
  greeting: string,
  questions: Array<{ id: string; text: string }>,
): string {
  const cleanedGreeting = greeting.trim() || DEFAULT_QUESTION_GREETING
  if (questions.length === 0) {
    return 'No open questions found. Review the source before sending.'
  }
  const lines = questions.map((q, i) => `${i + 1}. ${q.text.trim()}`)
  return `${cleanedGreeting}\n\n${lines.join('\n')}`
}
