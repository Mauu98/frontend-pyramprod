import { useCallback, useEffect, useRef, useState } from 'react'
import { desktopService } from '@/services/desktop.service'
import { IDLE_STATE, runDesktopJob, type DesktopJobRunnerDeps, type DesktopJobState } from '@/lib/desktop-job'
import type { DesktopJobRequest } from '@/types/api.types'

/** Runs a desktop helper job (create, open link, poll) and exposes its state; timers are cleaned on unmount. */
export function useDesktopJob() {
  const [state, setState] = useState<DesktopJobState>(IDLE_STATE)
  const cancelRef = useRef<(() => void) | null>(null)

  const cancel = useCallback(() => {
    cancelRef.current?.()
    cancelRef.current = null
  }, [])

  const start = useCallback((body: DesktopJobRequest, options?: Pick<DesktopJobRunnerDeps, 'unclaimedTimeoutMs' | 'slowHintMs' | 'timeoutMs'>) => {
    cancel()
    cancelRef.current = runDesktopJob(body, {
      create: desktopService.createDesktopJob,
      get: desktopService.getDesktopJob,
      // The pyramprod:// protocol is external, so the page itself stays open.
      open: link => {
        // Defense in depth: only ever hand the browser our own protocol.
        if (!link.startsWith('pyramprod://')) throw new Error('Unexpected desktop link')
        window.location.href = link
      },
      onState: setState,
      unclaimedTimeoutMs: options?.unclaimedTimeoutMs,
      slowHintMs: options?.slowHintMs,
      timeoutMs: options?.timeoutMs,
    })
  }, [cancel])

  const reset = useCallback(() => {
    cancel()
    setState(IDLE_STATE)
  }, [cancel])

  useEffect(() => cancel, [cancel])

  return { state, start, reset, isWaiting: state.phase === 'waiting' }
}
