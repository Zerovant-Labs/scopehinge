export const REDUCED = '(prefers-reduced-motion: reduce)'
export const MOTION_OK = '(prefers-reduced-motion: no-preference)'
export const prefersReduced = () => window.matchMedia?.(REDUCED).matches ?? true
