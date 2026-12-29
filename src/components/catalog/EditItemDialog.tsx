import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import type { ItemDetail } from '@/types/api.types'
import { FormDialog } from '@/components/ui/form-dialog'
import { translateApiError } from '@/lib/api-error'
import { ErrorBanner, FormField, FormSection } from '@/components/ui/form-field'
import { inputBase, textareaBase } from '@/components/ui/form-tokens'
import { useToast } from '@/components/ui/use-toast'
import { isUnitSegment } from '@/lib/unit-segments'

export function EditItemDialog({ open, item, onClose, onSaved }: {
  open: boolean; item: ItemDetail; onClose: () => void; onSaved: () => void
}) {
  const qc = useQueryClient()
  // Legacy habilidimm() (codificacion_c_02.pyw:1191-1233): any Kg./Und class shows the "[Kg./Item]"
  // suffix with dim3 locked; the "Desarrollo:" label applies to unit segments only.
  const isKgPerUnit = item.weightMethod === 'Kg./Und'
  const isUnitLabel = isUnitSegment(item.classSegmentCode)
  const [apiErr, setApiErr] = useState<string | null>(null)

  const { toast } = useToast()
  const { register, handleSubmit, reset, formState: { isDirty } } = useForm({
    defaultValues: {
      fullName:            item.fullName,
      abbreviation:        item.abbreviation ?? '',
      description:         '',
      functionName:        item.functionName ?? '',
      operationComplement: item.operationComplement ?? '',
      dim2:                item.dim2 != null ? String(item.dim2) : '',
      dim3:                item.dim3 != null ? String(item.dim3) : '',
      weight:              item.weight != null ? String(item.weight) : '',
      stockMin:            item.stockMin != null ? String(item.stockMin) : '',
      stockMax:            item.stockMax != null ? String(item.stockMax) : '',
      productionMemo:      item.productionMemo ?? '',
      observations:        item.observations ?? '',
    },
  })

  useEffect(() => {
    if (open) {
      reset({
        fullName:            item.fullName,
        abbreviation:        item.abbreviation ?? '',
        description:         '',
        functionName:        item.functionName ?? '',
        operationComplement: item.operationComplement ?? '',
        dim2:                item.dim2 != null ? String(item.dim2) : '',
        dim3:                item.dim3 != null ? String(item.dim3) : '',
        weight:              item.weight != null ? String(item.weight) : '',
        stockMin:            item.stockMin != null ? String(item.stockMin) : '',
        stockMax:            item.stockMax != null ? String(item.stockMax) : '',
        productionMemo:      item.productionMemo ?? '',
        observations:        item.observations ?? '',
      })
      setApiErr(null)
    }
  }, [open, item, reset])

  const m = useMutation({
    mutationFn: (d: Record<string, unknown>) => apiClient.put(`/items/${item.id}`, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['items-search'] })
      qc.invalidateQueries({ queryKey: ['item-detail', item.id] })
      qc.invalidateQueries({ queryKey: ['item-changes', item.id] })
      toast('Cambios guardados')
      onSaved()
      onClose()
    },
    onError: (err: unknown) => setApiErr(translateApiError(err, 'fallback.editItem')),
  })

  const onSubmit = (v: Record<string, string>) => {
    setApiErr(null)
    const payload: Record<string, unknown> = {
      typeId:              item.typeId,
      // None of these 6 fields are editable from this dialog, but ItemServiceImpl.applyRequest
      // does a full REPLACE from ItemRequest (not a merge) — omitting them doesn't just skip an
      // update, it silently overwrites real data with null on every save (material/
      // materialDevelopment/segmentCode/description) or fails backend validation outright
      // (unitPurchase is @NotBlank and both units are free choices validated against Measures).
      // Pass all of them through unchanged.
      segmentCode:         item.segmentCode,
      description:         item.description,
      material:            item.material,
      materialDevelopment: item.materialDevelopment,
      unitPurchase:        item.unitPurchase,
      unitConsumption:     item.unitConsumption,
      // Same full-REPLACE concern: unit factor, 4th dimension and the weight-in-name flag are not
      // editable here but must survive the save.
      unitConversionFactor: item.unitConversionFactor,
      dim4:                item.dim4 ?? null,
      sortOrder:           item.sortOrder,
      unitIssueItem:       item.unitIssueItem,
      piecesFraction:      item.piecesFraction,
      invoiceSaleMargin:   item.invoiceSaleMargin,
      invoiceStockMargin:  item.invoiceStockMargin,
      // Commercial data is edited in ItemCommercialCard (PATCH /items/{id}/commercial); pass it through.
      salePrice:           item.salePrice,
      costPrice:           item.costPrice,
      currency:            item.currency,
      daysLeadTime:        item.daysLeadTime,
      salePriceDate:       item.salePriceDate,
      costPriceDate:       item.costPriceDate,
      exchangeRate:        item.exchangeRate,
      showWeightInName:    item.showWeightInName ?? true,
      fullName:            v.fullName,
      abbreviation:        v.abbreviation || null,
      functionName:        v.functionName || null,
      operationComplement: v.operationComplement || null,
      dim2:                v.dim2 !== '' ? Number(v.dim2) : null,
      dim3:                v.dim3 !== '' ? Number(v.dim3) : null,
      stockMin:            v.stockMin !== '' ? Number(v.stockMin) : null,
      stockMax:            v.stockMax !== '' ? Number(v.stockMax) : null,
      productionMemo:      v.productionMemo || null,
      observations:        v.observations || null,
    }
    // Weight is only editable for classes with manual weight entry — for calculated
    // classes it's derived server-side and must not be overwritten from this dialog.
    if (item.manualWeight) {
      payload.weight = v.weight !== '' ? Number(v.weight) : null
    }
    m.mutate(payload)
  }

  return (
    <FormDialog
      open={open}
      title="Editar ítem"
      subtitle={item.fullCode}
      width="w-[640px]"
      onClose={onClose}
      footer={(
        <>
          <span className="text-[12.5px] text-[#4B5550]">{isDirty ? 'Hay cambios sin guardar' : ''}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose}
              className="rounded-lg border border-[#D3D8D0] bg-white px-4 py-2 text-[13px] font-semibold text-[#141A15] transition hover:bg-[#F6F7F4]">
              Cancelar
            </button>
            <button type="submit" form="edit-item-form" disabled={m.isPending}
              className="rounded-lg bg-[#2C6B2F] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#24582A] disabled:opacity-60">
              {m.isPending ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </>
      )}
    >
      <form id="edit-item-form" onSubmit={handleSubmit(onSubmit as never)} className="flex flex-col gap-5">

        <FormSection title="Identificación" first>
          <FormField label="Nombre completo" required>
            <input {...register('fullName', { required: true })} maxLength={145} className={inputBase} />
          </FormField>
          <div className="grid grid-cols-2 gap-4">
            <FormField label="Función" optional helper="Ej: Soporte lateral, Tapa frontal...">
              <input {...register('functionName')} maxLength={65} className={inputBase} />
            </FormField>
            <FormField label="Abreviatura" optional>
              <input {...register('abbreviation')} maxLength={25} className={inputBase} />
            </FormField>
          </div>
          <FormField label="Complemento operación" optional>
            <input {...register('operationComplement')} maxLength={145} className={inputBase} placeholder="Ej: galvanizado, pintado..." />
          </FormField>
        </FormSection>

        <FormSection title="Dimensiones y stock">
          <div className="grid grid-cols-2 gap-4">
            <FormField label={isUnitLabel ? 'Desarrollo:' : 'Dimensión 2'} optional>
              <div className="flex items-center gap-2">
                <input type="number" step="0.001" {...register('dim2')} className={inputBase} placeholder="0.000" />
                {isKgPerUnit && <span className="shrink-0 text-[13px] text-[#4B5550]">[Kg./Item]</span>}
              </div>
            </FormField>
            {!isKgPerUnit && (
            <FormField label="Dimensión 3" optional>
              <input type="number" step="0.001" {...register('dim3')} className={inputBase} placeholder="0.000" />
            </FormField>
            )}
            <FormField label="Stock mínimo" optional>
              <input type="number" step="0.001" {...register('stockMin')} className={inputBase} placeholder="0.000" />
            </FormField>
            <FormField label="Stock máximo" optional>
              <input type="number" step="0.001" {...register('stockMax')} className={inputBase} placeholder="0.000" />
            </FormField>
            {item.manualWeight && (
              <FormField label="Peso (kg)" optional helper="Esta clase carga el peso a mano">
                <input type="number" step="0.000001" {...register('weight')} className={inputBase} placeholder="0.000000" />
              </FormField>
            )}
          </div>
        </FormSection>

        <FormSection title="Notas">
          <FormField label="Memo producción" optional>
            <textarea {...register('productionMemo')} rows={2} className={textareaBase} />
          </FormField>
          <FormField label="Observaciones" optional>
            <textarea {...register('observations')} rows={2} className={textareaBase} />
          </FormField>
        </FormSection>

        {apiErr && <ErrorBanner message={apiErr} />}
      </form>
    </FormDialog>
  )
}
