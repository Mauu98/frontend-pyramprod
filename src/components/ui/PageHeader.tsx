import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PageHeaderProps {
  /** Small accent line above the title (module name or breadcrumb). */
  kicker?: ReactNode
  title: ReactNode
  /** One-line help under the title. */
  help?: ReactNode
  /** Content placed before the text block (e.g. a back link). */
  leading?: ReactNode
  /** Right-aligned actions on the same row. */
  actions?: ReactNode
  /** Extra controls rendered between the text block and the actions (e.g. a search box). */
  children?: ReactNode
  className?: string
}

/**
 * Standard page header (design G): kicker, 20px title, optional help line, then a 1px bottom border.
 * No card, no icon box, no grid pattern.
 */
export function PageHeader({ kicker, title, help, leading, actions, children, className }: PageHeaderProps) {
  return (
    <header className={cn('shrink-0 px-6 pt-5', className)}>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3 border-b border-[#D3D8D0] pb-[14px]">
        {leading}
        <div className="min-w-0">
          {kicker && <p className="text-[13px] font-medium text-[#2C6B2F]">{kicker}</p>}
          <h1 className="truncate text-[20px] font-semibold leading-tight tracking-[-0.005em] text-[#141A15]">{title}</h1>
          {help && <p className="mt-0.5 text-[14px] text-[#4B5550]">{help}</p>}
        </div>
        {children}
        {actions && <div className="ml-auto flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </header>
  )
}
