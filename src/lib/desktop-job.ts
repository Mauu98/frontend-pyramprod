import type { DesktopJob, DesktopJobCreated, DesktopJobRequest, DesktopResultCode } from '@/types/api.types'

export const POLL_INTERVAL_MS = 1500
export const POLL_TIMEOUT_MS = 60_000
const MAX_CONSECUTIVE_POLL_ERRORS = 3

export type DesktopJobState =
  | { phase: 'idle' }
  /** `link` is set once the job exists, so the UI can offer a manual retry with a fresh user click. */
  | { phase: 'waiting'; claimed: boolean; link?: string }
  | { phase: 'done'; resultCode: DesktopResultCode | null; message: string | null; detectedProducts: string[] }
  | { phase: 'notOpened' }
  | { phase: 'error'; error: unknown }

export const IDLE_STATE: DesktopJobState = { phase: 'idle' }

/** Raised as `error` when the helper claimed the job but never reported back in time. */
export class DesktopJobTimeoutError extends Error {
  constructor() {
    super('El programa no respondió a tiempo.')
  }
}

export interface DesktopJobRunnerDeps {
  create: (body: DesktopJobRequest) => Promise<DesktopJobCreated>
  get: (jobId: number) => Promise<DesktopJob>
  /** Hands the pyramprod:// link to the OS. */
  open: (link: string) => void
  onState: (state: DesktopJobState) => void
  intervalMs?: number
  timeoutMs?: number
}

/**
 * Creates a desktop job, opens its link and polls until it finishes, expires or times out.
 * Returns a cancel function; after cancelling no further state is emitted and no timer stays armed.
 */
export function runDesktopJob(body: DesktopJobRequest, deps: DesktopJobRunnerDeps): () => void {
  const { create, get, open, onState, intervalMs = POLL_INTERVAL_MS, timeoutMs = POLL_TIMEOUT_MS } = deps
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let claimed = false
  let failures = 0
  let link: string | undefined

  const emit = (state: DesktopJobState) => {
    if (!cancelled) onState(state)
  }
  const finish = (state: DesktopJobState) => {
    emit(state)
    cancelled = true
  }

  const poll = async (jobId: number, startedAt: number) => {
    timer = undefined
    if (cancelled) return
    try {
      const job = await get(jobId)
      if (cancelled) return
      failures = 0
      if (job.status === 'CLAIMED' && !claimed) {
        claimed = true
        emit({ phase: 'waiting', claimed: true, link })
      }
      if (job.status === 'DONE') {
        finish({ phase: 'done', resultCode: job.resultCode, message: job.message, detectedProducts: job.detectedProducts ?? [] })
        return
      }
      if (job.status === 'EXPIRED') {
        finish(claimed || job.resultCode ? { phase: 'error', error: new DesktopJobTimeoutError() } : { phase: 'notOpened' })
        return
      }
    } catch (error) {
      if (cancelled) return
      failures += 1
      if (failures >= MAX_CONSECUTIVE_POLL_ERRORS) {
        finish({ phase: 'error', error })
        return
      }
    }
    if (Date.now() - startedAt >= timeoutMs) {
      finish(claimed ? { phase: 'error', error: new DesktopJobTimeoutError() } : { phase: 'notOpened' })
      return
    }
    timer = setTimeout(() => void poll(jobId, startedAt), intervalMs)
  }

  emit({ phase: 'waiting', claimed: false })
  create(body).then(created => {
    if (cancelled) return
    link = created.link
    // Browsers only launch external protocols right after a user click; if the create call was slow the
    // automatic open is silently blocked, so the link is exposed for a manual click.
    emit({ phase: 'waiting', claimed: false, link })
    try {
      open(created.link)
    } catch (error) {
      finish({ phase: 'error', error })
      return
    }
    const startedAt = Date.now()
    timer = setTimeout(() => void poll(created.jobId, startedAt), intervalMs)
  }, error => finish({ phase: 'error', error }))

  return () => {
    cancelled = true
    if (timer) clearTimeout(timer)
    timer = undefined
  }
}

/** Fallback copy per result code, used when the helper sends an empty message. */
export function resultFallbackMessage(code: DesktopResultCode | null, supportedVersions: string[]): string {
  switch (code) {
    case 'OK':
      return 'Rótulo escrito en el dibujo.'
    case 'AUTOCAD_NOT_INSTALLED':
      return supportedVersions.length > 0
        ? `No se detectó AutoCAD en esta PC. Versiones compatibles: ${supportedVersions.join(', ')}.`
        : 'No se detectó AutoCAD en esta PC.'
    case 'DRAWING_FILE_NOT_FOUND':
      return 'No se encontró el archivo DWG de este artículo en la carpeta de dibujos.'
    case 'DRAWING_NOT_OPEN':
      return 'El dibujo no está abierto en AutoCAD. Abrilo y volvé a intentar.'
    case 'DRAWING_MUST_BE_CLOSED':
    case 'CLOSE_AUTOCAD_FIRST':
      return 'Guardá y cerrá AutoCAD y volvé a intentar.'
    case 'DRAWINGS_FOLDER_NOT_SET':
      return 'No se configuró la carpeta de dibujos.'
    default:
      return 'No se pudo actualizar el dibujo.'
  }
}
