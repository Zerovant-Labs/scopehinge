import type { z } from 'zod'
import {
  createdRoomSchema,
  okSchema,
  proposalPayloadSchema,
  proposalViewSchema,
  questionViewSchema,
} from '../../shared/room.ts'
import type { CreatedRoom, ProposalPayload, ProposalView, QuestionView, RoomKind } from '../../shared/room.ts'
import type { AgreementVersion } from '../core/types.ts'

export type RoomErrorCode =
  | 'invalid'
  | 'gone'
  | 'forbidden'
  | 'already_submitted'
  | 'rate_limited'
  | 'unavailable'
  | 'network'

export type RoomResult<T> = { ok: true; value: T } | { ok: false; code: RoomErrorCode; message: string }

export interface RoomAccess {
  room: string
  token: string
}

export type ProposalReply = { decision: 'agree' } | { decision: 'changes'; reason: string }

const ERRORS: Record<RoomErrorCode, string> = {
  invalid: 'The server rejected this request. Check the length of each field.',
  gone: 'This link is invalid, expired or closed.',
  forbidden: 'This link cannot perform that action.',
  already_submitted: 'A response has been received.',
  rate_limited: 'Too many requests. Wait a minute, then retry.',
  unavailable: 'Client links are unavailable right now. Copy the message and record the reply manually.',
  network: 'Could not reach the server. Check the connection, then check the status before retrying.',
}

const STATUS_CODES: Record<number, RoomErrorCode> = {
  400: 'invalid',
  403: 'forbidden',
  404: 'gone',
  409: 'already_submitted',
  410: 'gone',
  413: 'invalid',
  415: 'invalid',
  429: 'rate_limited',
}

const failure = (code: RoomErrorCode) => ({ ok: false as const, code, message: ERRORS[code] })

async function call<T>(kind: RoomKind, body: unknown, schema: z.ZodType<T>, signal?: AbortSignal): Promise<RoomResult<T>> {
  const timeout = AbortSignal.timeout(10_000)
  try {
    const res = await fetch(`/api/${kind}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    if (!res.ok) return failure(STATUS_CODES[res.status] ?? 'unavailable')
    const parsed = schema.safeParse(await res.json())
    return parsed.success ? { ok: true, value: parsed.data } : failure('unavailable')
  } catch {
    return failure('network')
  }
}

export function createQuestionRoom(questions: string[], signal?: AbortSignal): Promise<RoomResult<CreatedRoom>> {
  return call('room', { action: 'create', questions }, createdRoomSchema, signal)
}

export function readQuestionRoom(access: RoomAccess, signal?: AbortSignal): Promise<RoomResult<QuestionView>> {
  return call('room', { action: 'read', ...access }, questionViewSchema, signal)
}

export function submitAnswers(access: RoomAccess, answers: string[], signal?: AbortSignal) {
  return call('room', { action: 'respond', ...access, answers }, okSchema, signal)
}

export function createProposalRoom(proposal: ProposalPayload, signal?: AbortSignal): Promise<RoomResult<CreatedRoom>> {
  return call('proposal', { action: 'create', proposal }, createdRoomSchema, signal)
}

export function readProposalRoom(access: RoomAccess, signal?: AbortSignal): Promise<RoomResult<ProposalView>> {
  return call('proposal', { action: 'read', ...access }, proposalViewSchema, signal)
}

export function respondToProposal(access: RoomAccess, reply: ProposalReply, signal?: AbortSignal) {
  return call('proposal', { action: 'respond', ...access, ...reply }, okSchema, signal)
}

export function revokeRoom(kind: RoomKind, access: RoomAccess, signal?: AbortSignal) {
  return call(kind, { action: 'revoke', ...access }, okSchema, signal)
}

export function guestLink(origin: string, kind: RoomKind, created: CreatedRoom): string {
  return `${origin}/${kind === 'room' ? 'respond' : 'proposal'}#${created.room}.${created.guest}`
}

export function parseGuestFragment(hash: string): RoomAccess | null {
  const match = /^#?([0-9a-f]{32})\.([0-9a-f]{32})$/.exec(hash)
  const [, room, token] = match ?? []
  return room && token ? { room, token } : null
}

export function buildProposalPayload(version: AgreementVersion, unresolved: string[]): ProposalPayload {
  const terms = version.terms
  const of = (kind: string) => (terms.items ?? []).filter((i) => i.kind === kind).map((i) => i.text)
  return proposalPayloadSchema.parse({
    versionId: version.id,
    versionNumber: version.versionNumber,
    title: terms.title,
    scope: terms.scope,
    exclusions: terms.exclusions,
    dependencies: terms.dependencies.map(({ label, owner, status }) => ({ label, owner, status })),
    deliveryCriteria: terms.deliveryCriteria,
    revisionAllowance: terms.revisionAllowance,
    priceAmount: terms.priceAmount,
    priceCurrency: terms.priceCurrency,
    reviewPeriod: terms.reviewPeriod,
    proposedDeadline: terms.proposedDeadline,
    timezone: terms.timezone,
    cancellationTerms: terms.cancellationTerms,
    unresolved: [...of('open'), ...unresolved],
    constraints: of('constraint'),
    targetDates: of('date'),
    budget: of('budget'),
    quantities: of('quantity'),
    laterWork: of('later'),
  })
}
