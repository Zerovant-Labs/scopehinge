export interface OwnedLink {
  projectId: string
  kind: 'room' | 'proposal'
  room: string
  owner: string
  guest: string
  expiresAt: number
  questions?: { decisionId: string; wording: string }[]
  versionId?: string
}

const KEY = 'scopehinge.links.v1'

export function loadLinks(): OwnedLink[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as OwnedLink[]) : []
  } catch {
    return []
  }
}

function write(links: OwnedLink[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(links))
    return true
  } catch {
    return false
  }
}

export const linksFor = (projectId: string) => loadLinks().filter((l) => l.projectId === projectId)

export const saveLink = (link: OwnedLink) => write([...loadLinks().filter((l) => l.room !== link.room), link])

export const removeLink = (room: string) => write(loadLinks().filter((l) => l.room !== room))

export const canStoreLinks = () => write(loadLinks())
