import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { translateApiError } from '@/lib/api-error'
import { ErrorBanner } from '@/components/ui/form-field'
import { catalogService, type WarehouseLevel } from '@/services/catalog.service'
import { useWarehouseLayout } from '@/hooks/useWarehouseLayout'
import { LAYOUT_LEVELS, levelOptions, parsePosition } from '@/lib/warehouse-layout'
import type { ItemDetail } from '@/types/api.types'

const SAVED_TOAST_MS = 3000
/** Same limit the API enforces per location. */
const MAX_LOCATION_LENGTH = 60
/** Levels up to this maximum get a combo; larger ones (1000 options) get a number input. */
const SELECT_MAX = 100
const FIELD_CLASS = 'w-full rounded-lg border border-[#D3D8D0] bg-white px-2 py-1.5 text-[14px] tabular-nums text-[#2F3833] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]'
const EMPTY_LIST: string[] = []

function sameList(a: string[], b: string[]) {
  return a.length === b.length && a.every((value, i) => value === b[i])
}

function CardShell({ children, footer, className }: { children: React.ReactNode; footer?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col rounded-xl border border-[#D3D8D0] bg-white', className)}>
      <div className="border-b border-[#E4E8E2] px-6 py-4">
        <h3 className="text-[12px] font-semibold text-[#2F3833]">Ubicaciones</h3>
      </div>
      <div className="flex flex-1 flex-col gap-5 px-6 py-5">{children}</div>
      {footer}
    </div>
  )
}

const SLOT_BUTTON = 'rounded-lg border border-[#D3D8D0] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#2F3833] hover:bg-[#EEF0EB] disabled:cursor-not-allowed disabled:opacity-45'

function LocationRow({ index, value, isNew, onRemove }: {
  index: number
  value: string
  isNew: boolean
  onRemove: () => void
}) {
  return (
    <li className="grid grid-cols-[28px_1fr_auto] items-center gap-3 border-b border-[#E4E8E2] py-2.5 last:border-0">
      <span className="text-[13px] tabular-nums text-[#646D67]">{index + 1}</span>
      <span className={cn('min-w-0 break-words font-mono text-[14px] font-semibold', isNew ? 'text-amber-700' : 'text-[#2F3833]')}>
        {value}
      </span>
      <button type="button" onClick={onRemove} className={SLOT_BUTTON} aria-label={`Quitar ${value}`}>
        Quitar
      </button>
    </li>
  )
}

/** Locations card of the item sheet: pick or type a position, add it to the item's list and save. */
export function ItemLayoutCard({ item, className }: { item: ItemDetail; className?: string }) {
  const qc = useQueryClient()
  const { data: values = [], isLoading } = useWarehouseLayout()
  const saved = item.locations ?? EMPTY_LIST
  const { data: usedLocations = EMPTY_LIST } = useQuery({
    queryKey: ['used-locations'],
    queryFn: catalogService.getUsedLocations,
  })

  const [picked, setPicked] = useState<Partial<Record<WarehouseLevel, string>>>({})
  // Typed position: when valid it moves the combos; the combos write their position back into it.
  const [typed, setTyped] = useState('')
  const [typedError, setTypedError] = useState<string | null>(null)
  // null means "no local edits": the draft is then the server copy, so it never goes stale.
  const [edited, setEdited] = useState<string[] | null>(null)
  const draft = edited ?? saved
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!justSaved) return
    const timer = setTimeout(() => setJustSaved(false), SAVED_TOAST_MS)
    return () => clearTimeout(timer)
  }, [justSaved])

  const save = useMutation({
    mutationFn: () => catalogService.updateItemLocations(item.id, { positions: draft }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['item-detail', item.id] })
      void qc.invalidateQueries({ queryKey: ['item-changes', item.id] })
      void qc.invalidateQueries({ queryKey: ['items-search'] })
      void qc.invalidateQueries({ queryKey: ['used-locations'] })
      setEdited(null)
      setJustSaved(true)
    },
  })

  if (isLoading) {
    return <CardShell className={className}><p className="text-[13px] text-[#646D67]">Cargando...</p></CardShell>
  }

  const options = (level: WarehouseLevel) => levelOptions(level, values)
  const current = (level: WarehouseLevel) => picked[level] ?? `${LAYOUT_LEVELS.find(l => l.level === level)!.prefix}1`
  const dirty = !sameList(draft, saved)
  // Live position built from the combos and number inputs; "Agregar" appends it to the list.
  const position = LAYOUT_LEVELS.map(l => current(l.level)).join('-')
  const check = parsePosition(position, values)
  // Locations are free text: whatever doesn't read as a plant position is stored exactly as typed.
  const freeText = typed.trim() !== '' && !parsePosition(typed, values).ok ? typed.trim() : null
  const candidate = freeText ?? position
  const tooLong = candidate.length > MAX_LOCATION_LENGTH
  const alreadyAssigned = draft.some(p => p.toUpperCase() === candidate.toUpperCase())

  const updateList = (next: string[]) => {
    setEdited(next)
    setJustSaved(false)
  }

  const canAdd = (freeText !== null || check.ok) && !tooLong && !alreadyAssigned
  const add = () => {
    if (canAdd) updateList([...draft, candidate])
  }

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
    if (parsed.ok) setTyped(parsed.position)
    setTypedError(null)
  }

  // Locations already created for this company that the item doesn't have yet.
  const reusable = usedLocations.filter(l => !draft.some(p => p.toUpperCase() === l.toUpperCase()))

  const footer = dirty && (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-[#E4E8E2] bg-[#FFFAEB] px-6 py-3">
      <span className="text-[13px] font-medium text-[#B54708]">Hay cambios sin guardar</span>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => { setEdited(null); save.reset() }}
          className="rounded-lg border border-[#D3D8D0] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#2F3833] hover:bg-[#EEF0EB]"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending}
          className="rounded-lg bg-[#2C6B2F] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#24582A] disabled:opacity-50"
        >
          {save.isPending ? 'Guardando...' : 'Guardar ubicaciones'}
        </button>
      </div>
    </div>
  )

  return (
    <CardShell className={className} footer={footer}>
      <div>
        <p className="mb-2 text-[12px] font-semibold text-[#2F3833]">Posición en planta</p>
        <div className="mb-3 flex flex-col gap-1">
        <label className="flex flex-col gap-1 text-[12px] text-[#4B5550]">
          Escribir posición
          <input
            value={typed}
            onChange={e => onType(e.target.value)}
            onBlur={confirmTyped}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); confirmTyped() } }}
            placeholder="G5, Galpón 2 - Rack 14 o S1-Z2-E5-F3-C7"
            spellCheck={false}
            autoComplete="off"
            aria-invalid={typedError !== null}
            aria-describedby="layout-typed-hint"
            className={cn(
              'w-full rounded-lg border bg-white px-3 py-1.5 font-mono text-[14px] text-[#2F3833] placeholder:font-sans placeholder:text-[#646D67] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]',
              typedError ? 'border-red-400' : 'border-[#D3D8D0]',
            )}
          />
        </label>
        <span
          id="layout-typed-hint"
          role={typedError ? 'alert' : undefined}
          className={cn('text-[12px]', typedError ? 'text-red-600' : 'text-[#646D67]')}
        >
          {typedError ?? (tooLong
            ? `La ubicación puede tener hasta ${MAX_LOCATION_LENGTH} caracteres.`
            : freeText
              ? `Se va a guardar tal cual: «${freeText}».`
              : 'Escribila como la usen en planta, o armala con los selectores (S1 z2 e5 f3 c7 se ordena sola).')}
        </span>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {LAYOUT_LEVELS.map(l => (
            <label key={l.level} className="flex flex-col gap-1 text-[12px] text-[#4B5550]">
              {l.label}
              {l.max <= SELECT_MAX ? (
                <select
                  value={current(l.level)}
                  onChange={e => pickLevel(l.level, e.target.value)}
                  className={FIELD_CLASS}
                >
                  {options(l.level).map(o => <option key={o.code} value={o.code}>{o.label}</option>)}
                </select>
              ) : (
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={l.max}
                  step={1}
                  value={current(l.level).slice(l.prefix.length)}
                  onChange={e => {
                    const parsed = Number.parseInt(e.target.value, 10)
                    if (Number.isNaN(parsed)) return
                    pickLevel(l.level, `${l.prefix}${Math.min(Math.max(parsed, 1), l.max)}`)
                  }}
                  aria-label={`${l.label} (1 a ${l.max})`}
                  className={FIELD_CLASS}
                />
              )}
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[12px] text-[#4B5550]">Posición elegida</span>
          <span aria-live="polite" className="rounded-md bg-[#EEF6EE] px-2.5 py-1 font-mono text-[13px] font-semibold text-[#2C6B2F]">
            {candidate}
          </span>
          <button type="button" onClick={add} disabled={!canAdd} className={cn(SLOT_BUTTON, 'ml-auto')}>
            Agregar
          </button>
          <Link to="/app/layout" className="text-[12px] font-semibold text-[#2C6B2F] hover:underline">
            Poner nombre a las posiciones
          </Link>
        </div>
      </div>

      <div>
        <label className="flex flex-col gap-1 text-[12px] font-semibold text-[#2F3833]">
          Ubicaciones creadas
          <select
            value=""
            disabled={reusable.length === 0}
            onChange={e => { if (e.target.value) updateList([...draft, e.target.value]) }}
            className={cn(FIELD_CLASS, 'font-normal disabled:cursor-not-allowed disabled:opacity-60')}
          >
            <option value="">
              {usedLocations.length === 0
                ? 'Todavía no hay ubicaciones creadas'
                : reusable.length === 0 ? 'El artículo ya tiene todas las ubicaciones creadas' : 'Elegí una para agregarla…'}
            </option>
            {reusable.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
        <p className="mt-1 text-[12px] text-[#646D67]">Las que ya usa algún artículo de la empresa, para no tener que escribirlas de nuevo.</p>
      </div>

      <div>
        <p className="mb-2 text-[12px] font-semibold text-[#2F3833]">Asignadas al artículo</p>
        {draft.length === 0 ? (
          <p className="py-2.5 text-[14px] text-[#646D67]">Sin ubicaciones asignadas</p>
        ) : (
          <ul>
            {draft.map((value, i) => (
              <LocationRow
                key={value}
                index={i}
                value={value}
                isNew={!saved.includes(value)}
                onRemove={() => updateList(draft.filter((_, j) => j !== i))}
              />
            ))}
          </ul>
        )}
        <p className="mt-2 text-[12px] text-[#4B5550]">
          {alreadyAssigned
            ? 'Esa ubicación ya está asignada al artículo.'
            : 'Escribí o elegí la posición y tocá "Agregar" para sumarla a la lista.'}
        </p>
      </div>

      {save.isError && <ErrorBanner message={translateApiError(save.error, 'fallback.saveLocations')} />}
      {justSaved && <p className="text-[13px] font-semibold text-[#2C6B2F]">Ubicaciones guardadas</p>}
    </CardShell>
  )
}
