import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** White section card with the 12px title used across the item sheet and the recipes page. */
export function FormulaCard({ title, meta, actions, className, children }: {
  title: string
  meta?: ReactNode
  actions?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('rounded-xl border border-[#D3D8D0] bg-white', className)}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E8E2] px-6 py-4">
        <div className="flex items-center gap-3">
          <h2 className="text-[12px] font-semibold text-[#2F3833]">{title}</h2>
          {meta}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

export const TH = 'px-3 py-3 text-[12px] font-semibold text-[#2F3833]'

/** Small count pill shown next to a card title. */
export function CountPill({ value }: { value: number }) {
  return (
    <span className="rounded-[2px] bg-[#EEF0EB] px-2 py-0.5 text-[12px] font-semibold text-[#2F3833]">{value}</span>
  )
}
