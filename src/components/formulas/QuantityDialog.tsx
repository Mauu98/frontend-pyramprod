import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormActions, ErrorBanner } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import type { FormulaLine } from '@/lib/formulas'

const MIN_QUANTITY = 0.001

/** Small dialog to change the quantity and memo of one recipe line; saves immediately. */
export function QuantityDialog({ line, onClose, onSaved }: {
  line: FormulaLine | null
  onClose: () => void
  onSaved: () => void
}) {
  return (
    <FormDialog
      open={line !== null}
      title="Modificar cantidad"
      subtitle={line ? `${line.componentCode} — ${line.componentName}` : undefined}
      onClose={onClose}
      width="w-[440px]"
    >
      {line && <QuantityForm key={line.id} line={line} onClose={onClose} onSaved={onSaved} />}
    </FormDialog>
  )
}

function QuantityForm({ line, onClose, onSaved }: { line: FormulaLine; onClose: () => void; onSaved: () => void }) {
  const [quantity, setQuantity] = useState(String(line.quantity))
  const [memo, setMemo] = useState(line.memo ?? '')
  const [apiError, setApiError] = useState<string | null>(null)

  const mut = useMutation({
    mutationFn: () => apiClient.put(`/formulas/${line.id}`, { quantity: Number(quantity), memo: memo || null }),
    onSuccess: () => { onSaved(); onClose() },
    onError: (err: unknown) => setApiError(translateApiError(err, 'fallback.updateFormulaLine')),
  })

  return (
    <form
      onSubmit={e => { e.preventDefault(); if (Number(quantity) >= MIN_QUANTITY) mut.mutate() }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <label htmlFor="quantity-dialog-quantity" className="text-[14px] font-medium text-[#344054]">
          Cantidad{line.componentUnit ? ` (${line.componentUnit})` : ''}
        </label>
        <input
          id="quantity-dialog-quantity"
          type="number"
          step="0.001"
          min="0.001"
          autoFocus
          value={quantity}
          onChange={e => setQuantity(e.target.value)}
          className={cn(inputBase, 'text-right')}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="quantity-dialog-memo" className="text-[14px] font-medium text-[#344054]">
          Memo <span className="ml-2 text-[13px] font-normal text-[#98A2B3]">opcional</span>
        </label>
        <input id="quantity-dialog-memo" value={memo} onChange={e => setMemo(e.target.value)} className={inputBase} />
      </div>
      {apiError && <ErrorBanner message={apiError} />}
      <FormActions pending={mut.isPending} isEdit label="Guardar" onClose={onClose} />
    </form>
  )
}
