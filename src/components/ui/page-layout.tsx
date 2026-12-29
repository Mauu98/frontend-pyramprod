import type { ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

interface PageLayoutProps {
  title:       string
  subtitle?:   string
  backTo?:     string
  actions?:    ReactNode
  children:    ReactNode
}

/** Standard full-page layout with header bar and padded content area. */
export function PageLayout({ title, subtitle, backTo, actions, children }: PageLayoutProps) {
  const navigate = useNavigate()

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F3F4F1]">
      {/* Header */}
      <header className="flex shrink-0 items-center gap-4 border-b border-[#D3D8D0] px-6 pb-[14px] pt-5">
        {backTo && (
          <button
            type="button"
            onClick={() => navigate({ to: backTo as never })}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] border border-[#D3D8D0] bg-white text-[#4B5550] transition hover:bg-[#F6F7F4]"
            aria-label="Volver"
          >
            <ArrowLeft size={15} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="text-[20px] font-semibold leading-tight tracking-[-0.005em] text-[#141A15]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[14px] text-[#4B5550]">{subtitle}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-6 [scrollbar-gutter:stable]">
        {children}
      </main>
    </div>
  )
}

/** Centered form card — use inside PageLayout for standalone create/edit pages. */
export function FormCard({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-[680px] rounded-[3px] border border-[#D3D8D0] bg-white p-6">
      {children}
    </div>
  )
}
