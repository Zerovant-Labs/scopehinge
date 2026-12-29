import type { ProposalPayload, RoomKind } from '../shared/room.ts'
import type { RoomState } from './env.d.ts'
import { jsonResponse } from './http.ts'

interface RoomRecord {
  kind: RoomKind
  owner: string
  guest: string
  expiresAt: number
  questions?: string[]
  proposal?: ProposalPayload
  answers?: string[]
  response?: { decision: 'agree' | 'changes'; reason: string }
  respondedAt?: number
}

export type RoomOperation =
  | ({ action: 'create' } & RoomRecord)
  | { action: 'cooldown'; claim: boolean; ms: number }
  | { action: 'release' }
  | { action: 'read'; token: string }
  | { action: 'revoke'; token: string }
  | { action: 'respond'; token: string; answers?: string[]; decision?: 'agree' | 'changes'; reason?: string }

export class QuestionRoom {
  private state: RoomState

  constructor(state: RoomState) {
    this.state = state
  }

  async fetch(request: Request): Promise<Response> {
    const op = (await request.json()) as RoomOperation
    const storage = this.state.storage
    if (op.action === 'release') {
      await this.destroy()
      return jsonResponse({ ok: true })
    }
    if (op.action === 'cooldown') {
      const until = (await storage.get<number>('until')) ?? 0
      const retryAfter = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      if (!retryAfter && op.claim) {
        await storage.put('until', Date.now() + op.ms)
        await storage.setAlarm(Date.now() + op.ms)
      }
      return jsonResponse({ retryAfter })
    }

    const record = await storage.get<RoomRecord>('record')

    if (op.action === 'create') {
      if (record) return jsonResponse({ error: 'Link already exists' }, 409)
      const { action, ...created } = op
      await storage.setAlarm(created.expiresAt)
      await storage.put('record', created)
      return jsonResponse({ ok: action === 'create' })
    }

    const gone = { error: 'This link is invalid, expired or closed' }
    if (!record) return jsonResponse(gone, 404)
    if (Date.now() >= record.expiresAt) {
      await this.destroy()
      return jsonResponse(gone, 410)
    }

    const role = op.token === record.owner ? 'owner' : op.token === record.guest ? 'guest' : null
    if (!role) return jsonResponse(gone, 404)

    if (op.action === 'read') {
      const content = record.kind === 'room' ? { questions: record.questions } : { proposal: record.proposal }
      return jsonResponse({
        role,
        expiresAt: record.expiresAt,
        submitted: record.respondedAt !== undefined,
        ...content,
        ...(role === 'owner'
          ? { answers: record.answers, response: record.response, respondedAt: record.respondedAt }
          : {}),
      })
    }

    if (role !== (op.action === 'revoke' ? 'owner' : 'guest')) {
      return jsonResponse({ error: 'This link cannot perform that action' }, 403)
    }

    if (op.action === 'revoke') {
      await this.destroy()
      return jsonResponse({ ok: true })
    }

    if (record.respondedAt !== undefined) {
      return jsonResponse({ error: 'A response has been received' }, 409)
    }
    if (op.answers && op.answers.length !== record.questions?.length) {
      return jsonResponse({ error: 'Expected one answer slot per question' }, 400)
    }
    await storage.put('record', {
      ...record,
      respondedAt: Date.now(),
      ...(op.decision ? { response: { decision: op.decision, reason: op.reason ?? '' } } : { answers: op.answers }),
    })
    return jsonResponse({ ok: true })
  }

  async alarm(): Promise<void> {
    await this.destroy()
  }

  private async destroy(): Promise<void> {
    await this.state.storage.deleteAlarm()
    await this.state.storage.deleteAll()
  }
}
