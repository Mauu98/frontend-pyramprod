import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { runDesktopJob, resultFallbackMessage, documentResultMessage, type DesktopJobState } from './desktop-job'
import type { DesktopJob } from '@/types/api.types'

const job = (status: DesktopJob['status'], extra: Partial<DesktopJob> = {}): DesktopJob => ({
  jobId: 1, kind: 'WRITE_TITLE_BLOCK', status, resultCode: null, message: null,
  detectedProducts: [], agentVersion: null, finishedAt: null, ...extra,
})

function setup(responses: Array<DesktopJob | Error>) {
  const states: DesktopJobState[] = []
  const get = vi.fn(async () => {
    const next = responses.length > 1 ? responses.shift()! : responses[0]
    if (next instanceof Error) throw next
    return next
  })
  const open = vi.fn()
  const cancel = runDesktopJob({ kind: 'WRITE_TITLE_BLOCK', itemId: 1 }, {
    create: async () => ({ jobId: 1, link: 'pyramprod://run?ticket=x', expiresAt: '' }),
    get, open, onState: s => states.push(s),
  })
  return { states, get, open, cancel }
}

describe('runDesktopJob', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('opens the link, shows claimed, and ends done', async () => {
    const { states, open, get } = setup([job('PENDING'), job('CLAIMED'), job('DONE', { resultCode: 'OK', message: 'listo', detectedProducts: ['AutoCAD 2024'] })])
    await vi.advanceTimersByTimeAsync(0)
    expect(open).toHaveBeenCalledWith('pyramprod://run?ticket=x')
    await vi.advanceTimersByTimeAsync(1500 * 3)
    expect(get).toHaveBeenCalledTimes(3)
    expect(states.at(-1)).toEqual({ phase: 'done', resultCode: 'OK', message: 'listo', detectedProducts: ['AutoCAD 2024'] })
    expect(states).toContainEqual({ phase: 'waiting', claimed: false, link: 'pyramprod://run?ticket=x' })
    expect(states).toContainEqual({ phase: 'waiting', claimed: true, link: 'pyramprod://run?ticket=x' })
    await vi.advanceTimersByTimeAsync(10_000)
    expect(get).toHaveBeenCalledTimes(3)
  })

  it('reports notOpened when still PENDING after 60 s', async () => {
    const { states } = setup([job('PENDING')])
    await vi.advanceTimersByTimeAsync(61_000)
    expect(states.at(-1)).toEqual({ phase: 'notOpened' })
  })

  it('reports notOpened on EXPIRED without claim, error when claimed first', async () => {
    const a = setup([job('EXPIRED')])
    await vi.advanceTimersByTimeAsync(2000)
    expect(a.states.at(-1)).toEqual({ phase: 'notOpened' })
    const b = setup([job('CLAIMED'), job('EXPIRED')])
    await vi.advanceTimersByTimeAsync(4000)
    expect(b.states.at(-1)?.phase).toBe('error')
  })

  it('gives up after repeated poll failures', async () => {
    const { states } = setup([new Error('net')])
    await vi.advanceTimersByTimeAsync(10_000)
    expect(states.at(-1)?.phase).toBe('error')
  })

  it('stops polling on cancel', async () => {
    const { get, cancel } = setup([job('PENDING')])
    await vi.advanceTimersByTimeAsync(1600)
    cancel()
    const calls = get.mock.calls.length
    await vi.advanceTimersByTimeAsync(10_000)
    expect(get).toHaveBeenCalledTimes(calls)
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('resultFallbackMessage', () => {
  it('mentions compatible versions when AutoCAD is missing', () => {
    expect(resultFallbackMessage('AUTOCAD_NOT_INSTALLED', ['AutoCAD 2010–2026'])).toContain('AutoCAD 2010–2026')
  })
  it('asks to save and close AutoCAD', () => {
    expect(resultFallbackMessage('CLOSE_AUTOCAD_FIRST', [])).toBe('Guardá y cerrá AutoCAD y volvé a intentar.')
  })
})

describe('OPEN_DOCUMENT support', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  function run(responses: DesktopJob[], unclaimedTimeoutMs?: number, extra: { slowHintMs?: number; timeoutMs?: number } = {}) {
    const states: DesktopJobState[] = []
    const get = vi.fn(async () => (responses.length > 1 ? responses.shift()! : responses[0]))
    runDesktopJob({ kind: 'OPEN_DOCUMENT', itemId: 1, documentType: 'DOCX' }, {
      create: async () => ({ jobId: 1, link: 'pyramprod://run?ticket=x', expiresAt: '' }),
      get, open: vi.fn(), onState: s => states.push(s), unclaimedTimeoutMs, ...extra,
    })
    return states
  }

  it('reports notOpened after the shorter unclaimed timeout', async () => {
    const states = run([job('PENDING', { kind: 'OPEN_DOCUMENT' })], 15_000)
    await vi.advanceTimersByTimeAsync(14_000)
    expect(states.at(-1)?.phase).toBe('waiting')
    await vi.advanceTimersByTimeAsync(3_000)
    expect(states.at(-1)).toEqual({ phase: 'notOpened' })
  })

  it('keeps waiting for a claimed job past the unclaimed timeout', async () => {
    const states = run([job('CLAIMED', { kind: 'OPEN_DOCUMENT' })], 15_000)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(states.at(-1)).toEqual({ phase: 'waiting', claimed: true, link: 'pyramprod://run?ticket=x' })
  })

  it('flags a slow start but keeps polling until the claim arrives', async () => {
    const responses = [
      ...Array.from({ length: 12 }, () => job('PENDING', { kind: 'OPEN_DOCUMENT' })),
      job('CLAIMED', { kind: 'OPEN_DOCUMENT' }),
    ]
    const states = run(responses, 120_000, { slowHintMs: 15_000 })
    await vi.advanceTimersByTimeAsync(16_000)
    expect(states.at(-1)).toMatchObject({ phase: 'waiting', claimed: false, slow: true })
    await vi.advanceTimersByTimeAsync(6_000)
    expect(states.at(-1)).toMatchObject({ phase: 'waiting', claimed: true })
  })

  it('measures the claimed timeout from the claim, not from the start', async () => {
    const responses = [
      ...Array.from({ length: 9 }, () => job('PENDING', { kind: 'OPEN_DOCUMENT' })),
      job('CLAIMED', { kind: 'OPEN_DOCUMENT' }),
    ]
    const states = run(responses, 120_000, { timeoutMs: 20_000 })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(states.at(-1)?.phase).toBe('waiting')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(states.at(-1)?.phase).toBe('error')
  })

  it('maps open-document result codes to Spanish messages', () => {
    expect(documentResultMessage('OK', 'docx', 'Word')).toBe('Se abrió en Word. Si lo modificás, guardalo y subilo con Reemplazar.')
    expect(documentResultMessage('NO_PROGRAM_FOR_FILE', 'docx', 'Word')).toBe('No hay un programa instalado para abrir archivos .docx.')
    expect(documentResultMessage('DOCUMENT_NOT_FOUND', 'dwg', 'AutoCAD')).toContain('ya no está cargado')
    expect(documentResultMessage('FAILED', 'dwg', 'AutoCAD', 'Detalle')).toBe('Detalle')
    expect(documentResultMessage('FAILED', 'dwg', 'AutoCAD', '')).toBe('No se pudo abrir el archivo.')
  })
})
