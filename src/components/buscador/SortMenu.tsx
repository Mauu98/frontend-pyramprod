import * as DropdownMenu from '@radix-ui/react-dropdown-menu'
import { ArrowDownAZ, ArrowDown01, ArrowUpDown, Check, ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SearchOrder } from '@/lib/item-search'

interface SortOption {
  value: SearchOrder
  label: string
  hint: string
  icon: LucideIcon
}

const OPTIONS: SortOption[] = [
  { value: 'code', label: 'Código', hint: 'De menor a mayor, agrupa por segmento y familia', icon: ArrowDown01 },
  { value: 'name', label: 'Nombre', hint: 'Alfabético por descripción, de la A a la Z', icon: ArrowDownAZ },
]

/** "Ordenar por" pill that opens a small menu with the available orders of the result list. */
export function SortMenu({ value, onChange }: { value: SearchOrder; onChange: (next: SearchOrder) => void }) {
  const current = OPTIONS.find(o => o.value === value) ?? OPTIONS[0]
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label={`Ordenar por ${current.label}`}
        className="group inline-flex h-10 items-center gap-2 rounded-lg border border-[#D3D8D0] bg-white pl-3 pr-2.5 text-[13px] text-[#4B5550] outline-none transition hover:border-[#2C6B2F] hover:bg-[#F6F7F4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] data-[state=open]:border-[#2C6B2F] data-[state=open]:bg-[#F6F7F4]"
      >
        <ArrowUpDown size={15} className="text-[#2C6B2F]" aria-hidden="true" />
        <span>Ordenar por</span>
        <span className="font-semibold text-[#141A15]">{current.label}</span>
        <ChevronDown size={14} aria-hidden="true" className="transition-transform group-data-[state=open]:rotate-180" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 w-[300px] rounded-lg border border-[#D3D8D0] bg-white p-1.5 shadow-lg"
        >
          <DropdownMenu.Label className="px-2.5 pb-1.5 pt-1 text-[12px] font-semibold text-[#4B5550]">
            Ordenar la lista por
          </DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={value} onValueChange={next => onChange(next as SearchOrder)}>
            {OPTIONS.map(option => {
              const Icon = option.icon
              return (
                <DropdownMenu.RadioItem
                  key={option.value}
                  value={option.value}
                  className="flex cursor-pointer items-start gap-3 rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-[#F3F4F1] data-[state=checked]:bg-[#E6EFE6]"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[#D3D8D0] bg-white text-[#2C6B2F]">
                    <Icon size={15} aria-hidden="true" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[14px] font-semibold text-[#141A15]">{option.label}</span>
                    <span className="text-[12px] leading-snug text-[#4B5550]">{option.hint}</span>
                  </span>
                  <DropdownMenu.ItemIndicator className="mt-1 text-[#2C6B2F]">
                    <Check size={16} aria-hidden="true" />
                  </DropdownMenu.ItemIndicator>
                </DropdownMenu.RadioItem>
              )
            })}
          </DropdownMenu.RadioGroup>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
