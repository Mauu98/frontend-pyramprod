const BLOB_URL_TTL_MS = 60_000

/** Reads the file name from a Content-Disposition header (RFC 5987 `filename*` first), or null. */
export function fileNameFromDisposition(header: unknown): string | null {
  if (typeof header !== 'string') return null
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (encoded) {
    try { return decodeURIComponent(encoded[1]) } catch { return null }
  }
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain ? plain[1] : null
}

/** Blob responses carry error bodies as a Blob: parse it back to JSON so the error translator can read it. */
export async function unwrapBlobError(err: unknown): Promise<never> {
  const data = (err as { response?: { data?: unknown } } | null)?.response?.data
  if (data instanceof Blob) {
    try {
      ;(err as { response: { data: unknown } }).response.data = JSON.parse(await data.text())
    } catch { /* keep the original error */ }
  }
  throw err
}

/** Saves a blob through a temporary anchor so the browser downloads it under the given name. */
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_TTL_MS)
}
