import { z } from 'zod'
import { MAX_AI_CANDIDATES, MAX_RECORDS, MAX_SOURCE_CHARS, MAX_TEXT_CHARS, PROJECT_ENVELOPE_VERSION, SCHEMA_VERSION } from './constants.ts'

export const reviewRequestSchema = z
  .object({
    requestId: z.string().min(1).max(120),
    revision: z.number().int().min(1).max(1_000_000),
    text: z
      .string()
      .max(MAX_SOURCE_CHARS)
      .refine((v) => v.trim().length > 0, { message: 'Request text cannot be blank.' }),
    context: z
      .strictObject({
        confirmed: z.array(z.string().max(200)).max(30),
        excluded: z.array(z.string().max(200)).max(30),
        openQuestions: z.array(z.string().max(400)).max(10),
      })
      .optional(),
  })
  .strict()

export const aiCandidateSchema = z
  .object({
    exactQuote: z.string().min(1).max(400),
    label: z.string().min(1).max(180),
    kind: z.enum(['task', 'input', 'constraint', 'exclusion', 'date', 'style']),
    owner: z.enum(['client', 'builder', 'unknown']),
    modality: z.enum(['explicit', 'uncertain', 'conditional', 'negative']),
    contextBefore: z.string().max(80),
    contextAfter: z.string().max(80),
  })
  .strict()

export const aiInsightSchema = z.strictObject({
  question: z.string().min(1).max(400),
  whyItMatters: z.string().max(600),
  suggestedResolution: z.string().max(600),
  proposalWording: z.string().max(600),
})

export const aiResponsePayloadSchema = z
  .object({
    candidates: z.array(aiCandidateSchema).max(MAX_AI_CANDIDATES),
    insights: z.array(aiInsightSchema).max(8).default([]),
  })
  .strict()

export const reviewApiResponseSchema = z
  .object({
    requestId: z.string().min(1).max(120),
    revision: z.number().int().min(1),
    candidates: z.array(aiCandidateSchema).max(MAX_AI_CANDIDATES),
    insights: z.array(aiInsightSchema).max(8).default([]),
  })
  .strict()

export const capabilitiesResponseSchema = z
  .object({
    aiEnabled: z.boolean(),
    retryAfter: z.number().int().min(0).optional(),
    model: z.string().min(1).max(120),
  })
  .strict()

export const sourceSchema = z
  .object({
    id: z.string().min(1).max(120),
    revision: z.number().int().min(1),
    origin: z.enum(['pasted', 'composed', 'manualReply']),
    raw: z.string().max(MAX_SOURCE_CHARS * 2),
    createdAt: z.string().min(1).max(60),
  })
  .strict()

export const spanSchema = z
  .object({
    sourceId: z.string().min(1).max(120),
    revision: z.number().int().min(1),
    start: z.number().int().min(0),
    end: z.number().int().min(0),
    exact: z.string().min(1).max(MAX_TEXT_CHARS),
    prefix: z.string().max(48),
    suffix: z.string().max(48),
  })
  .strict()

export const pointSchema = z
  .object({
    id: z.string().min(1).max(120),
    kind: z.enum(['task', 'input', 'constraint', 'exclusion', 'date', 'style', 'decision']),
    label: z.string().min(1).max(MAX_TEXT_CHARS),
    status: z.enum(['confirmed', 'unclear', 'missing']),
    spans: z.array(spanSchema).max(MAX_RECORDS),
    owner: z.enum(['client', 'builder', 'shared', 'unknown']),
    phase: z.string().max(60).nullable(),
    polarity: z.enum(['positive', 'negative']),
    modality: z.enum(['explicit', 'uncertain', 'conditional', 'negative']),
    condition: z.string().max(MAX_TEXT_CHARS).nullable(),
    quantity: z.string().max(80).nullable(),
    unit: z.string().max(60).nullable(),
    subject: z.string().max(120).nullable(),
    affectedIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(40),
    reason: z.string().max(MAX_TEXT_CHARS),
    origin: z.enum(['engine', 'manual', 'ai']),
  })
  .strict()

export const decisionSchema = z
  .object({
    id: z.string().min(1).max(120),
    field: z.string().min(1).max(120),
    pointIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(20),
    affectedTaskIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(30),
    prompt: z.string().min(1).max(MAX_TEXT_CHARS),
    privateReason: z.string().max(MAX_TEXT_CHARS),
    priorityTier: z.number().int().min(1).max(5),
    sourceOrder: z.number().int().min(0),
    applicable: z.boolean(),
    exampleKind: z.enum(['booking', 'clip', 'logo']).nullable(),
    responseIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(20),
  })
  .strict()

export const calculationSchema = z
  .object({
    id: z.string().min(1).max(120),
    operands: z.array(z.string().min(1).max(MAX_RECORDS)).min(1).max(10),
    ruleId: z.string().min(1).max(120),
    supportingPointIds: z.array(z.string().min(1).max(MAX_RECORDS)).min(1).max(20),
    expression: z.string().min(1).max(MAX_TEXT_CHARS),
    result: z.string().min(1).max(120),
    unit: z.string().min(1).max(80),
  })
  .strict()

export const editSchema = z
  .object({
    id: z.string().min(1).max(120),
    targetId: z.string().min(1).max(120),
    priorText: z.string().max(MAX_TEXT_CHARS),
    nextText: z.string().max(MAX_TEXT_CHARS),
    changeKind: z.enum(['modify', 'add', 'omit', 'restore']),
    evidenceIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(20),
    disposition: z.enum(['proposal', 'reviewedWording', 'omitted']),
    at: z.string().min(1).max(60),
    warning: z.string().max(MAX_TEXT_CHARS).nullable(),
  })
  .strict()

export const manualReplySchema = z
  .object({
    id: z.string().min(1).max(120),
    decisionId: z.string().min(1).max(120),
    sourceId: z.string().min(1).max(120),
    text: z.string().max(MAX_TEXT_CHARS),
    prediction: z.string().max(MAX_TEXT_CHARS),
    comparison: z.enum(['same', 'different', 'still_open']),
    origin: z.enum(['Entered by reviewer', 'Received by link']),
    createdAt: z.string().min(1).max(60),
    question: z.string().max(MAX_TEXT_CHARS).optional(),
    roomId: z.string().max(120).optional(),
  })
  .strict()

export const dependencySchema = z
  .object({
    id: z.string().min(1).max(120),
    label: z.string().min(1).max(MAX_TEXT_CHARS),
    owner: z.enum(['client', 'builder', 'shared']),
    status: z.enum(['pending', 'received', 'not_applicable']),
  })
  .strict()

const snapshotItemSchema = z.strictObject({
  id: z.string().min(1).max(120),
  kind: z.enum(['deliverable', 'input', 'exclusion', 'constraint', 'date', 'budget', 'quantity', 'later', 'open']),
  text: z.string().min(1).max(MAX_TEXT_CHARS),
  quantity: z.string().max(80).nullable(),
  unit: z.string().max(80).nullable(),
  phase: z.string().max(60).nullable(),
})

export const agreementTermsSchema = z
  .object({
    items: z.array(snapshotItemSchema).max(MAX_RECORDS).optional(),
    title: z.string().min(1).max(MAX_TEXT_CHARS),
    scope: z.array(z.string().min(1).max(MAX_TEXT_CHARS)).max(MAX_RECORDS),
    exclusions: z.array(z.string().min(1).max(MAX_TEXT_CHARS)).max(MAX_RECORDS),
    dependencies: z.array(dependencySchema).max(MAX_RECORDS),
    deliveryCriteria: z.string().max(MAX_TEXT_CHARS),
    revisionAllowance: z.string().max(MAX_TEXT_CHARS),
    priceAmount: z.string().max(40),
    priceCurrency: z.string().max(12),
    reviewPeriod: z.string().max(120),
    proposedDeadline: z.string().max(120),
    timezone: z.string().max(60),
    cancellationTerms: z.string().max(MAX_TEXT_CHARS),
    reviewer: z.string().max(MAX_TEXT_CHARS),
    disputeTerms: z.string().max(MAX_TEXT_CHARS),
    paymentMode: z.enum(['external', 'testnet_usdc']),
  })
  .strict()

const supportingExcerptsSchema = z.array(z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(MAX_TEXT_CHARS),
  exact: z.string().max(MAX_TEXT_CHARS),
}).strict()).max(MAX_RECORDS)

export const agreementVersionSchema = z
  .object({
    id: z.string().min(1).max(120),
    versionNumber: z.number().int().min(1),
    parentVersionId: z.string().min(1).max(120).nullable(),
    status: z.enum(['draft', 'proposed', 'acknowledged_manual']),
    createdAt: z.string().min(1).max(60),
    digest: z.string().max(128).nullable(),
    terms: agreementTermsSchema,
    evidenceRefs: z.array(z.string().min(1).max(MAX_RECORDS)).max(60),
    supportingExcerpts: supportingExcerptsSchema.optional(),
    acknowledgedAt: z.string().max(60).nullable(),
    basis: z.string().max(MAX_TEXT_CHARS * 8).optional(),
  })
  .strict()

export const deliveryAttemptSchema = z
  .object({
    id: z.string().min(1).max(120),
    agreementVersionId: z.string().min(1).max(120),
    attemptNumber: z.number().int().min(1),
    checkIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(40),
    previewUrl: z.string().max(MAX_TEXT_CHARS).nullable(),
    reviewSteps: z.string().max(MAX_TEXT_CHARS),
    notes: z.string().max(MAX_TEXT_CHARS),
    outcome: z.enum(['submitted', 'passed_reported', 'correction_requested', 'extra_proposed']),
    externalPaymentNote: z.string().max(MAX_TEXT_CHARS).nullable(),
    createdAt: z.string().min(1).max(60),
  })
  .strict()

const idSchema = z.string().min(1).max(120)

const applicationSchema = z.object({
  id: idSchema,
  replyId: idSchema,
  decisionId: idSchema,
  addedPointIds: z.array(z.string().min(1).max(120)).max(MAX_RECORDS),
  supersededPointIds: z.array(z.string().min(1).max(120)).max(MAX_RECORDS),
  calculationIds: z.array(z.string().min(1).max(120)).max(MAX_RECORDS),
  clearedTicks: z.array(z.string().min(1).max(120)).max(MAX_RECORDS),
  toggledDecisionIds: z.array(idSchema).max(MAX_RECORDS),
  addedDecisionIds: z.array(idSchema).max(MAX_RECORDS),
  appliedAt: z.string().max(60),
}).strict()

const proposalResponseSchema = z.object({
  id: idSchema,
  versionId: idSchema,
  roomId: z.string().max(120),
  decision: z.enum(['agrees', 'changes']),
  reason: z.string().max(MAX_TEXT_CHARS),
  respondedAt: z.string().max(60),
}).strict()

const draftsSchema = z.object({
  brief: z.object({ text: z.string().max(MAX_TEXT_CHARS * 8), baseText: z.string().max(MAX_TEXT_CHARS * 8) }).strict().optional(),
  ack: z.object({ draft: z.string().max(MAX_TEXT_CHARS * 8), scope: z.string().max(MAX_TEXT_CHARS * 8) }).strict().optional(),
  agreement: z.record(z.string().max(120), agreementTermsSchema.partial()).optional(),
  delivery: z.record(z.string().max(120), z.object({
    previewUrl: z.string().max(MAX_TEXT_CHARS),
    reviewSteps: z.string().max(MAX_TEXT_CHARS),
    notes: z.string().max(MAX_TEXT_CHARS),
    checkIds: z.array(z.string().min(1).max(120)).max(MAX_RECORDS),
  }).strict()).optional(),
  replies: z.record(z.string().max(120), z.string().max(MAX_TEXT_CHARS)).optional(),
}).strict()

export const sessionSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: z.string().min(1).max(120),
    title: z.string().max(MAX_TEXT_CHARS),
    sourceRevision: z.number().int().min(1),
    editRevision: z.number().int().min(0),
    sources: z.array(sourceSchema).max(MAX_RECORDS),
    points: z.array(pointSchema).max(MAX_RECORDS),
    decisions: z.array(decisionSchema).max(MAX_RECORDS),
    calculations: z.array(calculationSchema).max(MAX_RECORDS),
    edits: z.array(editSchema).max(MAX_RECORDS),
    selectedQuestionIds: z.array(z.string().min(1).max(MAX_RECORDS)).max(30),
    questionOverrides: z.record(z.string().min(1).max(120), z.string().max(MAX_TEXT_CHARS)),
    questionGreeting: z.string().max(MAX_TEXT_CHARS),
    checklistTicks: z.record(z.string().min(1).max(120), z.boolean()),
    manualReplies: z.array(manualReplySchema).max(MAX_RECORDS),
    privateNotes: z.string().max(4000),
    agreementVersions: z.array(agreementVersionSchema).max(MAX_RECORDS),
    deliveryAttempts: z.array(deliveryAttemptSchema).max(MAX_RECORDS),
    selectedPointId: z.string().min(1).max(120).nullable(),
    activeFilter: z.enum(['all', 'confirmed', 'unclear', 'missing']),
    applications: z.array(applicationSchema).max(MAX_RECORDS).optional(),
    proposalResponses: z.array(proposalResponseSchema).max(MAX_RECORDS).optional(),
    backgroundStarts: z.array(z.number().int().min(0)).max(MAX_RECORDS).optional(),
    drafts: draftsSchema.optional(),
  })
  .strict()

export const privateExportSchema = z
  .object({
    kind: z.literal('scopehinge-private-review'),
    schemaVersion: z.literal(SCHEMA_VERSION),
    createdAt: z.string().min(1).max(60),
    data: sessionSchema,
  })
  .strict()

export const sharedAgreementExportSchema = z
  .object({
    kind: z.literal('scopehinge-shared-agreement'),
    schemaVersion: z.literal(SCHEMA_VERSION),
    createdAt: z.string().min(1).max(60),
    data: z
      .object({
        agreement: agreementVersionSchema.omit({ supportingExcerpts: true }),
        supportingExcerpts: supportingExcerptsSchema,
      })
      .strict(),
  })
  .strict()

export const projectEnvelopeSchema = z
  .object({
    kind: z.literal('scopehinge-project'),
    envelopeVersion: z.literal(PROJECT_ENVELOPE_VERSION),
    name: z.string().max(MAX_TEXT_CHARS),
    revision: z.number().int().min(1),
    savedAt: z.string().min(1).max(60),
    draftInput: z.string().max(MAX_SOURCE_CHARS * 2),
    session: sessionSchema,
  })
  .strict()

export type ProjectEnvelope = z.infer<typeof projectEnvelopeSchema>
export type AiInsight = z.infer<typeof aiInsightSchema>
export type ReviewRequestInput = z.infer<typeof reviewRequestSchema>
export type AiCandidate = z.infer<typeof aiCandidateSchema>
export type ReviewApiResponse = z.infer<typeof reviewApiResponseSchema>
export type CapabilitiesResponse = z.infer<typeof capabilitiesResponseSchema>
export type PrivateExport = z.infer<typeof privateExportSchema>
export type SharedAgreementExport = z.infer<typeof sharedAgreementExportSchema>
