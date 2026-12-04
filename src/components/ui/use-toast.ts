import { createContext, useContext } from 'react'

export interface ToastOptions {
  variant?: 'success' | 'error'
  /** Optional inline action, e.g. "Deshacer". */
  action?: { label: string; onClick: () => void }
  durationMs?: number
}

export interface ToastApi { toast: (message: string, options?: ToastOptions) => void }

export const ToastContext = createContext<ToastApi | null>(null)

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>')
  return ctx
}
