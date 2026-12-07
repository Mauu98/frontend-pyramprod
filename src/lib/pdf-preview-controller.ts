export const PREVIEW_DEBOUNCE_MS = 500

export interface PreviewState {
  /** Object URL of the last rendered PDF, or null before the first one. */
  url: string | null
  /** Key of the request `url` was rendered from. */
  renderedKey: string | null
  /** True while a request is in flight. */
  updating: boolean
  error: unknown
}

export const INITIAL_PREVIEW_STATE: PreviewState = { url: null, renderedKey: null, updating: false, error: null }

type FetchPdf<R> = (request: R, signal: AbortSignal) => Promise<Blob>

/**
 * Debounced, abortable PDF preview loader (framework-free so it can be tested with fake timers).
 * The first request goes out immediately; later ones wait until `update` stops being called for `delayMs`.
 * A newer request aborts the one in flight, stale responses are ignored, and replaced object URLs are revoked.
 */
export class PdfPreviewController<R> {
  private state: PreviewState = INITIAL_PREVIEW_STATE
  private timer: ReturnType<typeof setTimeout> | null = null
  private controller: AbortController | null = null
  private requestedBefore = false
  private disposed = false

  private readonly fetchPdf: FetchPdf<R>
  private readonly onChange: (state: PreviewState) => void
  private readonly delayMs: number

  constructor(fetchPdf: FetchPdf<R>, onChange: (state: PreviewState) => void, delayMs = PREVIEW_DEBOUNCE_MS) {
    this.fetchPdf = fetchPdf
    this.onChange = onChange
    this.delayMs = delayMs
  }

  /** Schedules a preview for the request, replacing any request still waiting for its debounce. */
  update(request: R, key: string) {
    if (this.disposed) return
    if (this.timer) clearTimeout(this.timer)
    const delay = this.requestedBefore ? this.delayMs : 0
    this.requestedBefore = true
    this.timer = setTimeout(() => this.run(request, key), delay)
  }

  /** Cancels everything and revokes the current object URL. */
  dispose() {
    this.disposed = true
    if (this.timer) clearTimeout(this.timer)
    this.controller?.abort()
    if (this.state.url) URL.revokeObjectURL(this.state.url)
  }

  private run(request: R, key: string) {
    this.controller?.abort()
    const controller = new AbortController()
    this.controller = controller
    this.set({ ...this.state, updating: true, error: null })
    this.fetchPdf(request, controller.signal)
      .then(blob => {
        if (controller.signal.aborted) return
        const next = URL.createObjectURL(blob)
        if (this.state.url) URL.revokeObjectURL(this.state.url)
        this.set({ url: next, renderedKey: key, updating: false, error: null })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) this.set({ ...this.state, updating: false, error })
      })
  }

  private set(next: PreviewState) {
    this.state = next
    this.onChange(next)
  }
}
