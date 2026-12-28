export type CopyResult =
  | { ok: true }
  | { ok: false; reason: string; text: string }

export async function copyPlainText(text: string): Promise<CopyResult> {
  if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) {
    return {
      ok: false,
      reason: 'Clipboard access is unavailable in this browser context. Copy the text manually below.',
      text,
    }
  }
  try {
    await navigator.clipboard.writeText(text)
    return { ok: true }
  } catch {
    return {
      ok: false,
      reason: 'Clipboard permission was denied. Select and copy the text manually below.',
      text,
    }
  }
}
