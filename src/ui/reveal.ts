export function reveal(element: HTMLElement | null): void {
  if (!element?.scrollIntoView) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
}
