import type { ReactNode } from 'react'

export function PageShell({ title, description, action, children }: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-between border-b border-[#D3D8D0] px-6 pb-[14px] pt-5">
        <div>
          <h1 className="text-[20px] font-semibold tracking-[-0.005em] text-[#141A15]">{title}</h1>
          {description && <p className="mt-0.5 text-[14px] text-[#4B5550]">{description}</p>}
        </div>
        {action && <div>{action}</div>}
      </header>
      <main className="flex-1 overflow-auto bg-[#F6F7F4] p-6">
        {children}
      </main>
    </div>
  )
}
