import { afterEach, describe, expect, it, vi } from 'vitest'
import { handleWorkerRequest, QuestionRoom } from '../../worker/index.ts'
import type { Env, RoomState } from '../../worker/env.d.ts'

function rooms() {
  const objects = new Map<string, QuestionRoom>()
  return {
    idFromName: (name: string) => name,
    get: (id: unknown) => {
      let room = objects.get(id as string)
      if (!room) {
        const data = new Map<string, unknown>()
        const storage = {
          get: async (k: string) => data.get(k),
          put: async (k: string, v: unknown) => void data.set(k, v),
          deleteAll: async () => data.clear(),
          setAlarm: async () => {},
          deleteAlarm: async () => {},
        }
        room = new QuestionRoom({ storage } as RoomState)
        objects.set(id as string, room)
      }
      const found = room
      return { fetch: (url: string, init: RequestInit) => found.fetch(new Request(url, init)) }
    },
  }
}

const env = (): Env => ({
  ASSETS: { fetch: async () => new Response('') },
  AI_ENABLED: 'true',
  GROQ_API_KEY: 'test-key',
  AI_LIMITER: { limit: async () => ({ success: true }) },
  ROOMS: rooms(),
})

const ask = (e: Env, host = 'https://scopehinge.example') =>
  handleWorkerRequest(
    new Request(`${host}/api/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId: 'r', revision: 1, text: 'Build a website' }),
    }),
    e,
  )

const groq = () =>
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    new Response(JSON.stringify({ choices: [{ message: { content: '{"candidates":[],"insights":[]}' } }] })),
  )

describe('AI cooldown', () => {
  afterEach(() => vi.restoreAllMocks())

  it('locks an IP after one success and reports it', async () => {
    groq()
    const e = env()
    expect((await ask(e)).status).toBe(200)
    expect((await ask(e)).status).toBe(429)
    const cap = await handleWorkerRequest(new Request('https://scopehinge.example/api/capabilities'), e)
    expect(((await cap.json()) as { retryAfter: number }).retryAfter).toBeGreaterThan(890)
  })

  it('does not lock after a provider failure or on localhost', async () => {
    const e = env()
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('', { status: 500 }))
    expect((await ask(e)).status).toBe(502)
    groq()
    expect((await ask(e)).status).toBe(200)
    expect((await ask(e, 'http://localhost:5173')).status).toBe(200)
    expect((await ask(e, 'http://localhost:5173')).status).toBe(200)
  })
})
