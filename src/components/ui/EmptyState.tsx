import type { LucideIcon } from 'lucide-react'

export function EmptyState({ icon: Icon, title, description }: {
  icon: LucideIcon
  title: string
  description?: string
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#EEF0EB]">
        <Icon size={24} className="text-[#646D67]" />
      </div>
      <p className="text-sm font-medium text-[#2F3833]">{title}</p>
      {description && <p className="mt-1 text-xs text-[#646D67]">{description}</p>}
    </div>
  )
}
