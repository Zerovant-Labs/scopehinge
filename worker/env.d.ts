export interface AssetsBinding {
  fetch: (request: Request) => Promise<Response>
}

export interface RateLimiter {
  limit: (options: { key: string }) => Promise<{ success: boolean }>
}

export interface RoomNamespace {
  idFromName: (name: string) => unknown
  get: (id: unknown) => { fetch: (url: string, init: RequestInit) => Promise<Response> }
}

export interface RoomState {
  storage: {
    get: <T>(key: string) => Promise<T | undefined>
    put: (key: string, value: unknown) => Promise<void>
    deleteAll: () => Promise<void>
    setAlarm: (time: number) => Promise<void>
    deleteAlarm: () => Promise<void>
  }
}

export interface Env {
  ASSETS: AssetsBinding
  AI_ENABLED?: string
  GROQ_MODEL?: string
  GROQ_API_KEY?: string
  AI_LIMITER?: RateLimiter
  ROOMS?: RoomNamespace
  ROOM_LIMITER?: RateLimiter
}
