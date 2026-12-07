import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PREVIEW_DEBOUNCE_MS, PdfPreviewController, type PreviewState } from './pdf-preview-controller'

interface Call { request: number; signal: AbortSignal; resolve: (blob: Blob) => void; reject: (error: unknown) => void }

describe('PdfPreviewController', () => {
  const calls: Call[] = []
  const revoke = vi.fn()
  let counter = 0
  let state: PreviewState
  let controller: PdfPreviewController<number>

  beforeEach(() => {
    vi.useFakeTimers()
    calls.length = 0
    counter = 0
    revoke.mockReset()
    vi.stubGlobal('URL', { createObjectURL: () => `blob:pdf-${++counter}`, revokeObjectURL: revoke })
    state = { url: null, renderedKey: null, updating: false, error: null }
    controller = new PdfPreviewController<number>(
      (request, signal) => new Promise<Blob>((resolve, reject) => { calls.push({ request, signal, resolve, reject }) }),
      next => { state = next },
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('requests the first preview immediately and exposes its URL', async () => {
    controller.update(1, 'k1')
    await vi.advanceTimersByTimeAsync(0)
    expect(calls).toHaveLength(1)
    expect(state.updating).toBe(true)

    calls[0].resolve(new Blob(['x']))
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toMatchObject({ url: 'blob:pdf-1', renderedKey: 'k1', updating: false })
  })

  it('waits for the values to stop changing before sending the next request', async () => {
    controller.update(1, 'k1')
    await vi.advanceTimersByTimeAsync(0)
    calls[0].resolve(new Blob(['x']))
    await vi.advanceTimersByTimeAsync(0)

    controller.update(2, 'k2')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS - 100)
    controller.update(3, 'k3')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS - 100)
    expect(calls).toHaveLength(1)

    await vi.advanceTimersByTimeAsync(100)
    expect(calls).toHaveLength(2)
    expect(calls[1].request).toBe(3)
  })

  it('aborts the stale request, ignores its response and revokes the replaced URL', async () => {
    controller.update(1, 'k1')
    await vi.advanceTimersByTimeAsync(0)
    calls[0].resolve(new Blob(['a']))
    await vi.advanceTimersByTimeAsync(0)

    controller.update(2, 'k2')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS)
    controller.update(3, 'k3')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS)
    expect(calls[1].signal.aborted).toBe(true)
    expect(calls[2].signal.aborted).toBe(false)

    calls[1].resolve(new Blob(['stale']))
    await vi.advanceTimersByTimeAsync(0)
    expect(state.url).toBe('blob:pdf-1')

    calls[2].resolve(new Blob(['b']))
    await vi.advanceTimersByTimeAsync(0)
    expect(state).toMatchObject({ url: 'blob:pdf-2', renderedKey: 'k3' })
    expect(revoke).toHaveBeenCalledWith('blob:pdf-1')
  })

  it('revokes the URL and aborts in flight requests on dispose', async () => {
    controller.update(1, 'k1')
    await vi.advanceTimersByTimeAsync(0)
    calls[0].resolve(new Blob(['a']))
    await vi.advanceTimersByTimeAsync(0)
    controller.update(2, 'k2')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS)

    controller.dispose()
    expect(calls[1].signal.aborted).toBe(true)
    expect(revoke).toHaveBeenCalledWith('blob:pdf-1')
    controller.update(3, 'k3')
    await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS)
    expect(calls).toHaveLength(2)
  })

  it('keeps the previous URL and reports the error when a request fails', async () => {
    controller.update(1, 'k1')
    await vi.advanceTimersByTimeAsync(0)
    calls[0].reject(new Error('boom'))
    await vi.advanceTimersByTimeAsync(0)
    expect(state.error).toBeInstanceOf(Error)
    expect(state.updating).toBe(false)
    expect(state.url).toBeNull()
  })
})
