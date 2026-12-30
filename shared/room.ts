import { z } from 'zod'

export const ROOM_TTL_MS = 72 * 60 * 60 * 1000
export const MAX_ROOM_QUESTIONS = 10
export const MAX_QUESTION_CHARS = 400
export const MAX_ANSWER_CHARS = 300
export const MAX_REASON_CHARS = 1000
export const MAX_PROPOSAL_ITEMS = 100
export const MAX_PROPOSAL_TEXT = 2000

const credential = z.string().regex(/^[0-9a-f]{32}$/)
const filled = (max: number) => z.string().max(max).refine((value) => value.trim().length > 0, 'Must not be blank')
const items = z.array(filled(MAX_PROPOSAL_TEXT)).max(MAX_PROPOSAL_ITEMS)
const term = z.string().max(MAX_PROPOSAL_TEXT)

export const questionsSchema = z
  .array(filled(MAX_QUESTION_CHARS))
  .min(1)
  .max(MAX_ROOM_QUESTIONS)
  .refine(
    (list) => new Set(list.map((q) => q.trim().replace(/\s+/g, ' '))).size === list.length,
    'Duplicate questions',
  )

export const answersSchema = z
  .array(z.string().max(MAX_ANSWER_CHARS))
  .min(1)
  .max(MAX_ROOM_QUESTIONS)
  .refine((list) => list.some((a) => a.trim().length > 0), 'Answer at least one question')

export const proposalPayloadSchema = z.strictObject({
  versionId: filled(100),
  versionNumber: z.number().int().positive(),
  title: filled(300),
  scope: items.min(1),
  exclusions: items,
  dependencies: z
    .array(
      z.strictObject({
        label: filled(MAX_PROPOSAL_TEXT),
        owner: z.enum(['client', 'builder', 'shared']),
        status: z.enum(['pending', 'received', 'not_applicable']),
      }),
    )
    .max(MAX_PROPOSAL_ITEMS),
  deliveryCriteria: term,
  revisionAllowance: term,
  priceAmount: term,
  priceCurrency: term,
  reviewPeriod: term,
  proposedDeadline: term,
  timezone: term,
  cancellationTerms: term,
  unresolved: items,
  constraints: items.optional(),
  targetDates: items.optional(),
  budget: items.optional(),
  quantities: items.optional(),
  laterWork: items.optional(),
})

const access = { room: credential, token: credential }
const read = z.strictObject({ action: z.literal('read'), ...access })
const revoke = z.strictObject({ action: z.literal('revoke'), ...access })

export const roomRequestSchema = z.union([
  z.strictObject({ action: z.literal('create'), questions: questionsSchema }),
  read,
  z.strictObject({ action: z.literal('respond'), ...access, answers: answersSchema }),
  revoke,
])

export const proposalRequestSchema = z.union([
  z.strictObject({ action: z.literal('create'), proposal: proposalPayloadSchema }),
  read,
  z.strictObject({ action: z.literal('respond'), ...access, decision: z.literal('agree') }),
  z.strictObject({
    action: z.literal('respond'),
    ...access,
    decision: z.literal('changes'),
    reason: filled(MAX_REASON_CHARS),
  }),
  revoke,
])

export const createdRoomSchema = z.strictObject({
  room: credential,
  owner: credential,
  guest: credential,
  expiresAt: z.number(),
})

const viewBase = {
  role: z.enum(['owner', 'guest']),
  expiresAt: z.number(),
  submitted: z.boolean(),
  respondedAt: z.number().optional(),
}

export const questionViewSchema = z.strictObject({
  ...viewBase,
  questions: questionsSchema,
  answers: z.array(z.string()).optional(),
})

export const proposalViewSchema = z.strictObject({
  ...viewBase,
  proposal: proposalPayloadSchema,
  response: z.strictObject({ decision: z.enum(['agree', 'changes']), reason: z.string() }).optional(),
})

export const okSchema = z.strictObject({ ok: z.literal(true) })

export type ProposalPayload = z.infer<typeof proposalPayloadSchema>
export type CreatedRoom = z.infer<typeof createdRoomSchema>
export type QuestionView = z.infer<typeof questionViewSchema>
export type ProposalView = z.infer<typeof proposalViewSchema>
export type RoomKind = 'room' | 'proposal'
