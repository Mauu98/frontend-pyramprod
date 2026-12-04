import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, Info, XCircle } from 'lucide-react'
import { useId, useRef, type ReactNode } from 'react'

export type AlertVariant = 'error' | 'warning' | 'info'

const ICON_STYLES: Record<AlertVariant, string> = {
  error:   'bg-[#FEF3F2] text-[#B42318]',
  warning: 'bg-[#FFFAEB] text-[#B54708]',
  info:    'bg-[#EFF8FF] text-[#175CD3]',
}

const ICONS = { error: XCircle, warning: AlertTriangle, info: Info } as const

const BTN = 'rounded-lg px-4 py-2 text-[13px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-60'

interface AlertDialogProps {
  open:         boolean
  variant?:     AlertVariant
  title:        string
  description?: ReactNode
  /** Acknowledge-only mode label (used when `onConfirm` is not provided). */
  acknowledgeLabel?: string
  /** Called when the dialog is dismissed (acknowledge, cancel, Esc). */
  onCancel:     () => void
  /** When provided, the dialog shows Cancelar + confirm buttons instead of a single acknowledge button. */
  onConfirm?:   () => void
  confirmLabel?: string
  cancelLabel?:  string
  destructive?: boolean
  isPending?:   boolean
  /** Confirm button label while `isPending` (defaults to "Procesando..."). */
  pendingLabel?: string
  /** Optional third action shown between Cancelar and the confirm button (e.g. "Descartar"). */
  extraAction?: { label: string; onClick: () => void; destructive?: boolean }
}

/** Compact alert / confirmation dialog (role alertdialog). */
export function AlertDialog({
  open, variant = 'info', title, description, acknowledgeLabel = 'Entendido',
  onCancel, onConfirm, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar',
  destructive = false, isPending = false, pendingLabel = 'Procesando...', extraAction,
}: AlertDialogProps) {
  const Icon = ICONS[variant]
  const descriptionId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog.Root open={open} onOpenChange={v => !v && !isPending && onCancel()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#101828]/40 backdrop-blur-[2px]" />
        <Dialog.Content
          role="alertdialog"
          aria-describedby={description ? descriptionId : undefined}
          onOpenAutoFocus={e => {
            // Any confirm dialog focuses Cancelar (the safe option); the acknowledge-only variant focuses its single button.
            e.preventDefault()
            ;(onConfirm ? cancelRef.current : confirmRef.current)?.focus()
          }}
          className="fixed left-1/2 top-1/2 z-[60] grid w-[420px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 grid-cols-[auto_1fr] gap-x-3.5 gap-y-1 rounded-[14px] bg-white px-[22px] pb-[18px] pt-[22px] shadow-[0_20px_50px_-12px_rgba(0,0,0,0.35)] focus:outline-none"
        >
          <div className={`row-span-2 flex size-10 items-center justify-center rounded-full ${ICON_STYLES[variant]}`}>
            <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
          </div>
          <Dialog.Title className="mt-2 text-[16px] font-semibold text-[#101828]">{title}</Dialog.Title>
          <div id={descriptionId} className="min-w-0 text-[14px] leading-relaxed text-[#667085]">
            {description}
          </div>

          <div className="col-span-2 mt-4 flex justify-end gap-2">
            {onConfirm ? (
              <>
                <button ref={cancelRef} type="button" disabled={isPending} onClick={onCancel}
                  className={`${BTN} border border-[#E4E7EC] bg-white text-[#101828] hover:bg-[#F9FAFB]`}>
                  {cancelLabel}
                </button>
                {extraAction && (
                  <button type="button" disabled={isPending} onClick={extraAction.onClick}
                    className={`${BTN} border bg-white ${extraAction.destructive ? 'border-[#FDA29B] text-[#B42318] hover:bg-red-50' : 'border-[#E4E7EC] text-[#101828] hover:bg-[#F9FAFB]'}`}>
                    {extraAction.label}
                  </button>
                )}
                <button ref={confirmRef} type="button" disabled={isPending} onClick={onConfirm}
                  className={`${BTN} text-white ${destructive ? 'bg-[#D92D20] hover:bg-[#B42318]' : 'bg-[#2C6B2F] hover:bg-[#245A27]'}`}>
                  {isPending ? pendingLabel : confirmLabel}
                </button>
              </>
            ) : (
              <button ref={confirmRef} type="button" onClick={onCancel}
                className={`${BTN} bg-[#2C6B2F] text-white hover:bg-[#245A27]`}>
                {acknowledgeLabel}
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
