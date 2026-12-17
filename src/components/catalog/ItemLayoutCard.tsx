import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { translateApiError } from '@/lib/api-error'
import { ErrorBanner } from '@/components/ui/form-field'
import { catalogService, type WarehouseLevel } from '@/services/catalog.service'
import { useWarehouseLayout } from '@/hooks/useWarehouseLayout'
import { LAYOUT_LEVELS, levelOptions, parsePosition } from '@/lib/warehouse-layout'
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
  // Typed position: when valid it moves the combos; the combos write their position back into it.
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState<string | null>(null)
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

  const options = (level: WarehouseLevel) => levelOptions(level, values)
  const current = (level: WarehouseLevel) => picked[level] ?? options(level)[0].code
  const dirty = !sameSlots(draft, saved)
  // Live position built from the selects; "Cambiar" assigns it straight to the clicked slot.
  const position = LAYOUT_LEVELS.map(l => current(l.level)).join('-')

  const setSlot = (index: number, value: string | null) => {
    setEdited(draft.map((v, i) => (i === index ? value : v)) as Slots)
    setJustSaved(false)
  }

  // A typed text that doesn't parse would leave the combos on an older position: block "Cambiar" until it does.
  const typedPending = typed.trim() !== '' && !parsePosition(typed, values).ok
  const assign = (index: number) => setSlot(index, position)

  const pickLevel = (level: WarehouseLevel, code: string) => {
    setPicked(prev => ({ ...prev, [level]: code }))
    setTyped(LAYOUT_LEVELS.map(l => (l.level === level ? code : current(l.level))).join('-'))
    setTypedError(null)
  }

  const onType = (text: string) => {
    setTyped(text)
    setTypedError(null)
    const parsed = parsePosition(text, values)
    if (parsed.ok) setPicked(parsed.codes)
  }

  // Errors show once the user is done typing (blur or Enter), never mid-word.
  const confirmTyped = () => {
    if (typed.trim() === '') {
      setTypedError(null)
      return
    }
    const parsed = parsePosition(typed, values)
    if (parsed.ok) {
      setTyped(parsed.position)
      setTypedError(null)
    } else {
      setTypedError(parsed.error)
    }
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
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">Posición en planta</p>
        <div className="mb-3 flex flex-col gap-1">
        <label className="flex flex-col gap-1 text-[12px] text-[#667085]">
          Escribir posición
          <input
            value={typed}
            onChange={e => onType(e.target.value)}
            onBlur={confirmTyped}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); confirmTyped() } }}
            placeholder="S1-Z2-E5-F3-C7"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={typedError !== null}
            aria-describedby="layout-typed-hint"
            className={cn(
              'w-full rounded-lg border bg-white px-3 py-1.5 font-mono text-[14px] uppercase text-[#344054] placeholder:normal-case placeholder:text-[#98A2B3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]',
              typedError ? 'border-red-400' : 'border-[#E4E7EC]',
            )}
          />
        </label>
        <span
          id="layout-typed-hint"
          role={typedError ? 'alert' : undefined}
          className={cn('text-[12px]', typedError ? 'text-red-600' : 'text-[#98A2B3]')}
        >
          {typedError ?? (typedPending
            ? 'Completá la posición escrita para poder usarla.'
            : 'Escribila (por ejemplo s1 z2 e5 f3 c7) o elegila con los combos.')}
        </span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {LAYOUT_LEVELS.map(l => (
            <label key={l.level} className="flex flex-col gap-1 text-[12px] text-[#667085]">
              {l.label}
              <select
                value={current(l.level)}
                onChange={e => pickLevel(l.level, e.target.value)}
                className="w-full rounded-lg border border-[#E4E7EC] bg-white px-2 py-1.5 text-[14px] tabular-nums text-[#344054] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]"
              >
                {options(l.level).map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-[#667085]">Posición elegida</span>
          <span aria-live="polite" className="rounded-md bg-[#EEF6EE] px-2.5 py-1 font-mono text-[13px] font-semibold text-[#2C6B2F]">
            {position}
          </span>
          <Link to="/app/layout" className="ml-auto text-[12px] font-semibold text-[#2C6B2F] hover:underline">
            Poner nombre a las posiciones
          </Link>
        </div>
      </div>

      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.12em] text-[#98A2B3]">Asignadas al artículo (hasta 3)</p>
        {draft.map((value, i) => (
          <SlotRow
            key={SLOT_LABELS[i]}
            label={SLOT_LABELS[i]}
            value={value}
            original={saved[i]}
            canChange={!typedPending && position !== value}
            onChange={() => assign(i)}
            onClear={() => setSlot(i, null)}
          />
        ))}
        <p className="mt-2 text-[12px] text-[#667085]">
          Escribí o elegí la posición y tocá "Cambiar" en la ubicación que querés reemplazar.
        </p>
      </div>

      {save.isError && <ErrorBanner message={translateApiError(save.error, 'fallback.saveLocations')} />}
      {justSaved && <p className="text-[13px] font-semibold text-[#2C6B2F]">Ubicaciones guardadas</p>}
    </CardShell>
  )
}
