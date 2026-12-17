import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ExternalLink, Package2 } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { cn } from '@/lib/utils'
import { formatQuantity, type FormulaLine } from '@/lib/formulas'
import { FormulaCard, TH } from './FormulaCard'

/** Read-only recipe summary for the item sheet, with a link to the editable Fórmulas page. */
export function ReadOnlyFormulaCard({ itemId }: { itemId: number }) {
  const { data: lines = [], isLoading } = useQuery<FormulaLine[]>({
    queryKey: ['formulas', itemId],
    queryFn: () => apiClient.get<FormulaLine[]>(`/formulas?productId=${itemId}`).then(r => r.data),
  })

  return (
    <FormulaCard
      title={`Fórmula · ${lines.length} ${lines.length === 1 ? 'componente' : 'componentes'}`}
      actions={
        <Link
          to="/app/formulas"
          search={{ itemId }}
          className="flex items-center gap-1.5 rounded-lg bg-[#2C6B2F] px-3 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#245A27]"
        >
          Abrir en Fórmulas
          <ExternalLink size={13} strokeWidth={2.5} aria-hidden="true" />
        </Link>
      }
    >
      {isLoading ? (
        <div className="px-6 py-8 text-center text-[13px] text-[#98A2B3]">Cargando...</div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-[#98A2B3]">
          <Package2 size={28} strokeWidth={1.5} aria-hidden="true" />
          <p className="text-[14px]">Sin componentes</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-[#F2F4F7] text-left">
                <th scope="col" className={cn(TH, 'px-6')}>Código</th>
                <th scope="col" className={TH}>Descripción</th>
                <th scope="col" className={cn(TH, 'text-right')}>Cantidad</th>
                <th scope="col" className={TH}>Medida</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(line => (
                <tr key={line.id} className="border-b border-[#F2F4F7]">
                  <td className="px-6 py-3 font-mono text-[13px] text-[#344054]">{line.componentCode}</td>
                  <td className="px-3 py-3 text-[14px] text-[#101828]">{line.componentName}</td>
                  <td className="px-3 py-3 text-right font-semibold text-[#101828]">{formatQuantity(line.quantity)}</td>
                  <td className="px-3 py-3 text-[13px] text-[#667085]">{line.componentUnit ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </FormulaCard>
  )
}
