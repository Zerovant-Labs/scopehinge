import { createContext, useContext } from 'react'
import type { Dispatch } from 'react'
import type { AppAction, AppState } from './reducer.ts'

export interface SessionContextValue {
  state: AppState
  dispatch: Dispatch<AppAction>
  hasUnsavedWork: boolean
}

export const SessionContext = createContext<SessionContextValue | null>(null)

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}
