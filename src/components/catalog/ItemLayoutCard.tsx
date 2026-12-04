import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { translateApiError } from '@/lib/api-error'
import { ErrorBanner } from '@/components/ui/form-field'
import { catalogService, type WarehouseLayoutValue, type WarehouseLevel } from '@/services/catalog.service'
import { useWarehouseLayout } from '@/hooks/useWarehouseLayout'
import { LAYOUT_LEVELS } from '@/lib/warehouse-layout'
import type { ItemDetail } from '@/types/api.types'

type Slots = [string | null, string | null, string | null]

const SLOT_LABELS = ['Ubicación 1', 'Ubicación 2', 'Ubicación 3']
const SAVED_TOAST_MS = 3000

function savedSlots(item: ItemDetail): Slots {
  return [item.warehouseZone, item.warehouseRack, item.warehouseSlot]
}

function sameSlots(a: Slots, b: Slots) {
  return a.every((value, i) => value === b[i])
}

function optionLabel(value: WarehouseLayoutValue) {
  return value.name ? `${value.code} · ${value.name}` : value.code
}

function CardShell({ children, footer, className }: { children: React.ReactNode; footer?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col rounded-xl border border-[#E4E7EC] bg-white', className)}>
      <div className="border-b border-[#F2F4F7] px-6 py-4">
        <h3 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#667085]">Ubicaciones</h3>
      </div>
      <div className="flex flex-1 flex-col gap-5 px-6 py-5">{children}</div>
      {footer}
    </div>
  )
}

const SLOT_BUTTON = 'rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#344054] hover:bg-[#F2F4F7] disabled:cursor-not-allowed disabled:opacity-45'

function SlotRow({ label, value, original, canChange, onChange, onClear }: {
  label: string
  value: string | null
  original: string | null
  canChange: boolean
  onChange?: () => void
  onClear: () => void
}) {
  const changed = value !== original
  return (
    <div className="grid grid-cols-[88px_1fr_auto] items-center gap-3 border-b border-[#F2F4F7] py-2.5 last:border-0">
      <span className="text-[13px] text-[#98A2B3]">{label}</span>
      <span className={cn(
        'min-w-0 break-words text-[14px]',
        value ? 'font-mono font-semibold' : changed ? 'text-amber-700' : 'text-[#98A2B3]',
        value && (changed ? 'text-amber-700' : 'text-[#344054]'),
      )}>
        {value ?? (changed ? 'Se quitará al guardar' : 'Sin asignar')}
      </span>
      <div className="flex gap-2">
        {onChange && (
          <button type="button" onClick={onChange} disabled={!canChange} className={SLOT_BUTTON}>
            Cambiar
          </button>
        )}
        <button type="button" onClick={onClear} disabled={value === null} className={SLOT_BUTTON}>
          Quitar
        </button>
      </div>
    </div>
  )
}

/** Locations card of the item sheet: pick a position, assign it to one of the 3 slots and save. */
export function ItemLayoutCard({ item, className }: { item: ItemDetail; className?: string }) {
  const qc = useQueryClient()
  const { data: values = [], isLoading } = useWarehouseLayout()
  const saved = savedSlots(item)

  const [picked, setPicked] = useState<Partial<Record<WarehouseLevel, string>>>({})
  // null means "no local edits": the draft is then the server copy, so it never goes stale.
  const [edited, setEdited] = useState<Slots | null>(null)
  const draft = edited ?? saved
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!justSaved) return
    const timer = setTimeout(() => setJustSaved(false), SAVED_TOAST_MS)
    return () => clearTimeout(timer)
  }, [justSaved])

  const save = useMutation({
    mutationFn: () => catalogService.updateItemLocations(item.id, {
      location1: draft[0], location2: draft[1], location3: draft[2],
    }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['item-detail', item.id] })
      void qc.invalidateQueries({ queryKey: ['item-changes', item.id] })
      setEdited(null)
      setJustSaved(true)
    },
  })

  if (isLoading) {
    return <CardShell className={className}><p className="text-[13px] text-[#98A2B3]">Cargando...</p></CardShell>
  }

  const byLevel = (level: WarehouseLevel) => values.filter(v => v.level === level)
  const missing = LAYOUT_LEVELS.filter(l => byLevel(l.level).length === 0)
  const canPick = missing.length === 0

  const current = (level: WarehouseLevel) => picked[level] ?? byLevel(level)[0].code
  const dirty = !sameSlots(draft, saved)
  // Live position built from the selects; "Cambiar" assigns it straight to the clicked slot.
  const position = canPick ? LAYOUT_LEVELS.map(l => current(l.level)).join('-') : null

  const setSlot = (index: number, value: string | null) => {
    setEdited(draft.map((v, i) => (i === index ? value : v)) as Slots)
    setJustSaved(false)
  }

  const assign = (index: number) => {
    if (position) setSlot(index, position)
  }

  const footer = dirty && (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-[#F2F4F7] bg-[#FFFAEB] px-6 py-3">
      <span className="text-[13px] font-medium text-[#B54708]">Hay cambios sin guardar</span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { setEdited(null); save.reset() }}
          className="rounded-lg border border-[#E4E7EC] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#344054] hover:bg-[#F2F4F7]"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="rounded-lg bg-[#2C6B2F] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#245826] disabled:opacity-50"
        >
          {save.isPending ? 'Guardando...' : 'Guardar ubicaciones'}
        </button>
      </div>
    </div>
  )

  return (
    <CardShell className={className} footer={footer}>
      {!canPick ? (
        <div className="rounded-lg border border-dashed border-[#E4E7EC] bg-[#F9FAFB] px-4 py-3">
          <p className="text-[13px] text-[#344054]">
            Todavía no hay valores cargados para: {missing.map(l => l.label).join(', ')}.
          </p>
          <Link to="/app/layout" className="mt-1 inline-block text-[13px] font-semibold text-[#2C6B2F] hover:underline">
            Ir a Ubicaciones de planta
          </Link>
        </div>
      ) : (
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">Posición en planta</p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {LAYOUT_LEVELS.map(l => (
            <label key={l.level} className="flex flex-col gap-1 text-[12px] text-[#667085]">
              {l.label}
              <select
                value={current(l.level)}
                onChange={e => setPicked(prev => ({ ...prev, [l.level]: e.target.value }))}
                className="w-full rounded-lg border border-[#E4E7EC] bg-white px-2 py-1.5 text-[14px] tabular-nums text-[#344054] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]"
              >
                {byLevel(l.level).map(v => <option key={v.id} value={v.code}>{optionLabel(v)}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-[#667085]">Posición elegida</span>
          <span aria-live="polite" className="rounded-md bg-[#EEF6EE] px-2.5 py-1 font-mono text-[13px] font-semibold text-[#2C6B2F]">
            {position}
          </span>
        </div>
      </div>
      )}

      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">Asignadas al artículo (hasta 3)</p>
        {draft.map((value, i) => (
          <SlotRow
            key={SLOT_LABELS[i]}
            label={SLOT_LABELS[i]}
            value={value}
            original={saved[i]}
            canChange={position !== null && position !== value}
            onChange={canPick ? () => assign(i) : undefined}
            onClear={() => setSlot(i, null)}
          />
        ))}
        {canPick && (
          <p className="mt-2 text-[12px] text-[#667085]">
            Elegí la posición con los combos y tocá "Cambiar" en la ubicación que querés reemplazar.
          </p>
        )}
      </div>

      {save.isError && <ErrorBanner message={translateApiError(save.error, 'fallback.saveLocations')} />}
      {justSaved && <p className="text-[13px] font-semibold text-[#2C6B2F]">Ubicaciones guardadas</p>}
    </CardShell>
  )
}
