/**
 * Save a Blob to the user's device via a temporary <a download>.
 * Client-only; call from event handlers (touches `document`).
 * The object URL is revoked after a delay — revoking immediately can cancel
 * the download on iOS Safari.
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/** Strip characters that are invalid in Windows/macOS/iOS file names. */
export function safeFileName(name: string) {
  return name.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() || 'download'
}
