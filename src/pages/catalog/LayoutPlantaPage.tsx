import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { LayoutGrid, Pencil, Trash2, Check, X, AlertTriangle } from 'lucide-react'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { ErrorBanner } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import { warehouseLayoutService, type WarehouseLayoutValue } from '@/services/catalog.service'
import { useWarehouseLayout, WAREHOUSE_LAYOUT_KEY } from '@/hooks/useWarehouseLayout'
import { LAYOUT_LEVELS, type LayoutLevelInfo } from '@/lib/warehouse-layout'

const CODE_DIGITS = /^\d{1,4}$/
const FALLBACK_KEY = 'fallback.layoutValue'

function ValueRow({ value, onError }: { value: WarehouseLayoutValue; onError: (message: string | null) => void }) {
  const qc = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [name, setName] = useState(value.name ?? '')
  const refresh = () => qc.invalidateQueries({ queryKey: WAREHOUSE_LAYOUT_KEY })

  const rename = useMutation({
    mutationFn: () => warehouseLayoutService.updateValue(value.id, { name: name.trim() || null }),
    onSuccess: () => { onError(null); setEditing(false); refresh() },
    onError: (err: unknown) => onError(translateApiError(err, FALLBACK_KEY)),
  })
  const remove = useMutation({
    mutationFn: () => warehouseLayoutService.deleteValue(value.id),
    onSuccess: () => { onError(null); refresh() },
    onError: (err: unknown) => { setConfirming(false); onError(translateApiError(err, FALLBACK_KEY)) },
  })

  if (confirming) {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-red-100 bg-red-50/60 px-3 py-2">
        <AlertTriangle size={13} className="shrink-0 text-red-500" />
        <span className="text-[13px] text-red-700">¿Eliminar <strong>{value.code}</strong>?</span>
        <div className="ml-auto flex gap-2">
          <button onClick={() => setConfirming(false)} className="text-[13px] text-[#667085] hover:text-[#344054]">Cancelar</button>
          <button
            onClick={() => remove.mutate()}
            disabled={remove.isPending}
            className="rounded-lg bg-red-600 px-3 py-1 text-[13px] font-semibold text-white hover:bg-red-700 disabled:opacity-50"
          >
            {remove.isPending ? '...' : 'Eliminar'}
          </button>
        </div>
      </div>
    )
  }

  if (editing) {
    return (
      <form
        onSubmit={e => { e.preventDefault(); rename.mutate() }}
        className="flex items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5"
      >
        <span className="w-12 shrink-0 font-mono text-[14px] font-semibold text-[#344054]">{value.code}</span>
        <input
          autoFocus
          value={name}
          maxLength={60}
          onChange={e => setName(e.target.value)}
          placeholder="Nombre"
          aria-label={`Nombre de ${value.code}`}
          className={cn(inputBase, 'h-8 flex-1')}
        />
        <button type="submit" disabled={rename.isPending} title="Guardar" className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2C6B2F] hover:bg-[#EEF6EE] disabled:opacity-50">
          <Check size={14} strokeWidth={2.5} />
        </button>
        <button type="button" onClick={() => { setEditing(false); setName(value.name ?? '') }} title="Cancelar" className="flex h-7 w-7 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7]">
          <X size={14} strokeWidth={2.5} />
        </button>
      </form>
    )
  }

  return (
    <div className="flex items-center gap-2 rounded-lg border border-[#E4E7EC] bg-white px-3 py-2">
      <span className="w-12 shrink-0 font-mono text-[14px] font-semibold text-[#344054]">{value.code}</span>
      <span className={cn('min-w-0 flex-1 truncate text-[14px]', value.name ? 'text-[#101828]' : 'text-[#98A2B3]')}>
        {value.name ?? 'Sin nombre'}
      </span>
      <button onClick={() => setEditing(true)} title="Editar nombre" className="flex h-7 w-7 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-[#F2F4F7] hover:text-[#2C6B2F]">
        <Pencil size={13} strokeWidth={2} />
      </button>
      <button onClick={() => setConfirming(true)} title="Eliminar" className="flex h-7 w-7 items-center justify-center rounded-lg text-[#98A2B3] hover:bg-red-50 hover:text-red-500">
        <Trash2 size={13} strokeWidth={2} />
      </button>
    </div>
  )
}

function AddValueForm({ info, onError }: { info: LayoutLevelInfo; onError: (message: string | null) => void }) {
  const qc = useQueryClient()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: (digits: string) => warehouseLayoutService.createValue({
      level: info.level, code: `${info.prefix}${digits}`, name: name.trim() || null,
    }),
    onSuccess: () => {
      onError(null)
      setCode('')
      setName('')
      qc.invalidateQueries({ queryKey: WAREHOUSE_LAYOUT_KEY })
    },
    onError: (err: unknown) => onError(translateApiError(err, FALLBACK_KEY)),
  })

  // Accepts "12" or "S12": the level prefix is implied by the card.
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const digits = code.trim().toUpperCase().replace(new RegExp(`^${info.prefix}`), '')
    if (!CODE_DIGITS.test(digits)) {
      setCodeError(`Ingresá de 1 a 4 dígitos (ej: ${info.prefix}1).`)
      return
    }
    setCodeError(null)
    create.mutate(digits)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2 border-t border-[#F2F4F7] pt-4">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={e => setCode(e.target.value)}
          placeholder={`${info.prefix}1`}
          aria-label={`Código de ${info.label}`}
          maxLength={5}
          className={cn(inputBase, 'w-20 font-mono')}
        />
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder="Nombre"
          aria-label={`Nombre de ${info.label}`}
          maxLength={60}
          className={cn(inputBase, 'min-w-0 flex-1')}
        />
        <button
          type="submit"
          disabled={create.isPending || code.trim() === ''}
          className="shrink-0 rounded-lg bg-[#2C6B2F] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#245826] disabled:opacity-50"
        >
          Agregar
        </button>
      </div>
      {codeError && <p className="text-[12px] text-red-600">{codeError}</p>}
    </form>
  )
}

function LevelCard({ info, values }: { info: LayoutLevelInfo; values: WarehouseLayoutValue[] }) {
  const [error, setError] = useState<string | null>(null)
  return (
    <section className="flex flex-col rounded-xl border border-[#E4E7EC] bg-white" aria-label={info.label}>
      <div className="flex items-center justify-between border-b border-[#F2F4F7] px-5 py-3.5">
        <h3 className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#667085]">{info.label}</h3>
        <span className="text-[12px] text-[#98A2B3]">{values.length} {values.length === 1 ? 'valor' : 'valores'}</span>
      </div>
      <div className="flex flex-col gap-2 px-5 py-4">
        {values.length === 0 ? (
          <p className="py-3 text-center text-[13px] text-[#98A2B3]">Sin valores cargados</p>
        ) : (
          values.map(v => <ValueRow key={v.id} value={v} onError={setError} />)
        )}
        {error && <ErrorBanner message={error} />}
        <AddValueForm info={info} onError={setError} />
      </div>
    </section>
  )
}

export function LayoutPlantaPage() {
  const { data: values = [], isLoading, isError } = useWarehouseLayout()

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#f4f5f7]">
      <div className="flex shrink-0 items-center gap-4 border-b border-[#E4E7EC] bg-white px-6 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2C6B2F]/10">
          <LayoutGrid size={18} className="text-[#2C6B2F]" />
        </div>
        <div>
          <h1 className="text-[16px] font-bold text-[#101828]">Ubicaciones de planta</h1>
          <p className="text-[13px] text-[#667085]">
            Valores disponibles para ubicar artículos. Cada nivel es independiente: cualquier sección se combina con cualquier sector.
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-16 text-[14px] text-[#98A2B3]">Cargando...</div>
        ) : isError ? (
          <ErrorBanner message="No se pudieron cargar las Ubicaciones de planta." />
        ) : (
          <div className="mx-auto grid max-w-[1120px] grid-cols-1 items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
            {LAYOUT_LEVELS.map(info => (
              <LevelCard key={info.level} info={info} values={values.filter(v => v.level === info.level)} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
