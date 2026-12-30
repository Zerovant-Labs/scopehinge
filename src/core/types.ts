export type SourceOrigin = 'pasted' | 'composed' | 'manualReply'

export interface Source {
  id: string
  revision: number
  origin: SourceOrigin
  raw: string
  createdAt: string
}

export interface Span {
  sourceId: string
  revision: number
  start: number
  end: number
  exact: string
  prefix: string
  suffix: string
}

export type PointKind =
  | 'task'
  | 'input'
  | 'constraint'
  | 'exclusion'
  | 'date'
  | 'style'
  | 'decision'

export type PointStatus = 'confirmed' | 'unclear' | 'missing'
export type PointOwner = 'client' | 'builder' | 'shared' | 'unknown'
export type PointPolarity = 'positive' | 'negative'
export type PointModality = 'explicit' | 'uncertain' | 'conditional' | 'negative'

export interface Point {
  id: string
  kind: PointKind
  label: string
  status: PointStatus
  spans: Span[]
  owner: PointOwner
  phase: string | null
  polarity: PointPolarity
  modality: PointModality
  condition: string | null
  quantity: string | null
  unit: string | null
  subject: string | null
  affectedIds: string[]
  reason: string
  origin: 'engine' | 'manual' | 'ai'
}

export type ExampleKind = 'booking' | 'clip' | 'logo'

export interface Decision {
  id: string
  field: string
  pointIds: string[]
  affectedTaskIds: string[]
  prompt: string
  privateReason: string
  priorityTier: number
  sourceOrder: number
  applicable: boolean
  exampleKind: ExampleKind | null
  responseIds: string[]
}

export interface Calculation {
  id: string
  operands: string[]
  ruleId: string
  supportingPointIds: string[]
  expression: string
  result: string
  unit: string
}

export type EditDisposition = 'proposal' | 'reviewedWording' | 'omitted'

export interface Edit {
  id: string
  targetId: string
  priorText: string
  nextText: string
  changeKind: 'modify' | 'add' | 'omit' | 'restore'
  evidenceIds: string[]
  disposition: EditDisposition
  at: string
  warning: string | null
}

export interface ManualReply {
  id: string
  decisionId: string
  sourceId: string
  text: string
  prediction: string
  comparison: 'same' | 'different' | 'still_open'
  origin: 'Entered by reviewer' | 'Received by link'
  createdAt: string
  question?: string
  roomId?: string
}

export type AnswerDestination = 'deliverable' | 'input' | 'constraint' | 'exclusion'

export interface Application {
  id: string
  replyId: string
  decisionId: string
  addedPointIds: string[]
  supersededPointIds: string[]
  calculationIds: string[]
  clearedTicks: string[]
  toggledDecisionIds: string[]
  addedDecisionIds: string[]
  appliedAt: string
}

export interface ProposalResponse {
  id: string
  versionId: string
  roomId: string
  decision: 'agrees' | 'changes'
  reason: string
  respondedAt: string
}

export interface DeliveryDraft {
  previewUrl: string
  reviewSteps: string
  notes: string
  checkIds: string[]
}

export interface Drafts {
  brief?: { text: string; baseText: string }
  ack?: { draft: string; scope: string }
  agreement?: Record<string, Partial<AgreementTerms>>
  delivery?: Record<string, DeliveryDraft>
  replies?: Record<string, string>
}

export interface DependencyItem {
  id: string
  label: string
  owner: 'client' | 'builder' | 'shared'
  status: 'pending' | 'received' | 'not_applicable'
}

export interface SnapshotItem {
  id: string
  kind: 'deliverable' | 'input' | 'exclusion' | 'constraint' | 'date' | 'budget' | 'quantity' | 'later' | 'open'
  text: string
  quantity: string | null
  unit: string | null
  phase: string | null
}

export interface AgreementTerms {
  items?: SnapshotItem[]
  title: string
  scope: string[]
  exclusions: string[]
  dependencies: DependencyItem[]
  deliveryCriteria: string
  revisionAllowance: string
  priceAmount: string
  priceCurrency: string
  reviewPeriod: string
  proposedDeadline: string
  timezone: string
  cancellationTerms: string
  reviewer: string
  disputeTerms: string
  paymentMode: 'external' | 'testnet_usdc'
}

export interface AgreementVersion {
  id: string
  versionNumber: number
  parentVersionId: string | null
  status: 'draft' | 'proposed' | 'acknowledged_manual'
  createdAt: string
  digest: string | null
  terms: AgreementTerms
  evidenceRefs: string[]
  supportingExcerpts?: { id: string; label: string; exact: string }[]
  acknowledgedAt: string | null
  basis?: string
}

export interface DeliveryAttempt {
  id: string
  agreementVersionId: string
  attemptNumber: number
  checkIds: string[]
  previewUrl: string | null
  reviewSteps: string
  notes: string
  outcome: 'submitted' | 'passed_reported' | 'correction_requested' | 'extra_proposed'
  externalPaymentNote: string | null
  createdAt: string
}

export type StatusFilter = 'all' | 'confirmed' | 'unclear' | 'missing'

export interface Session {
  schemaVersion: 1
  id: string
  title: string
  sourceRevision: number
  editRevision: number
  sources: Source[]
  points: Point[]
  decisions: Decision[]
  calculations: Calculation[]
  edits: Edit[]
  selectedQuestionIds: string[]
  questionOverrides: Record<string, string>
  questionGreeting: string
  checklistTicks: Record<string, boolean>
  manualReplies: ManualReply[]
  privateNotes: string
  agreementVersions: AgreementVersion[]
  deliveryAttempts: DeliveryAttempts
  selectedPointId: string | null
  activeFilter: StatusFilter
  applications?: Application[]
  proposalResponses?: ProposalResponse[]
  backgroundStarts?: number[]
  drafts?: Drafts
}

export type DeliveryAttempts = DeliveryAttempt[]

export interface ProjectedLine {
  id: string
  text: string
  supportingIds: string[]
  checked?: boolean
  kind: 'scope' | 'input' | 'constraint' | 'exclusion' | 'later' | 'open' | 'proposal' | 'calculation'
}

export interface Projection {
  title: string
  overview: string
  builderTasks: ProjectedLine[]
  clientInputs: ProjectedLine[]
  constraints: ProjectedLine[]
  exclusions: ProjectedLine[]
  laterWork: ProjectedLine[]
  calculations: ProjectedLine[]
  openItems: ProjectedLine[]
  proposals: ProjectedLine[]
  warnings: string[]
  selectedQuestions: Array<{ id: string; text: string; privateReason: string; exampleKind: ExampleKind | null }>
  selectedMessage: string
  briefText: string
  checklistText: string
}

export interface Clause {
  start: number
  end: number
  text: string
  normalized: string
  index: number
}

export interface EngineDeps {
  createId: (prefix: string) => string
  now: () => string
}

export interface EngineResult {
  source: Source
  title: string
  points: Point[]
  decisions: Decision[]
  calculations: Calculation[]
  selectedQuestionIds: string[]
  domain: DomainKind
}

export type DomainKind = 'booking' | 'web' | 'video' | 'design' | 'commerce' | 'general'
