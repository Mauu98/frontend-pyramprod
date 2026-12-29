import type { DesktopJob, DesktopJobCreated, DesktopJobRequest, DesktopResultCode } from '@/types/api.types'

export const POLL_INTERVAL_MS = 1500
export const POLL_TIMEOUT_MS = 60_000
const MAX_CONSECUTIVE_POLL_ERRORS = 3

export type DesktopJobState =
  | { phase: 'idle' }
  /** `link` is set once the job exists, so the UI can offer a manual retry with a fresh user click. */
  /** `slow` means the helper has not claimed the job after `slowHintMs`: the UI may suggest a fallback while still waiting. */
  | { phase: 'waiting'; claimed: boolean; link?: string; slow?: boolean }
  | {
      phase: 'done'; resultCode: DesktopResultCode | null; message: string | null; detectedProducts: string[]
      /** Only reported by MIGRATE_FILES jobs. */
      filesDone?: number; filesNotFound?: number; filesFailed?: number
    }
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
  /** Maximum wait for the helper's result once it claimed the job. */
  timeoutMs?: number
  /** Maximum wait for the helper to claim the job before reporting `notOpened`; defaults to `timeoutMs`. */
  unclaimedTimeoutMs?: number
  /** After this long without a claim, emits `waiting` with `slow: true` and keeps polling. */
  slowHintMs?: number
}

/**
 * Creates a desktop job, opens its link and polls until it finishes, expires or times out.
 * Returns a cancel function; after cancelling no further state is emitted and no timer stays armed.
 */
export function runDesktopJob(body: DesktopJobRequest, deps: DesktopJobRunnerDeps): () => void {
  const { create, get, open, onState, intervalMs = POLL_INTERVAL_MS, timeoutMs = POLL_TIMEOUT_MS } = deps
  const unclaimedTimeoutMs = deps.unclaimedTimeoutMs ?? timeoutMs
  let cancelled = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let claimed = false
  let claimedAt = 0
  let slow = false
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
        // The result timeout runs from the claim: a slow start must not eat into the helper's working time.
        claimedAt = Date.now()
        emit({ phase: 'waiting', claimed: true, link })
      }
      if (job.status === 'DONE') {
        finish({
          phase: 'done', resultCode: job.resultCode, message: job.message, detectedProducts: job.detectedProducts ?? [],
          filesDone: job.filesDone ?? undefined, filesNotFound: job.filesNotFound ?? undefined, filesFailed: job.filesFailed ?? undefined,
        })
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
    const elapsed = Date.now() - startedAt
    if (!claimed && elapsed >= unclaimedTimeoutMs) {
      finish({ phase: 'notOpened' })
      return
    }
    if (!claimed && !slow && deps.slowHintMs !== undefined && elapsed >= deps.slowHintMs) {
      slow = true
      emit({ phase: 'waiting', claimed: false, link, slow: true })
    }
    if (claimed && Date.now() - claimedAt >= timeoutMs) {
      finish({ phase: 'error', error: new DesktopJobTimeoutError() })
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

/** How long an OPEN_DOCUMENT job may stay unclaimed before the UI suggests installing the program (it keeps waiting). */
export const OPEN_DOCUMENT_SLOW_HINT_MS = 15_000
/** The server expires an unclaimed job after 2 minutes; past that the helper can no longer pick it up. */
export const OPEN_DOCUMENT_UNCLAIMED_MS = 120_000
/** Time the helper gets after claiming to download a large file and open it. */
export const OPEN_DOCUMENT_CLAIMED_MS = 300_000

/** Spanish message for the outcome of an OPEN_DOCUMENT job; `ext` has no dot, `program` is e.g. "Word". */
export function documentResultMessage(
  code: DesktopResultCode | null,
  ext: string,
  program: string,
  helperMessage?: string | null,
): string {
  switch (code) {
    case 'OK':
      return `Se abrió en ${program}. Si lo modificás, guardalo y subilo con Reemplazar.`
    case 'NO_PROGRAM_FOR_FILE':
      return `No hay un programa instalado para abrir archivos .${ext}.`
    case 'DOCUMENT_NOT_FOUND':
      return 'El archivo ya no está cargado en este artículo. Actualizá la página y volvé a intentar.'
    default:
      return helperMessage?.trim() || 'No se pudo abrir el archivo.'
  }
}
