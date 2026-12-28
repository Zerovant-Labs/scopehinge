import { motion, useReducedMotion } from 'motion/react'
import { useState } from 'react'

type AllocationMode = 'one_each' | 'both_all'

export function ClipMatrix() {
  const reduced = useReducedMotion()
  const [mode, setMode] = useState<AllocationMode>('one_each')

  const isSelected = (clipIdx: number, format: 'square' | 'vertical') => {
    if (mode === 'both_all') return true
    if (clipIdx === 0) return format === 'square'
    if (clipIdx === 1) return format === 'vertical'
    return format === 'square'
  }

  const totalPairs = mode === 'both_all' ? 6 : 3

  return (
    <div className="surface-panel p-5" style={{ backgroundColor: '#FAF9FE' }}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--color-ink)' }}>
            Example only — not committed scope
          </p>
          <p className="text-xs" style={{ color: 'var(--color-secondary)' }}>
            Compare how allocation changes export pairs for 3 clips.
          </p>
        </div>
        <div className="inline-flex rounded-xl border p-1" style={{ borderColor: 'var(--color-border)', backgroundColor: '#FFFFFF' }}>
          <button
            type="button"
            className="px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'one_each' ? 'var(--color-selected)' : 'transparent',
              color: mode === 'one_each' ? 'var(--color-brand)' : 'var(--color-secondary)',
            }}
            onClick={() => setMode('one_each')}
            aria-pressed={mode === 'one_each'}
          >
            3 pairs (one format each)
          </button>
          <button
            type="button"
            className="px-3 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: mode === 'both_all' ? 'var(--color-selected)' : 'transparent',
              color: mode === 'both_all' ? 'var(--color-brand)' : 'var(--color-secondary)',
            }}
            onClick={() => setMode('both_all')}
            aria-pressed={mode === 'both_all'}
          >
            6 pairs (both per clip)
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-2 text-sm">
          <thead>
            <tr>
              <th className="text-left text-xs font-medium px-2 py-1" style={{ color: 'var(--color-secondary)' }}>Clip</th>
              <th className="text-center text-xs font-medium px-2 py-1" style={{ color: 'var(--color-secondary)' }}>
                <span className="inline-flex items-center gap-1.5">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  Square (1:1)
                </span>
              </th>
              <th className="text-center text-xs font-medium px-2 py-1" style={{ color: 'var(--color-secondary)' }}>
                <span className="inline-flex items-center gap-1.5">
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="4" y="1" width="8" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                  Vertical (9:16)
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {[0, 1, 2].map((clipIdx) => (
              <tr key={clipIdx}>
                <td className="font-medium px-2 py-1" style={{ color: 'var(--color-ink)' }}>
                  Clip {clipIdx + 1}
                </td>
                {(['square', 'vertical'] as const).map((fmt) => {
                  const active = isSelected(clipIdx, fmt)
                  return (
                    <td key={fmt} className="text-center">
                      <motion.div
                        key={`${mode}-${clipIdx}-${fmt}`}
                        initial={reduced ? false : { scale: 0.96 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: reduced ? 0 : 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="rounded-xl px-3 py-2 text-xs font-semibold border"
                        style={{
                          backgroundColor: active ? 'var(--color-selected)' : '#FFFFFF',
                          borderColor: active ? 'var(--color-brand)' : 'var(--color-border)',
                          color: active ? 'var(--color-brand)' : 'var(--color-secondary)',
                        }}
                      >
                        {active && (
                          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="mr-1.5 inline-block align-[-2px]">
                            <motion.path
                              d="M2.5 7.5l3 3 6-7"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              initial={reduced ? false : { pathLength: 0 }}
                              animate={{ pathLength: 1 }}
                              transition={{ duration: reduced ? 0 : 0.25, delay: reduced ? 0 : clipIdx * 0.05 }}
                            />
                          </svg>
                        )}
                        {active ? 'Included in example' : '—'}
                      </motion.div>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs font-medium" aria-live="polite" style={{ color: 'var(--color-secondary)' }}>
        Example count: {totalPairs} clip–format pairs. Changing this preview never alters your confirmed scope.
      </p>
    </div>
  )
}
