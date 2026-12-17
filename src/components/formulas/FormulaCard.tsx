import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** White section card with the uppercase 12px title used across the item sheet and the recipes page. */
export function FormulaCard({ title, meta, actions, className, children }: {
  title: string
  meta?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('rounded-xl border border-[#E4E7EC] bg-white', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2F4F7] px-6 py-4">
        <div className="flex items-center gap-3">
          <h2 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#667085]">{title}</h2>
          {meta}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

export const TH = 'px-3 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-[#98A2B3]'

/** Small count pill shown next to a card title. */
export function CountPill({ value }: { value: number }) {
  return (
    <span className="rounded-full bg-[#F2F4F7] px-2 py-0.5 text-[12px] font-semibold text-[#344054]">{value}</span>
  )
}
