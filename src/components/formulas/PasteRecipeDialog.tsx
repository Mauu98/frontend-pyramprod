import { useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormActions, ErrorBanner } from '@/components/ui/form-field'
import {
  buildPasteOverrides, findPasteDuplicates, formatQuantity,
  type DuplicateChoice, type FormulaLine, type RecipeRef,
} from '@/lib/formulas'

/** Dialog that pastes the copied recipe onto the open one, asking what to do with repeated components. */
export function PasteRecipeDialog({ open, source, target, targetLines, onClose, onSaved }: {
  open: boolean
  source: RecipeRef | null
  target: RecipeRef
  targetLines: FormulaLine[]
  onClose: () => void
  onSaved: (result: { added: number; summed: number }) => void
}) {
  const [choices, setChoices] = useState<Record<number, DuplicateChoice>>({})
  const [apiError, setApiError] = useState<string | null>(null)

  const { data: sourceLines, isLoading } = useQuery<FormulaLine[]>({
    queryKey: ['formulas', source?.id],
    queryFn: () => apiClient.get<FormulaLine[]>(`/formulas?productId=${source!.id}`).then(r => r.data),
    enabled: open && source !== null,
  })

  const close = () => {
    setChoices({}); setApiError(null)
    onClose()
  }

  const duplicates = useMemo(
    () => findPasteDuplicates(sourceLines ?? [], targetLines),
    [sourceLines, targetLines],
  )
  const total = sourceLines?.length ?? 0
  const others = total - duplicates.length

  const overrides = buildPasteOverrides(duplicates, choices)
  const mut = useMutation({
    mutationFn: () => apiClient.post('/formulas/copy', {
      sourceProductId: source!.id,
      targetProductId: target.id,
      onDuplicate: 'SKIP',
      overrides,
    }),
    onSuccess: () => { onSaved({ added: others, summed: Object.keys(overrides).length }); close() },
    onError: (err: unknown) => setApiError(translateApiError(err, 'fallback.copyFormula')),
  })

  const choiceOf = (componentId: number): DuplicateChoice => choices[componentId] ?? 'ADD'

  return (
    <>
    <FormDialog open={open} title="Pegar receta" onClose={close} width="w-[560px]">
      <form
        onSubmit={e => { e.preventDefault(); if (total > 0) mut.mutate() }}
        className="flex flex-col gap-6"
      >
        {isLoading || !source ? (
          <p className="text-[14px] text-[#98A2B3]">Cargando receta...</p>
        ) : (
          <>
            <p className="text-[14px] text-[#344054]">
              Pegar los <strong>{total}</strong> componentes de <strong className="font-mono">{source.code}</strong> en{' '}
              <strong className="font-mono">{target.code}</strong>.
            </p>

            {duplicates.length > 0 && (
              <div className="flex flex-col gap-4">
                <p className="text-[13px] text-[#667085]">Estos componentes ya están en la receta de destino:</p>
                {duplicates.map(dup => {
                  const unit = dup.unit ?? 'Un.'
                  const name = `dup-${dup.componentId}`
                  return (
                    <fieldset key={dup.componentId} className="rounded-lg border border-[#E4E7EC] px-4 py-3">
                      <legend className="px-1 text-[13px] font-semibold text-[#101828]">
                        <span className="font-mono">{dup.componentCode}</span> {dup.componentName}
                      </legend>
                      <div className="flex flex-col gap-2">
                        <label className="flex cursor-pointer items-center gap-3 text-[14px] text-[#344054]">
                          <input
                            type="radio"
                            name={name}
                            checked={choiceOf(dup.componentId) === 'ADD'}
                            onChange={() => setChoices(c => ({ ...c, [dup.componentId]: 'ADD' }))}
                            className="accent-[#2C6B2F]"
                          />
                          Sumar la cantidad copiada (+{formatQuantity(dup.sourceQuantity)} → {formatQuantity(dup.targetQuantity + dup.sourceQuantity)} {unit})
                        </label>
                        <label className="flex cursor-pointer items-center gap-3 text-[14px] text-[#344054]">
                          <input
                            type="radio"
                            name={name}
                            checked={choiceOf(dup.componentId) === 'KEEP'}
                            onChange={() => setChoices(c => ({ ...c, [dup.componentId]: 'KEEP' }))}
                            className="accent-[#2C6B2F]"
                          />
                          Dejarlo como está
                        </label>
                      </div>
                    </fieldset>
                  )
                })}
              </div>
            )}

            {duplicates.length > 0 && others > 0 && (
              <p className="text-[13px] text-[#667085]">
                Los otros {others} componentes se agregan con su cantidad.
              </p>
            )}
            {total === 0 && <ErrorBanner message="La receta copiada no tiene componentes." />}
          </>
        )}
        <FormActions pending={mut.isPending} isEdit={false} label="Pegar receta" onClose={close} />
      </form>
    </FormDialog>
    <AlertDialog
      open={apiError !== null}
      variant="error"
      title="No se pudo pegar la receta"
      description={apiError}
      onCancel={() => setApiError(null)}
    />
    </>
  )
}
