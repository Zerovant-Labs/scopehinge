import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deleteProject,
  isTracked,
  listProjects,
  loadProject,
  saveCopy,
  saveProject,
  untrack,
} from '../../src/io/projects.ts'
import { appReducer, initialAppState } from '../../src/state/reducer.ts'

const store = new Map<string, string>()
let full = false

beforeEach(() => {
  store.clear()
  full = false
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('quota')
      store.set(key, value)
    },
    removeItem: (key: string) => void store.delete(key),
  }
  vi.stubGlobal('localStorage', new Proxy(storage, {
    ownKeys: () => [...store.keys()],
    getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
  }))
})

function analyze(text: string) {
  const { session } = appReducer(initialAppState, { type: 'ANALYZE', text })
  if (!session) throw new Error('no session')
  return session
}

describe('saved projects', () => {
  it('round trips long and repetitive requests without losing text (R14)', () => {
    for (const text of [`Build a website. ${'a'.repeat(370)}`, `Build a website. ${'We need it quickly. '.repeat(65)}`]) {
      const session = analyze(text)
      expect(saveProject(session, text)).toEqual({ ok: true })
      untrack(session.id)
      const stored = loadProject(session.id)
      expect(stored?.ok && stored.envelope.session.sources[0]?.raw).toBe(text)
      expect(stored?.ok && stored.envelope.draftInput).toBe(text)
    }
  })

  it('keeps the previous copy when a write fails', () => {
    const session = analyze('Build a website.')
    saveProject(session, 'one')
    const before = [...store.values()]
    full = true
    expect(saveProject({ ...session, title: 'Renamed' }, 'two')).toMatchObject({ ok: false, code: 'storage' })
    expect([...store.values()]).toEqual(before)
  })

  it('rejects a stale tab and allows saving a copy (R22)', () => {
    const session = analyze('Build a website.')
    saveProject(session, '')
    const [key = '', saved = ''] = [...store.entries()][0] ?? []
    store.set(key, saved.replace('"revision":1', '"revision":5'))
    expect(saveProject({ ...session, title: 'Mine' }, '')).toMatchObject({ ok: false, code: 'stale' })
    expect(store.get(key)).toContain('"revision":5')
    const copy = saveCopy(session, '')
    expect(copy.result).toEqual({ ok: true })
    expect(copy.session.id).not.toBe(session.id)
    expect(listProjects()).toHaveLength(2)
  })

  it('does not resurrect a project deleted elsewhere or hide unreadable data', () => {
    const session = analyze('Build a website.')
    saveProject(session, '')
    store.clear()
    expect(saveProject({ ...session, title: 'Again' }, '')).toMatchObject({ ok: false, code: 'stale' })
    store.set('scopehinge.project.v1.bad', '{oops')
    expect(listProjects()).toMatchObject([{ ok: false, id: 'bad', raw: '{oops' }])
    expect(deleteProject('bad')).toBe(true)
    expect(isTracked('bad')).toBe(false)
  })
})
