import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormActions, ErrorBanner } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import type { ItemSearchResult } from '@/lib/formulas'
import { ItemSearchInput } from './ItemSearchInput'

/** Dialog that adds one component (with quantity and memo) to a product's recipe. */
export function AddFormulaDialog({ open, onClose, productId, onSaved }: {
  open: boolean
  onClose: () => void
  productId: number
  onSaved: () => void
}) {
  const [selected, setSelected] = useState<ItemSearchResult | null>(null)
  const [quantity, setQuantity] = useState('')
  const [memo, setMemo] = useState('')
  const [apiError, setApiError] = useState<string | null>(null)

  const close = () => {
    setSelected(null); setQuantity(''); setMemo(''); setApiError(null)
    onClose()
  }

  const mut = useMutation({
    mutationFn: () => apiClient.post('/formulas', {
      productId,
      componentId: selected!.id,
      quantity: Number(quantity),
      memo: memo || null,
    }),
    onSuccess: () => { onSaved(); close() },
    onError: (err: unknown) => setApiError(translateApiError(err, 'fallback.addFormulaLine')),
  })

  const canSubmit = selected && quantity && Number(quantity) > 0

  return (
    <FormDialog open={open} title="Agregar componente" onClose={close} width="w-[500px]">
      <form
        onSubmit={e => { e.preventDefault(); if (canSubmit) mut.mutate() }}
        className="flex flex-col gap-7"
      >
        <div className="flex flex-col gap-2">
          <span className="text-[14px] font-medium text-[#344054]">
            Componente <span className="ml-1 text-red-500">*</span>
          </span>
          <ItemSearchInput
            selected={selected}
            onSelect={setSelected}
            ariaLabel="Buscar componente"
            placeholder="Buscar por código o nombre..."
          />
        </div>

        <div className="grid grid-cols-2 gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="add-formula-quantity" className="text-[14px] font-medium text-[#344054]">
              Cantidad <span className="ml-1 text-red-500">*</span>
            </label>
            <input
              id="add-formula-quantity"
              type="number"
              step="0.001"
              min="0.001"
              value={quantity}
              onChange={e => setQuantity(e.target.value)}
              className={cn(inputBase, 'text-right')}
              placeholder="1.000"
            />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="add-formula-memo" className="text-[14px] font-medium text-[#344054]">
              Memo <span className="ml-2 text-[13px] font-normal text-[#98A2B3]">opcional</span>
            </label>
            <input
              id="add-formula-memo"
              value={memo}
              onChange={e => setMemo(e.target.value)}
              className={inputBase}
              placeholder="Nota..."
            />
          </div>
        </div>

        {apiError && <ErrorBanner message={apiError} />}
        <FormActions pending={mut.isPending} isEdit={false} label="Agregar componente" onClose={close} />
      </form>
    </FormDialog>
  )
}
