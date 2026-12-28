import { describe, expect, it, vi, afterEach } from 'vitest'
import { handleWorkerRequest } from '../../worker/index.ts'
import type { Env } from '../../worker/env.d.ts'
import { WORKER_AI_TIMEOUT_MS } from '../../shared/constants.ts'

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    ASSETS: {
      fetch: async () => new Response('<html>SPA</html>', { headers: { 'Content-Type': 'text/html' } }),
    },
    AI_ENABLED: 'false',
    GROQ_MODEL: 'openai/gpt-oss-20b',
    AI_LIMITER: { limit: async () => ({ success: true }) },
    ...overrides,
  }
}

describe('ScopeHinge Worker API', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('returns aiEnabled=false and no secrets on GET /api/capabilities when disabled', async () => {
    const res = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/capabilities'),
      makeEnv(),
    )
    expect(res.status).toBe(200)
    expect(res.headers.get('Cache-Control')).toBe('no-store')
    const json = (await res.json()) as { aiEnabled: boolean; model: string }
    expect(json).toEqual({ aiEnabled: false, model: 'openai/gpt-oss-20b' })
  })

  it('returns JSON 404 for unknown /api/* routes instead of SPA HTML', async () => {
    const res = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/unknown'),
      makeEnv(),
    )
    expect(res.status).toBe(404)
    expect(res.headers.get('Content-Type')).toContain('application/json')
  })

  it('reports disabled capabilities when rate limiting is missing', async () => {
    const env = makeEnv({ AI_ENABLED: 'true', GROQ_API_KEY: 'test-key', AI_LIMITER: undefined })
    const response = await handleWorkerRequest(new Request('https://scopehinge.example/api/capabilities'), env)
    expect(await response.json()).toMatchObject({ aiEnabled: false })
  })

  it('aborts a stalled provider request', async () => {
    vi.useFakeTimers()
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation((_url, options) => new Promise((_, reject) => {
      options?.signal?.addEventListener('abort', () => reject(options.signal?.reason), { once: true })
    }))
    const pending = handleWorkerRequest(new Request('https://scopehinge.example/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId: 'timeout', revision: 1, text: 'Build a website' }),
    }), makeEnv({ AI_ENABLED: 'true', GROQ_API_KEY: 'test-key' }))
    await vi.waitFor(() => expect(fetchSpy).toHaveBeenCalledOnce())
    await vi.advanceTimersByTimeAsync(WORKER_AI_TIMEOUT_MS)
    expect((await pending).status).toBe(504)
  })

  it('rejects cross-origin POST, wrong content-type, blank input, and oversized payload', async () => {
    const env = makeEnv({ AI_ENABLED: 'true', GROQ_API_KEY: 'test-key' })

    const cross = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
        body: JSON.stringify({ requestId: 'r1', revision: 1, text: 'Build a site' }),
      }),
      env,
    )
    expect(cross.status).toBe(403)

    const badType = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: 'hi',
      }),
      env,
    )
    expect(badType.status).toBe(415)

    const blank = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'r1', revision: 1, text: '   ' }),
      }),
      env,
    )
    expect(blank.status).toBe(400)

    const oversized = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'r1', revision: 1, text: 'x'.repeat(50_000) }),
      }),
      env,
    )
    expect(oversized.status).toBe(413)
  })

  it('enforces rate limit returning 429 before calling upstream', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const env = makeEnv({
      AI_ENABLED: 'true',
      GROQ_API_KEY: 'test-key',
      AI_LIMITER: { limit: async () => ({ success: false }) },
    })

    const res = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'r1', revision: 1, text: 'Build a website' }),
      }),
      env,
    )
    expect(res.status).toBe(429)
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('returns validated candidates on mocked Groq success and rejects invalid schema', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  candidates: [
                    {
                      exactQuote: 'need a contact form',
                      label: 'Contact form',
                      kind: 'task',
                      owner: 'builder',
                      modality: 'explicit',
                      contextBefore: 'We ',
                      contextAfter: '',
                    },
                  ],
                }),
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )

    const env = makeEnv({ AI_ENABLED: 'true', GROQ_API_KEY: 'test-key' })
    const okRes = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'r2', revision: 1, text: 'We need a contact form' }),
      }),
      env,
    )
    expect(okRes.status).toBe(200)
    const okJson = (await okRes.json()) as { candidates: Array<{ label: string }> }
    expect(okJson.candidates[0]?.label).toBe('Contact form')

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({ choices: [{ message: { content: '{"bad":true}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    )
    const badRes = await handleWorkerRequest(
      new Request('https://scopehinge.example/api/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId: 'r3', revision: 1, text: 'We need a contact form' }),
      }),
      env,
    )
    expect(badRes.status).toBe(502)
  })
})
