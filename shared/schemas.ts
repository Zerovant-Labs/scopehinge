import { z } from 'zod'
import { MAX_AI_CANDIDATES, MAX_SOURCE_CHARS, SCHEMA_VERSION } from './constants.ts'

export const reviewRequestSchema = z
  .object({
    requestId: z.string().min(1).max(120),
    revision: z.number().int().min(1).max(1_000_000),
    text: z
      .string()
      .max(MAX_SOURCE_CHARS)
      .refine((v) => v.trim().length > 0, { message: 'Request text cannot be blank.' }),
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

export const aiResponsePayloadSchema = z
  .object({
    candidates: z.array(aiCandidateSchema).max(MAX_AI_CANDIDATES),
  })
  .strict()

export const reviewApiResponseSchema = z
  .object({
    requestId: z.string().min(1).max(120),
    revision: z.number().int().min(1),
    candidates: z.array(aiCandidateSchema).max(MAX_AI_CANDIDATES),
  })
  .strict()

export const capabilitiesResponseSchema = z
  .object({
    aiEnabled: z.boolean(),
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
    exact: z.string().min(1).max(1000),
    prefix: z.string().max(48),
    suffix: z.string().max(48),
  })
  .strict()

export const pointSchema = z
  .object({
    id: z.string().min(1).max(120),
    kind: z.enum(['task', 'input', 'constraint', 'exclusion', 'date', 'style', 'decision']),
    label: z.string().min(1).max(300),
    status: z.enum(['confirmed', 'unclear', 'missing']),
    spans: z.array(spanSchema).max(20),
    owner: z.enum(['client', 'builder', 'shared', 'unknown']),
    phase: z.string().max(60).nullable(),
    polarity: z.enum(['positive', 'negative']),
    modality: z.enum(['explicit', 'uncertain', 'conditional', 'negative']),
    condition: z.string().max(200).nullable(),
    quantity: z.string().max(80).nullable(),
    unit: z.string().max(60).nullable(),
    subject: z.string().max(120).nullable(),
    affectedIds: z.array(z.string().min(1).max(120)).max(40),
    reason: z.string().max(400),
    origin: z.enum(['engine', 'manual', 'ai']),
  })
  .strict()

export const decisionSchema = z
  .object({
    id: z.string().min(1).max(120),
    field: z.string().min(1).max(120),
    pointIds: z.array(z.string().min(1).max(120)).max(20),
    affectedTaskIds: z.array(z.string().min(1).max(120)).max(30),
    prompt: z.string().min(1).max(300),
    privateReason: z.string().max(400),
    priorityTier: z.number().int().min(1).max(5),
    sourceOrder: z.number().int().min(0),
    applicable: z.boolean(),
    exampleKind: z.enum(['booking', 'clip', 'logo']).nullable(),
    responseIds: z.array(z.string().min(1).max(120)).max(20),
  })
  .strict()

export const calculationSchema = z
  .object({
    id: z.string().min(1).max(120),
    operands: z.array(z.string().min(1).max(120)).min(1).max(10),
    ruleId: z.string().min(1).max(120),
    supportingPointIds: z.array(z.string().min(1).max(120)).min(1).max(20),
    expression: z.string().min(1).max(160),
    result: z.string().min(1).max(120),
    unit: z.string().min(1).max(80),
  })
  .strict()

export const editSchema = z
  .object({
    id: z.string().min(1).max(120),
    targetId: z.string().min(1).max(120),
    priorText: z.string().max(600),
    nextText: z.string().max(600),
    changeKind: z.enum(['modify', 'add', 'omit', 'restore']),
    evidenceIds: z.array(z.string().min(1).max(120)).max(20),
    disposition: z.enum(['proposal', 'reviewedWording', 'omitted']),
    at: z.string().min(1).max(60),
    warning: z.string().max(400).nullable(),
  })
  .strict()

export const manualReplySchema = z
  .object({
    id: z.string().min(1).max(120),
    decisionId: z.string().min(1).max(120),
    sourceId: z.string().min(1).max(120),
    text: z.string().min(1).max(2000),
    prediction: z.string().max(600),
    comparison: z.enum(['same', 'different', 'still_open']),
    origin: z.literal('Entered by reviewer'),
    createdAt: z.string().min(1).max(60),
  })
  .strict()

export const dependencySchema = z
  .object({
    id: z.string().min(1).max(120),
    label: z.string().min(1).max(200),
    owner: z.enum(['client', 'builder', 'shared']),
    status: z.enum(['pending', 'received', 'not_applicable']),
  })
  .strict()

export const agreementTermsSchema = z
  .object({
    title: z.string().min(1).max(200),
    scope: z.array(z.string().min(1).max(300)).max(50),
    exclusions: z.array(z.string().min(1).max(300)).max(30),
    dependencies: z.array(dependencySchema).max(30),
    deliveryCriteria: z.string().max(600),
    revisionAllowance: z.string().max(200),
    priceAmount: z.string().max(40),
    priceCurrency: z.string().max(12),
    reviewPeriod: z.string().max(120),
    proposedDeadline: z.string().max(120),
    timezone: z.string().max(60),
    cancellationTerms: z.string().max(400),
    reviewer: z.string().max(160),
    disputeTerms: z.string().max(400),
    paymentMode: z.enum(['external', 'testnet_usdc']),
  })
  .strict()

const supportingExcerptsSchema = z.array(z.object({
  id: z.string().min(1).max(120),
  label: z.string().min(1).max(300),
  exact: z.string().max(500),
}).strict()).max(60)

export const agreementVersionSchema = z
  .object({
    id: z.string().min(1).max(120),
    versionNumber: z.number().int().min(1),
    parentVersionId: z.string().min(1).max(120).nullable(),
    status: z.enum(['draft', 'proposed', 'acknowledged_manual']),
    createdAt: z.string().min(1).max(60),
    digest: z.string().max(128).nullable(),
    terms: agreementTermsSchema,
    evidenceRefs: z.array(z.string().min(1).max(120)).max(60),
    supportingExcerpts: supportingExcerptsSchema.optional(),
    acknowledgedAt: z.string().max(60).nullable(),
  })
  .strict()

export const deliveryAttemptSchema = z
  .object({
    id: z.string().min(1).max(120),
    agreementVersionId: z.string().min(1).max(120),
    attemptNumber: z.number().int().min(1),
    checkIds: z.array(z.string().min(1).max(120)).max(40),
    previewUrl: z.string().max(500).nullable(),
    reviewSteps: z.string().max(2000),
    notes: z.string().max(2000),
    outcome: z.enum(['submitted', 'passed_reported', 'correction_requested', 'extra_proposed']),
    externalPaymentNote: z.string().max(400).nullable(),
    createdAt: z.string().min(1).max(60),
  })
  .strict()

export const sessionSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    id: z.string().min(1).max(120),
    title: z.string().max(160),
    sourceRevision: z.number().int().min(1),
    editRevision: z.number().int().min(0),
    sources: z.array(sourceSchema).max(60),
    points: z.array(pointSchema).max(120),
    decisions: z.array(decisionSchema).max(60),
    calculations: z.array(calculationSchema).max(20),
    edits: z.array(editSchema).max(120),
    selectedQuestionIds: z.array(z.string().min(1).max(120)).max(30),
    questionOverrides: z.record(z.string().min(1).max(120), z.string().max(400)),
    questionGreeting: z.string().max(300),
    checklistTicks: z.record(z.string().min(1).max(120), z.boolean()),
    manualReplies: z.array(manualReplySchema).max(60),
    privateNotes: z.string().max(4000),
    agreementVersions: z.array(agreementVersionSchema).max(30),
    deliveryAttempts: z.array(deliveryAttemptSchema).max(60),
    selectedPointId: z.string().min(1).max(120).nullable(),
    activeFilter: z.enum(['all', 'confirmed', 'unclear', 'missing']),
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

export type ReviewRequestInput = z.infer<typeof reviewRequestSchema>
export type AiCandidate = z.infer<typeof aiCandidateSchema>
export type ReviewApiResponse = z.infer<typeof reviewApiResponseSchema>
export type CapabilitiesResponse = z.infer<typeof capabilitiesResponseSchema>
export type PrivateExport = z.infer<typeof privateExportSchema>
export type SharedAgreementExport = z.infer<typeof sharedAgreementExportSchema>
