import * as ToastPrimitive from '@radix-ui/react-toast'
import { Check, X } from 'lucide-react'
import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { ToastContext, type ToastOptions } from './use-toast'

interface ToastItem extends ToastOptions { id: number; message: string }

const DEFAULT_DURATION_MS = 4000

/** Mount once at the app root. Renders the viewport (bottom-right) and exposes `useToast()`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const toast = useCallback((message: string, options?: ToastOptions) => {
    setItems(prev => [...prev, { ...options, message, id: Date.now() + Math.random() }])
  }, [])

  const api = useMemo(() => ({ toast }), [toast])
  const dismiss = (id: number) => setItems(prev => prev.filter(t => t.id !== id))

  return (
    <ToastContext.Provider value={api}>
      <ToastPrimitive.Provider swipeDirection="right" duration={DEFAULT_DURATION_MS} label="Notificaciones">
        {children}
        {items.map(t => (
          <ToastPrimitive.Root
            key={t.id}
            duration={t.durationMs ?? DEFAULT_DURATION_MS}
            onOpenChange={open => !open && dismiss(t.id)}
            className="flex max-w-[320px] items-center gap-2.5 rounded-[10px] bg-[#101828] px-3.5 py-2.5 text-[13px] text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]"
          >
            <span
              aria-hidden="true"
              className={`flex size-[18px] shrink-0 items-center justify-center rounded-full ${t.variant === 'error' ? 'bg-[#F04438]' : 'bg-[#12B76A]'}`}
            >
              {t.variant === 'error' ? <X size={11} strokeWidth={3} /> : <Check size={11} strokeWidth={3} />}
            </span>
            <ToastPrimitive.Description className="min-w-0 flex-1">{t.message}</ToastPrimitive.Description>
            {t.action && (
              <ToastPrimitive.Action altText={t.action.label} asChild>
                <button type="button" onClick={t.action.onClick} className="shrink-0 font-semibold text-[#9FE2A2] hover:underline">
                  {t.action.label}
                </button>
              </ToastPrimitive.Action>
            )}
          </ToastPrimitive.Root>
        ))}
        <ToastPrimitive.Viewport className="fixed bottom-4 right-4 z-[100] m-0 flex w-[calc(100vw-32px)] max-w-[340px] list-none flex-col items-end gap-2 p-0 outline-none" />
      </ToastPrimitive.Provider>
    </ToastContext.Provider>
  )
}
