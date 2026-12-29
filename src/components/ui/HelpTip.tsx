import { useState } from 'react'
import { HelpCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Inline help: a small "?" button that toggles a floating text panel (below the button, or above it). */
export function HelpTip({ text, label = 'Ayuda', placement = 'below', align = 'left', className }: {
  text: string
  label?: string
  placement?: 'below' | 'above'
  align?: 'left' | 'right'
  className?: string
}) {
  const [open, setOpen] = useState(false)
  return (
    <span className={cn('relative ml-1.5 inline-flex', className)}>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className="flex h-4 w-4 items-center justify-center rounded-full text-[#98A2B3] transition hover:text-[#2C6B2F]"
      >
        <HelpCircle size={14} strokeWidth={2} />
      </button>
      {open && (
        <div
          role="tooltip"
          className={cn(
            'absolute z-10 w-72 rounded-lg border border-[#E4E7EC] bg-white p-3 text-left text-[12px] font-normal normal-case leading-relaxed tracking-normal text-[#475467] shadow-lg',
            placement === 'below' ? 'top-6' : 'bottom-6',
            align === 'left' ? 'left-0' : 'right-0',
          )}
        >
          {text}
        </div>
      )}
    </span>
  )
}
