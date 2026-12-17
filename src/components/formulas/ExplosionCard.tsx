import { useQuery } from '@tanstack/react-query'
import { Download, Layers } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { saveBlob, unwrapBlobError } from '@/lib/file-download'
import { cn } from '@/lib/utils'
import { formatQuantity, type ExplosionResult } from '@/lib/formulas'
import { useToast } from '@/components/ui/use-toast'
import { CountPill, FormulaCard, TH } from './FormulaCard'

const DEPTH_COLORS = ['text-[#101828]', 'text-[#344054]', 'text-[#667085]', 'text-[#98A2B3]']
const EXPLOSION_DECIMALS = 6

/** Multi-level (all levels) explosion of a product with accumulated quantities and Excel export. */
export function ExplosionCard({ itemId, itemCode }: { itemId: number; itemCode: string }) {
  const { toast } = useToast()
  const { data, isLoading } = useQuery<ExplosionResult>({
    queryKey: ['explosion', itemId],
    queryFn: () => apiClient.get<ExplosionResult>(`/items/${itemId}/explosion`).then(r => r.data),
  })
  const lines = data?.lines ?? []

  const download = async () => {
    try {
      const res = await apiClient.get<Blob>(`/items/${itemId}/explosion/export`, { responseType: 'blob' })
        .catch(unwrapBlobError)
      saveBlob(res.data, `${itemCode}_explosion.xlsx`)
    } catch (err) {
      toast(translateApiError(err), { variant: 'error' })
    }
  }

  return (
    <FormulaCard
      title="Explosión (todos los niveles)"
      meta={lines.length > 0 ? <CountPill value={lines.length} /> : undefined}
      actions={
        <button
          type="button"
          onClick={download}
          disabled={lines.length === 0}
          className="flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-[13px] font-medium text-[#344054] transition hover:bg-[#F9FAFB] disabled:opacity-50"
        >
          <Download size={13} strokeWidth={2} aria-hidden="true" />
          Exportar explosión a Excel
        </button>
      }
    >
      {isLoading ? (
        <div className="px-6 py-8 text-center text-[13px] text-[#98A2B3]">Calculando explosión...</div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-[#98A2B3]">
          <Layers size={28} strokeWidth={1.5} aria-hidden="true" />
          <p className="text-[14px]">Este producto no tiene componentes</p>
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto">
          <table className="w-full text-[14px]">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#F2F4F7] text-left">
                <th scope="col" className={cn(TH, 'w-16 px-6')}>Nivel</th>
                <th scope="col" className={TH}>Código</th>
                <th scope="col" className={TH}>Nombre</th>
                <th scope="col" className={cn(TH, 'text-right')}>Cant. acumulada</th>
                <th scope="col" className={TH}>Unidad</th>
                <th scope="col" className={TH}>Padre</th>
              </tr>
            </thead>
            <tbody>
              {lines.map((line, i) => {
                const color = DEPTH_COLORS[Math.min(line.depth, DEPTH_COLORS.length - 1)]
                return (
                  <tr key={`${line.componentId}-${i}`} className="border-b border-[#F2F4F7] hover:bg-[#F9FAFB]">
                    <td className="px-6 py-2.5 text-[12px] text-[#98A2B3]">{line.depth + 1}</td>
                    <td className="px-3 py-2.5" style={{ paddingLeft: 12 + line.depth * 16 }}>
                      <span className={cn('font-mono text-[13px]', color)}>{line.componentCode}</span>
                    </td>
                    <td className={cn('px-3 py-2.5 text-[14px]', color)}>{line.componentName}</td>
                    <td className="px-3 py-2.5 text-right font-semibold text-[#101828]">
                      {formatQuantity(line.accumulatedQuantity, EXPLOSION_DECIMALS)}
                    </td>
                    <td className="px-3 py-2.5 text-[13px] text-[#667085]">{line.unit ?? '—'}</td>
                    <td className="px-3 py-2.5 font-mono text-[13px] text-[#667085]">{line.parentCode ?? '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </FormulaCard>
  )
}
