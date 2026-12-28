export interface AssetsBinding {
  fetch: (request: Request) => Promise<Response>
}

export interface Env {
  ASSETS: AssetsBinding
  AI_ENABLED?: string
  GROQ_MODEL?: string
  GROQ_API_KEY?: string
  AI_LIMITER?: {
    limit: (options: { key: string }) => Promise<{ success: boolean }>
  }
}
