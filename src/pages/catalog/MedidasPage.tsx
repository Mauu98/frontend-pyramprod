import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Trash2, Ruler, ArrowRightLeft } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { PageHeader } from '@/components/ui/PageHeader'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormField, FormActions, ErrorBanner } from '@/components/ui/form-field'
import { inputBase, inputError } from '@/components/ui/form-tokens'
import { useUnitEquivalencies } from '@/hooks/useUnitData'
import type { MeasureEquivalency } from '@/services/catalog.service'

// ─── Types ────────────────────────────────────────────────────────────────────

interface Measure { id: number; name: string }
interface Equivalency { id: number; equivalentMeasureId: number; equivalentMeasureName: string; factor: string }

// ─── Equivalencies dialog ─────────────────────────────────────────────────────

const formatFactor = (n: number) => n.toLocaleString('es-AR', { maximumSignificantDigits: 10 })

/** Read-only row for an equivalency stored on the other unit, shown inverted (1 / factor). */
function InverseEquivalencyRow({ unit, eq }: { unit: string; eq: MeasureEquivalency }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-[#D3D8D0] bg-[#F6F7F4] px-4 py-2.5">
      <span className="text-[14px] font-medium text-[#141A15]">
        1 <span className="text-[#4B5550]">{unit}</span> = <span className="text-[#2C6B2F] font-semibold">{formatFactor(1 / Number(eq.factor))}</span> {eq.fromUnit}
      </span>
      <span className="ml-auto text-[12px] text-[#646D67]" title={`Calculada desde 1 ${eq.fromUnit} = ${formatFactor(Number(eq.factor))} ${unit}`}>
        desde {eq.fromUnit}
      </span>
    </div>
  )
}

function EquivalencyRow({ unit, eq, onDelete, deleting, deleteError, onResetError }: {
  unit: string; eq: Equivalency; onDelete: () => void; deleting: boolean
  deleteError: string | null; onResetError: () => void
}) {
  const [confirming, setConfirming] = useState(false)
  const openConfirm = () => { onResetError(); setConfirming(true) }
  const closeConfirm = () => { setConfirming(false); onResetError() }
  return (
    <>
      <AlertDialog
        open={confirming}
        variant="warning"
        destructive
        title="¿Eliminar equivalencia?"
        description={(
          <>
            Se elimina la equivalencia con <strong>{eq.equivalentMeasureName}</strong>
            {deleteError && (
              <span role="alert" className="mt-3 block rounded-lg bg-red-50 px-3 py-2 text-[13px] leading-snug text-red-600">
                {deleteError}
              </span>
            )}
          </>
        )}
        confirmLabel="Eliminar"
        pendingLabel="Eliminando..."
        isPending={deleting}
        onConfirm={onDelete}
        onCancel={closeConfirm}
      />
      <div className="flex items-center gap-2 rounded-lg border border-[#D3D8D0] bg-white px-4 py-2.5">
        <span className="text-[14px] font-medium text-[#141A15]">
          1 <span className="text-[#4B5550]">{unit}</span> = <span className="text-[#2C6B2F] font-semibold">{formatFactor(Number(eq.factor))}</span> {eq.equivalentMeasureName}
        </span>
        <button
          onClick={openConfirm}
          className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg text-[#646D67] hover:bg-red-50 hover:text-red-500"
        >
          <Trash2 size={13} strokeWidth={2} />
        </button>
      </div>
    </>
  )
}

function EquivalenciesDialog({ measure, onClose, allMeasures }: {
  measure: Measure; onClose: () => void; allMeasures: Measure[]
}) {
  const qc = useQueryClient()
  const key = ['equivalencies', measure.id]

  const { data: equivalencies = [], isLoading } = useQuery<Equivalency[]>({
    queryKey: key,
    queryFn: () => apiClient.get<Equivalency[]>(`/measures/${measure.id}/equivalencies`).then(r => r.data),
  })
  // Rows are stored in one direction only; show the ones stored on the other unit too.
  const { data: allEquivalencies = [], isLoading: loadingAll, isError: allFailed } = useUnitEquivalencies()
  const inverse = allEquivalencies.filter(e => e.toUnit === measure.name && Number(e.factor) > 0)
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key })
    qc.invalidateQueries({ queryKey: ['measure-equivalencies'] })
  }

  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: { equivalentMeasureId: '', factor: '' },
  })

  const addMut = useMutation({
    mutationFn: (d: { equivalentMeasureId: string; factor: string }) =>
      apiClient.post(`/measures/${measure.id}/equivalencies`, {
        equivalentMeasureId: Number(d.equivalentMeasureId),
        factor: Number(d.factor),
      }),
    onSuccess: () => { refresh(); reset() },
  })

  const deleteMut = useMutation({
    mutationFn: (equiId: number) => apiClient.delete(`/measures/${measure.id}/equivalencies/${equiId}`),
    onSuccess: refresh,
  })

  // A pair already related in either direction can't be added again (it would duplicate the factor).
  const usedIds = new Set(equivalencies.map(e => e.equivalentMeasureId))
  const inverseNames = new Set(inverse.map(e => e.fromUnit))
  const available = allMeasures.filter(m => m.id !== measure.id && !usedIds.has(m.id) && !inverseNames.has(m.name))

  return (
    <FormDialog open title={`Equivalencias — ${measure.name}`} onClose={onClose} width="w-[520px]">
      <div className="flex flex-col gap-5">
        {/* List */}
        <div className="flex flex-col gap-2">
          {isLoading || loadingAll ? (
            <p className="py-4 text-center text-[13px] text-[#646D67]">Cargando...</p>
          ) : equivalencies.length === 0 && inverse.length === 0 ? (
            <p className="py-4 text-center text-[13px] text-[#646D67]">Sin equivalencias registradas</p>
          ) : (
            <>
              {equivalencies.map(eq => (
                <EquivalencyRow
                  key={eq.id}
                  unit={measure.name}
                  eq={eq}
                  onDelete={() => deleteMut.mutate(eq.id)}
                  deleting={deleteMut.isPending}
                  deleteError={deleteMut.isError ? translateApiError(deleteMut.error) : null}
                  onResetError={deleteMut.reset}
                />
              ))}
              {inverse.map(eq => <InverseEquivalencyRow key={`inv-${eq.id}`} unit={measure.name} eq={eq} />)}
            </>
          )}
        </div>

        {/* Without the full list we can't tell which pairs already exist in reverse, so don't allow adding. */}
        {allFailed && <ErrorBanner message="No se pudieron cargar todas las equivalencias. Cerrá y volvé a abrir para reintentar." />}

        {/* Add form */}
        {!allFailed && available.length > 0 && (
          <>
            <div className="border-t border-[#E4E8E2]" />
            <form onSubmit={handleSubmit(d => addMut.mutate(d))} className="flex flex-col gap-4">
              <p className="text-[13px] font-semibold text-[#2F3833]">Agregar equivalencia</p>
              <p className="text-[12px] text-[#4B5550]">
                1 <span className="font-medium text-[#141A15]">{measure.name}</span> equivale a:
              </p>
              <div className="flex gap-3">
                <FormField label="Factor" required error={!!errors.factor && 'Requerido'} className="w-36">
                  <input
                    type="number"
                    step="any"
                    min="0.00000001"
                    {...register('factor', { required: true, min: 0.00000001 })}
                    className={cn(inputBase, errors.factor && inputError)}
                    placeholder="Ej: 1000"
                  />
                </FormField>
                <FormField label="Unidad equivalente" required error={!!errors.equivalentMeasureId && 'Requerido'} className="flex-1">
                  <select
                    {...register('equivalentMeasureId', { required: true })}
                    className={cn(inputBase, errors.equivalentMeasureId && inputError)}
                  >
                    <option value="">Seleccionar...</option>
                    {available.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </FormField>
              </div>
              {addMut.isError && <ErrorBanner message={translateApiError(addMut.error, 'fallback.addEquivalency')} />}
              <FormActions pending={addMut.isPending} isEdit={false} label="Agregar" onClose={onClose} inline />
            </form>
          </>
        )}
      </div>
    </FormDialog>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function MedidasPage() {
  const [equiMeasure, setEquiMeasure] = useState<Measure | null>(null)

  const { data: measures = [], isLoading } = useQuery<Measure[]>({
    queryKey: ['measures'],
    queryFn: () => apiClient.get<Measure[]>('/measures').then(r => r.data),
  })

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F3F4F1]">
      <PageHeader
        kicker="Codificación"
        title="Unidades de medida"
        help={`${measures.length} unidades registradas`}
      />

      {/* Table */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-[700px]">
          <div className="overflow-hidden rounded-xl border border-[#D3D8D0] bg-white">
            {isLoading ? (
              <div className="flex items-center justify-center py-16 text-[14px] text-[#646D67]">
                Cargando...
              </div>
            ) : measures.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-16 text-[#646D67]">
                <Ruler size={28} strokeWidth={1.5} />
                <p className="text-[14px]">Sin unidades de medida</p>
              </div>
            ) : (
              <table className="w-full text-[14px]">
                <thead>
                  <tr className="border-b border-[#E4E8E2]">
                    <th className="w-20 px-6 py-3 text-left text-[12px] font-semibold text-[#2F3833]">ID</th>
                    <th className="px-4 py-3 text-left text-[12px] font-semibold text-[#2F3833]">Nombre</th>
                    <th className="w-28 px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {measures.map(m => {
                    return (
                      <tr key={m.id} className="border-b border-[#E4E8E2] hover:bg-[#F6F7F4]">
                        <td className="px-6 py-3.5 text-[13px] text-[#646D67]">{m.id}</td>
                        <td className="px-4 py-3.5 font-medium text-[#141A15]">{m.name}</td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1 justify-end">
                            <button
                              onClick={() => setEquiMeasure(m)}
                              title="Equivalencias"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#646D67] hover:bg-[#EEF0EB] hover:text-[#2C6B2F]"
                            >
                              <ArrowRightLeft size={13} strokeWidth={2} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {equiMeasure && (
        <EquivalenciesDialog
          measure={equiMeasure}
          allMeasures={measures}
          onClose={() => setEquiMeasure(null)}
        />
      )}
    </div>
  )
}
