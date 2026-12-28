import { MAX_REQUEST_BYTES } from '../shared/constants.ts'

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

export async function readJsonPost(request: Request, url: URL): Promise<{ body: unknown } | { rejected: Response }> {
  const reject = (error: string, status: number) => ({ rejected: jsonResponse({ error }, status) })
  if (request.method !== 'POST') return reject('Method not allowed', 405)

  const origin = request.headers.get('Origin')
  if (origin && origin !== url.origin) return reject('Cross-origin requests are rejected', 403)

  const mediaType = (request.headers.get('Content-Type') ?? '').split(';')[0]?.trim().toLowerCase()
  if (mediaType !== 'application/json') return reject('Expected application/json', 415)

  if (Number(request.headers.get('Content-Length')) > MAX_REQUEST_BYTES) return reject('Payload too large', 413)

  try {
    const reader = request.body?.getReader()
    const rawBytes = new Uint8Array(MAX_REQUEST_BYTES)
    let length = 0
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (length + value.byteLength > MAX_REQUEST_BYTES) {
          void reader.cancel().catch(() => undefined)
          return reject('Payload too large', 413)
        }
        rawBytes.set(value, length)
        length += value.byteLength
      }
    }
    return { body: JSON.parse(new TextDecoder().decode(rawBytes.subarray(0, length))) }
  } catch {
    return reject('Invalid JSON body', 400)
  }
}
