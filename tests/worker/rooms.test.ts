import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleWorkerRequest, QuestionRoom } from '../../worker/index.ts'
import type { Env, RoomState } from '../../worker/env.d.ts'
import { ROOM_TTL_MS } from '../../shared/room.ts'
import { buildProposalPayload, parseGuestFragment } from '../../src/io/rooms.ts'
import type { AgreementVersion } from '../../src/core/types.ts'

function makeEnv(overrides: Partial<Env> = {}) {
  const stores = new Map<string, Map<string, unknown>>()
  const rooms = new Map<string, QuestionRoom>()
  const gates = new Map<string, Promise<unknown>>()
  const env: Env = {
    ASSETS: { fetch: async () => new Response('SPA') },
    ROOM_LIMITER: { limit: async () => ({ success: true }) },
    ROOMS: {
      idFromName: (name) => name,
      get: (id) => {
        const name = id as string
        let room = rooms.get(name)
        if (!room) {
          const data = new Map<string, unknown>()
          stores.set(name, data)
          const storage: RoomState['storage'] = {
            get: async <T>(key: string) => data.get(key) as T | undefined,
            put: async (key, value) => void data.set(key, value),
            deleteAll: async () => data.clear(),
            setAlarm: async () => undefined,
            deleteAlarm: async () => undefined,
          }
          room = new QuestionRoom({ storage })
          rooms.set(name, room)
        }
        return {
          fetch: (url, init) => {
            const next = (gates.get(name) ?? Promise.resolve()).then(() => room.fetch(new Request(url, init)))
            gates.set(name, next.catch(() => undefined))
            return next
          },
        }
      },
    },
    ...overrides,
  }
  return { env, stores, rooms }
}

async function api(env: Env, path: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await handleWorkerRequest(
    new Request(`https://scopehinge.example/api/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    env,
  )
  expect(res.headers.get('Cache-Control')).toBe('no-store')
  return { status: res.status, json: (await res.json()) as Record<string, unknown> }
}

const questions = ['Which pages?', 'Which deadline?']

async function createRoom(env: Env) {
  const { status, json } = await api(env, 'room', { action: 'create', questions })
  expect(status).toBe(200)
  const { room, owner, guest } = json as { room: string; owner: string; guest: string }
  return { room, owner: { room, token: owner }, guest: { room, token: guest } }
}

const version: AgreementVersion = {
  id: 'v-1',
  versionNumber: 1,
  parentVersionId: null,
  status: 'proposed',
  createdAt: '2026-12-28T00:00:00.000Z',
  digest: null,
  evidenceRefs: ['SENTINEL_REF'],
  supportingExcerpts: [{ id: 'p', label: 'x', exact: 'SENTINEL_SOURCE' }],
  acknowledgedAt: null,
  terms: {
    title: 'Site',
    scope: ['Landing page'],
    exclusions: ['No blog'],
    dependencies: [{ id: 'SENTINEL_DEP', label: 'Copy', owner: 'client', status: 'pending' }],
    deliveryCriteria: 'Loads on a phone',
    revisionAllowance: '',
    priceAmount: '',
    priceCurrency: '',
    reviewPeriod: '',
    proposedDeadline: '',
    timezone: '',
    cancellationTerms: '',
    reviewer: 'SENTINEL_REVIEWER',
    disputeTerms: 'SENTINEL_DISPUTE',
    paymentMode: 'testnet_usdc',
  },
}

describe('client link rooms', () => {
  afterEach(() => vi.useRealTimers())

  it('hides answers from the guest and accepts only the first submission', async () => {
    const { env } = makeEnv()
    const { guest, owner } = await createRoom(env)

    const results = await Promise.all(
      ['first', 'second'].map((a) => api(env, 'room', { action: 'respond', ...guest, answers: [a, ''] })),
    )
    expect(results.map((r) => r.status).sort()).toEqual([200, 409])

    const guestView = await api(env, 'room', { action: 'read', ...guest })
    expect(guestView.json).toMatchObject({ role: 'guest', submitted: true, questions })
    expect(guestView.json).not.toHaveProperty('answers')

    const ownerView = await api(env, 'room', { action: 'read', ...owner })
    const winner = results[0]?.status === 200 ? 'first' : 'second'
    expect(ownerView.json.answers).toEqual([winner, ''])
  })

  it('enforces roles, slots, kinds and revocation', async () => {
    const { env } = makeEnv()
    const { guest, owner } = await createRoom(env)

    expect((await api(env, 'room', { action: 'respond', ...owner, answers: ['a', ''] })).status).toBe(403)
    expect((await api(env, 'room', { action: 'revoke', ...guest })).status).toBe(403)
    expect((await api(env, 'room', { action: 'respond', ...guest, answers: ['only one'] })).status).toBe(400)
    expect((await api(env, 'room', { action: 'respond', ...guest, answers: [' ', ''] })).status).toBe(400)
    expect((await api(env, 'room', { action: 'read', room: guest.room, token: '0'.repeat(32) })).status).toBe(404)
    expect((await api(env, 'proposal', { action: 'read', ...owner })).status).toBe(404)

    expect((await api(env, 'room', { action: 'revoke', ...owner })).status).toBe(200)
    expect((await api(env, 'room', { action: 'read', ...guest })).status).toBe(404)
  })

  it('expires after 72 hours on access and by alarm', async () => {
    vi.useFakeTimers()
    const { env, stores, rooms } = makeEnv()
    const first = await createRoom(env)
    await createRoom(env)
    vi.advanceTimersByTime(ROOM_TTL_MS)

    expect((await api(env, 'room', { action: 'respond', ...first.guest, answers: ['a', ''] })).status).toBe(410)
    for (const room of rooms.values()) await room.alarm()
    for (const data of stores.values()) expect(data.size).toBe(0)
  })

  it('rejects bad requests and degrades without bindings', async () => {
    const { env } = makeEnv()
    const create = { action: 'create', questions }
    expect((await api(env, 'room', create, { Origin: 'https://evil.example' })).status).toBe(403)
    expect((await api(env, 'room', create, { 'Content-Type': 'text/plain' })).status).toBe(415)
    expect((await api(env, 'room', '{bad')).status).toBe(400)
    expect((await api(env, 'room', 'x'.repeat(49 * 1024))).status).toBe(413)
    expect((await api(env, 'room', { ...create, source: 'SENTINEL' })).status).toBe(400)
    expect((await api(env, 'room', { action: 'create', questions: ['A  b?', 'A b?'] })).status).toBe(400)
    expect((await api(env, 'room', { action: 'create', questions: Array(11).fill(0).map((_, i) => `q${i}`) })).status).toBe(400)
    expect((await api(env, 'room', { action: 'create', questions: ['q'.repeat(401)] })).status).toBe(400)
    expect((await api(makeEnv({ ROOMS: undefined }).env, 'room', create)).status).toBe(503)
    expect((await api(makeEnv({ ROOM_LIMITER: undefined }).env, 'room', create)).status).toBe(503)
    const limited = makeEnv({ ROOM_LIMITER: { limit: async () => ({ success: false }) } }).env
    expect((await api(limited, 'room', create)).status).toBe(429)
  })

  it('shares only allowlisted proposal fields and takes one response', async () => {
    const { env } = makeEnv()
    const proposal = buildProposalPayload(version, ['Fee'])
    expect(JSON.stringify(proposal)).not.toContain('SENTINEL')
    expect(JSON.stringify(proposal)).not.toContain('testnet')

    const leak = { ...proposal, notes: 'SENTINEL_NOTE' }
    expect((await api(env, 'proposal', { action: 'create', proposal: leak })).status).toBe(400)

    const { json } = await api(env, 'proposal', { action: 'create', proposal })
    const room = json.room as string
    const guest = { room, token: json.guest as string }
    const owner = { room, token: json.owner as string }

    expect((await api(env, 'proposal', { action: 'respond', ...guest, decision: 'changes' })).status).toBe(400)
    const changes = { action: 'respond', ...guest, decision: 'changes', reason: 'Add a blog' }
    expect((await api(env, 'proposal', changes)).status).toBe(200)
    expect((await api(env, 'proposal', { action: 'respond', ...guest, decision: 'agree' })).status).toBe(409)

    const guestView = await api(env, 'proposal', { action: 'read', ...guest })
    expect(guestView.json).not.toHaveProperty('response')
    expect((await api(env, 'proposal', { action: 'read', ...owner })).json).toMatchObject({
      proposal: { versionId: 'v-1', versionNumber: 1 },
      response: { decision: 'changes', reason: 'Add a blog' },
    })
  })

  it('parses only well-formed guest fragments', () => {
    const id = 'a'.repeat(32)
    expect(parseGuestFragment(`#${id}.${id}`)).toEqual({ room: id, token: id })
    expect(parseGuestFragment('#abc.def')).toBeNull()
  })
})
