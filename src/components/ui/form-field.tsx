import { cn } from '@/lib/utils'
import { useContext, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { FormDialogFooterContext } from './form-dialog-context'
import { AlertCircle, ArrowRight } from 'lucide-react'

export { inputBase, textareaBase, inputError } from './form-tokens'

/** Label + input slot + helper + error */
export function FormField({
  label,
  required,
  optional,
  helper,
  error,
  className,
  labelExtra,
  children,
}: {
  label:      string
  required?:  boolean
  optional?:  boolean
  helper?:    string
  error?:     string | boolean
  className?: string
  labelExtra?: ReactNode
  children:   ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label className="flex items-center text-[12.5px] font-medium text-[#667085]">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
        {optional && (
          <span className="ml-2 text-[13px] font-normal text-[#98A2B3]">opcional</span>
        )}
        {labelExtra}
      </label>

      {children}

      {error ? (
        <p className="flex items-center gap-1.5 text-[13px] text-red-500">
          <AlertCircle size={12} strokeWidth={2.5} />
          {typeof error === 'string' ? error : 'Campo requerido'}
        </p>
      ) : helper ? (
        <p className="text-[13px] leading-relaxed text-[#98A2B3]">{helper}</p>
      ) : null}
    </div>
  )
}

/** Section block — very subtle header, generous gap between fields */
export function FormSection({
  title,
  children,
  first,
}: {
  title?:   string
  children: ReactNode
  first?:   boolean
}) {
  return (
    <div className={cn(!first && 'pt-1')}>
      {title && (
        <p className="mb-2.5 text-[12px] font-semibold text-[#667085]">
          {title}
        </p>
      )}
      <div className="flex flex-col gap-3.5">{children}</div>
    </div>
  )
}

/**
 * Primary action buttons. Inside a FormDialog they portal into the dialog's fixed footer (linked to the
 * enclosing <form> through the `form` attribute); outside a dialog they render as a sticky bar.
 */
export function FormActions({
  pending,
  isEdit,
  label,
  onClose,
  inline = false,
  leading,
}: {
  pending: boolean
  isEdit:  boolean
  label:   string
  onClose: () => void
  /** Render the buttons in place (right-aligned row) instead of in the dialog footer. */
  inline?: boolean
  /** Extra secondary action rendered before Cancelar (same footer slot). */
  leading?: ReactNode
}) {
  const footerSlot = useContext(FormDialogFooterContext)
  const marker = useRef<HTMLSpanElement>(null)
  const generatedId = useId()
  const [formId, setFormId] = useState<string | null>(null)

  // Layout effect: the form id is resolved before first paint, so the portal never shows a gap frame.
  useLayoutEffect(() => {
    const form = marker.current?.closest('form')
    if (!form) return
    if (!form.id) form.id = generatedId
    setFormId(form.id)
  }, [generatedId])

  const buttons = (
    <>
      {leading}
      <button
        type="button"
        onClick={onClose}
        className="shrink-0 rounded-lg border border-[#E4E7EC] bg-white px-4 py-2 text-[13px] font-semibold text-[#101828] transition hover:bg-[#F9FAFB]"
      >
        Cancelar
      </button>
      <button
        type="submit"
        form={formId ?? undefined}
        disabled={pending}
        className="flex items-center justify-center gap-2 rounded-lg bg-[#2C6B2F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#245A27] active:bg-[#1E4B21] disabled:opacity-50"
      >
        {pending ? (
          <>
            <div className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            Guardando...
          </>
        ) : (
          <>
            <ArrowRight size={14} strokeWidth={2.5} />
            {isEdit ? 'Guardar cambios' : label}
          </>
        )}
      </button>
    </>
  )

  if (inline) {
    return <div className="mt-1 flex justify-end gap-2">{buttons}</div>
  }

  if (footerSlot && formId) {
    return (
      <>
        <span ref={marker} hidden />
        {createPortal(<div className="ml-auto flex gap-2">{buttons}</div>, footerSlot)}
      </>
    )
  }

  // Fallback outside a FormDialog (`footerSlot === undefined`): sticky bar inside the form.
  // -bottom-5/-mb-5 push the bar over the FormDialog body padding so it sits flush with the dialog edge.
  return (
    <>
      <span ref={marker} hidden />
      {footerSlot === undefined && (
        <div className="sticky -bottom-5 -mx-6 -mb-5 mt-5 flex items-center justify-end gap-2 border-t border-[#E4E7EC] bg-white px-6 pb-4 pt-3">
          {buttons}
        </div>
      )}
    </>
  )
}

/** Read-only parent context badge */
export function ParentBadge({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-4 py-3.5">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">{label}</p>
      <p className="mt-1 text-[15px] font-semibold text-[#101828]">{value}</p>
    </div>
  )
}

/** Full-width error banner */
export function ErrorBanner({ message }: { message?: string }) {
  // Banners usually render at the bottom of a long scrolling form (below the fold): bring them
  // into view on mount and whenever the message changes so a failed save is never silent.
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [message])

  return (
    <div ref={ref} role="alert" className="flex items-start gap-3 rounded-lg border border-red-100 bg-red-50 px-4 py-4 text-[14px] text-red-600">
      <AlertCircle size={15} className="mt-0.5 shrink-0" strokeWidth={2} />
      <span className="leading-snug">
        {message ?? 'No se pudo guardar. Verificá los datos e intentá de nuevo.'}
      </span>
    </div>
  )
}
