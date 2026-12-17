import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Package2 } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { canHaveRecipe, formatQuantity, type FormulaLine } from '@/lib/formulas'
import { CountPill, FormulaCard, TH } from './FormulaCard'

/** Where-used of a product: the recipes that include it, with a jump to each one. */
export function DestinosCard({ itemId }: { itemId: number }) {
  const { data: lines = [], isLoading } = useQuery<FormulaLine[]>({
    queryKey: ['destinos', itemId],
    queryFn: () => apiClient.get<FormulaLine[]>(`/formulas/by-component?componentId=${itemId}`).then(r => r.data),
  })

  return (
    <FormulaCard
      title="Destinos (dónde se usa)"
      meta={lines.length > 0 ? <CountPill value={lines.length} /> : undefined}
    >
      {isLoading ? (
        <div className="px-6 py-8 text-center text-[13px] text-[#98A2B3]">Cargando...</div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-[#98A2B3]">
          <Package2 size={28} strokeWidth={1.5} aria-hidden="true" />
          <p className="text-[14px]">Este artículo no está incluido en ninguna receta</p>
        </div>
      ) : (
        <div className="max-h-[360px] overflow-auto">
          <table className="w-full text-[14px]">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#F2F4F7] text-left">
                <th scope="col" className={cn(TH, 'px-6')}>Producto</th>
                <th scope="col" className={cn(TH, 'text-right')}>Cant.</th>
                <th scope="col" className={TH}><span className="sr-only">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {lines.map(line => (
                <tr key={line.id} className="border-b border-[#F2F4F7] hover:bg-[#F9FAFB]">
                  <td className="px-6 py-3">
                    <span className="font-mono text-[13px] text-[#344054]">{line.productCode}</span>{' '}
                    <span className="text-[14px] text-[#101828]">{line.productName}</span>
                  </td>
                  <td className="px-3 py-3 text-right text-[14px] font-semibold text-[#101828]">{formatQuantity(line.quantity)}</td>
                  <td className="px-3 py-3 text-right">
                    {canHaveRecipe(line.productCode) && (
                      <Link
                        to="/app/formulas"
                        search={{ itemId: line.productId }}
                        className="text-[13px] font-medium text-[#2C6B2F] hover:underline"
                      >
                        Saltar a receta
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FormulaCard>
  )
}
