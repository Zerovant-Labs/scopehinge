import type { AiInsight, ReviewRequestInput } from '../../shared/schemas.ts'
import { CLIENT_AI_TIMEOUT_MS } from '../../shared/constants.ts'
import { capabilitiesResponseSchema, reviewApiResponseSchema } from '../../shared/schemas.ts'
import type { AiCandidate, CapabilitiesResponse } from '../../shared/schemas.ts'

export async function fetchCapabilities(signal?: AbortSignal): Promise<CapabilitiesResponse> {
  try {
    const res = await fetch('/api/capabilities', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal,
    })
    if (!res.ok) return { aiEnabled: false, model: 'local-only' }
    const ct = res.headers.get('content-type') ?? ''
    if (!ct.includes('application/json')) return { aiEnabled: false, model: 'local-only' }
    const body = await res.json()
    const parsed = capabilitiesResponseSchema.safeParse(body)
    if (!parsed.success) return { aiEnabled: false, model: 'local-only' }
    return parsed.data
  } catch {
    return { aiEnabled: false, model: 'local-only' }
  }
}

export type AiRequestResult =
  | { ok: true; requestId: string; revision: number; candidates: AiCandidate[]; insights: AiInsight[] }
  | { ok: false; error: string; retryable: boolean }

export async function requestAdditionalDetails(
  input: ReviewRequestInput,
  externalSignal?: AbortSignal,
): Promise<AiRequestResult> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), CLIENT_AI_TIMEOUT_MS)
  const onExternalAbort = () => controller.abort()
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true })
  if (externalSignal?.aborted) controller.abort()

  try {
    const res = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(input),
      signal: controller.signal,
    })
    if (res.status === 429) {
      return { ok: false, error: 'Rate limit reached. Keep your local review or retry shortly.', retryable: true }
    }
    if (!res.ok) {
      return { ok: false, error: 'Additional check unavailable right now. Local review is unchanged.', retryable: true }
    }
    const ct = res.headers.get('content-type') ?? ''
    if (!ct.includes('application/json')) {
      return { ok: false, error: 'Unexpected response from review endpoint. Local review is unchanged.', retryable: false }
    }
    const json = await res.json()
    const parsed = reviewApiResponseSchema.safeParse(json)
    if (!parsed.success) {
      return { ok: false, error: 'Suggestion response failed validation. Local review is unchanged.', retryable: false }
    }
    if (parsed.data.requestId !== input.requestId || parsed.data.revision !== input.revision) {
      return { ok: false, error: 'The reply did not match this request. Local review is unchanged.', retryable: true }
    }
    return {
      ok: true,
      requestId: parsed.data.requestId,
      revision: parsed.data.revision,
      candidates: parsed.data.candidates,
      insights: parsed.data.insights,
    }
  } catch {
    if (controller.signal.aborted) {
      return { ok: false, error: 'Request timed out or was cancelled. Local review is unchanged.', retryable: true }
    }
    return { ok: false, error: 'Network error while checking additional details. Local review is unchanged.', retryable: true }
  } finally {
    window.clearTimeout(timeout)
    externalSignal?.removeEventListener('abort', onExternalAbort)
  }
}
