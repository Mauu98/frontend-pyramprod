import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  ArrowLeft, Package2, AlertTriangle, Pencil, Search,
  Image as ImageIcon, Download, Share2, Copy,
} from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import type { ItemDetail } from '@/types/api.types'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/ui/PageHeader'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormActions, ErrorBanner } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import { EditItemDialog } from '@/components/catalog/EditItemDialog'
import { ItemCommercialCard } from '@/components/catalog/ItemCommercialCard'
import { ItemLayoutCard } from '@/components/catalog/ItemLayoutCard'
import { ItemChangesCard } from '@/components/catalog/ItemChangesCard'
import { ItemTitleBlockDialog } from '@/components/catalog/ItemTitleBlockDialog'
import { ItemDocumentsCard } from '@/components/catalog/ItemDocumentsCard'
import { ReadOnlyFormulaCard } from '@/components/formulas/ReadOnlyFormulaCard'
import { canHaveRecipe } from '@/lib/formulas'
import { unitRelationLabel, weightLabel } from '@/lib/item-units'

// ─── Local types ──────────────────────────────────────────────────────────────

interface FormulaLine {
  id: number
  productId: number
  productCode: string
  productName: string
  componentId: number
  componentCode: string
  componentName: string
  componentUnit: string | null
  quantity: number
  sortOrder: number
  memo: string | null
}

interface ItemSearchResult {
  id: number
  fullCode: string
  fullName: string
  abbreviation: string | null
}

// ─── Formatters ───────────────────────────────────────────────────────────────

function fmt(n: number | null | undefined, dec = 2) {
  if (n == null) return '—'
  return n.toLocaleString('es-AR', { minimumFractionDigits: dec, maximumFractionDigits: dec })
}

// ─── Shared UI atoms ──────────────────────────────────────────────────────────

function StatCard({ label, value, sub, variant = 'default' }: {
  label: string
  value: string | number
  sub?: string
  variant?: 'default' | 'success' | 'warning' | 'danger'
}) {
  const colors: Record<string, string> = {
    default: 'text-[#141A15]',
    success: 'text-[#2C6B2F]',
    warning: 'text-amber-600',
    danger: 'text-red-600',
  }
  return (
    <div className="rounded-xl border border-[#D3D8D0] bg-white px-5 py-4">
      <p className="text-[12px] font-semibold text-[#2F3833]">{label}</p>
      <p className={cn('mt-1.5 text-[24px] font-bold leading-none', colors[variant])}>
        {typeof value === 'number' ? fmt(value) : value}
      </p>
      {sub && <p className="mt-1 text-[12px] text-[#4B5550]">{sub}</p>}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string | null | undefined }) {
  if (value == null || value === '' || value === '—') return null
  return (
    <div className="flex items-baseline gap-3 border-b border-[#E4E8E2] py-2.5 last:border-0">
      <span className="w-[148px] shrink-0 text-[13px] text-[#646D67]">{label}</span>
      <span className="text-[14px] font-medium text-[#2F3833]">{value}</span>
    </div>
  )
}

function SectionCard({ title, meta, className, children }: {
  title: string
  meta?: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col rounded-xl border border-[#D3D8D0] bg-white', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E8E2] px-6 py-4">
        <h3 className="text-[12px] font-semibold text-[#2F3833]">{title}</h3>
        {meta && <span className="text-[11px] text-[#646D67]">{meta}</span>}
      </div>
      <div className="flex-1 px-6 py-5">{children}</div>
    </div>
  )
}

// ─── Add-to-product dialog (agregar destino) ──────────────────────────────────

function AddToProductDialog({ open, onClose, componentId, componentCode, onSaved }: {
  open: boolean
  onClose: () => void
  componentId: number
  componentCode: string
  onSaved: () => void
}) {
  const [searchText, setSearchText] = useState('')
  const [results, setResults] = useState<ItemSearchResult[]>([])
  const [selected, setSelected] = useState<ItemSearchResult | null>(null)
  const [showDrop, setShowDrop] = useState(false)
  const [quantity, setQuantity] = useState('')
  const [apiError, setApiError] = useState<string | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    if (!open) {
      setSearchText(''); setResults([]); setSelected(null)
      setShowDrop(false); setQuantity(''); setApiError(null)
    }
  }, [open])

  const handleSearch = (text: string) => {
    setSearchText(text)
    setSelected(null)
    clearTimeout(debounceRef.current)
    if (text.length < 2) { setResults([]); setShowDrop(false); return }
    debounceRef.current = setTimeout(async () => {
      const res = await apiClient.get(`/items/search?q=${encodeURIComponent(text)}`)
      setResults(res.data)
      setShowDrop(true)
    }, 300)
  }

  const mut = useMutation({
    mutationFn: (_: undefined) => apiClient.post('/formulas', {
      productId: selected!.id,
      componentId,
      quantity: Number(quantity),
    }),
    onSuccess: () => { onSaved(); onClose() },
    onError: (err: unknown) => setApiError(translateApiError(err, 'fallback.addTarget')),
  })

  const canSubmit = selected && quantity && Number(quantity) > 0

  return (
    <FormDialog open={open} title={`Agregar ${componentCode} a una fórmula`} onClose={onClose} width="w-[500px]">
      <form
        onSubmit={e => { e.preventDefault(); if (canSubmit) mut.mutate(undefined) }}
        className="flex flex-col gap-7"
      >
        <div className="flex flex-col gap-2">
          <label className="text-[14px] font-medium text-[#2F3833]">
            Producto destino <span className="ml-1 text-red-500">*</span>
          </label>
          <p className="text-[13px] text-[#646D67]">
            Seleccioná el producto cuya fórmula recibirá este ítem como componente.
          </p>
          <div className="relative">
            <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#646D67]" />
            <input
              value={selected ? `${selected.fullCode} — ${selected.fullName}` : searchText}
              onChange={e => handleSearch(e.target.value)}
              onFocus={() => {
                if (selected) { setSelected(null); setSearchText('') }
                if (results.length) setShowDrop(true)
              }}
              className={cn(inputBase, 'pl-9')}
              placeholder="Buscar producto por código o nombre..."
            />
            {showDrop && results.length > 0 && (
              <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-xl border border-[#D3D8D0] bg-white shadow-xl">
                {results.slice(0, 8).map(r => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => { setSelected(r); setShowDrop(false) }}
                    className="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-[#F6F7F4]"
                  >
                    <span className="shrink-0 font-mono text-[12px] text-[#4B5550]">{r.fullCode}</span>
                    <span className="text-[14px] text-[#141A15]">{r.fullName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-[14px] font-medium text-[#2F3833]">
            Cantidad <span className="ml-1 text-red-500">*</span>
          </label>
          <input
            type="number"
            step="0.001"
            min="0.001"
            value={quantity}
            onChange={e => setQuantity(e.target.value)}
            className={cn(inputBase, 'text-right')}
            placeholder="1.000"
          />
        </div>

        {apiError && <ErrorBanner message={apiError} />}
        <FormActions pending={mut.isPending} isEdit={false} label="Agregar a fórmula" onClose={onClose} />
      </form>
    </FormDialog>
  )
}

// ─── Destinos section (where-used) ────────────────────────────────────────────

function DestinosSection({ itemId, itemCode }: { itemId: number; itemCode: string }) {
  const qc = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)

  const { data: lines = [], isLoading } = useQuery<FormulaLine[]>({
    queryKey: ['destinos', itemId],
    queryFn: () => apiClient.get<FormulaLine[]>(`/formulas/by-component?componentId=${itemId}`).then(r => r.data),
  })

  // Adding this item to a recipe changes that recipe and every explosion through it, not only Destinos.
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['destinos'] })
    qc.invalidateQueries({ queryKey: ['formulas'] })
    qc.invalidateQueries({ queryKey: ['explosion'] })
  }

  const downloadIndirect = async () => {
    const res = await apiClient.get<Blob>(`/items/${itemId}/ancestors/export`, { responseType: 'blob' })
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = `destinos-indirectos-${itemCode}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="rounded-xl border border-[#D3D8D0] bg-white">
      <div className="flex items-center justify-between border-b border-[#E4E8E2] px-6 py-4">
        <div className="flex items-center gap-3">
          <h3 className="text-[12px] font-semibold text-[#2F3833]">
            Destinos (donde se usa)
          </h3>
          {lines.length > 0 && (
            <span className="rounded-[2px] bg-[#EEF0EB] px-2 py-0.5 text-[12px] font-semibold text-[#2F3833]">
              {lines.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={downloadIndirect}
            className="flex items-center gap-1.5 rounded-lg border border-[#D3D8D0] px-3 py-1.5 text-[13px] font-medium text-[#2F3833] transition hover:bg-[#F6F7F4]"
            title="Exportar destinos directos e indirectos"
          >
            <Download size={13} strokeWidth={2} />
            Indirectos
          </button>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-[#2C6B2F] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#24582A] transition-colors"
          >
            <Share2 size={13} strokeWidth={2.5} />
            Agregar destino
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-8 text-center text-[13px] text-[#646D67]">Cargando...</div>
      ) : lines.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-10 text-[#646D67]">
          <Package2 size={28} strokeWidth={1.5} />
          <p className="text-[14px]">Este ítem no está incluido en ninguna fórmula</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="border-b border-[#E4E8E2] text-left">
                <th className="px-6 py-3 text-[12px] font-semibold text-[#2F3833]">Producto</th>
                <th className="px-3 py-3 text-[12px] font-semibold text-[#2F3833]">Nombre</th>
                <th className="px-3 py-3 text-right text-[12px] font-semibold text-[#2F3833]">Cantidad</th>
                <th className="px-3 py-3 text-[12px] font-semibold text-[#2F3833]">Memo</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(line => (
                <tr key={line.id} className="border-b border-[#E4E8E2] hover:bg-[#F6F7F4]">
                  <td className="px-6 py-3 font-mono text-[13px] text-[#2F3833]">{line.productCode}</td>
                  <td className="px-3 py-3 text-[14px] text-[#141A15]">{line.productName}</td>
                  <td className="px-3 py-3 text-right text-[14px] font-semibold text-[#141A15]">
                    {line.quantity.toLocaleString('es-AR', { minimumFractionDigits: 3 })}
                  </td>
                  <td className="px-3 py-3 text-[13px] text-[#4B5550]">{line.memo ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <AddToProductDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        componentId={itemId}
        componentCode={itemCode}
        onSaved={invalidate}
      />
    </div>
  )
}

// ─── Image section ────────────────────────────────────────────────────────────

function ImageSection({ itemId, fullCode, name }: { itemId: number; fullCode: string; name: string }) {
  const [titleBlockOpen, setTitleBlockOpen] = useState(false)
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [hasImage, setHasImage] = useState<boolean | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let url: string | null = null
    setHasImage(null)
    apiClient.get<Blob>(`/items/${itemId}/image`, { responseType: 'blob' })
      .then(res => {
        url = URL.createObjectURL(res.data)
        setObjectUrl(url)
        setHasImage(true)
      })
      .catch(() => { setObjectUrl(null); setHasImage(false) })
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [itemId, reloadKey])

  const uploadMut = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return apiClient.post(`/items/${itemId}/image`, fd)
    },
    onSuccess: () => setReloadKey(k => k + 1),
    onError: (err: unknown) => setUploadError(translateApiError(err)),
  })

  return (
    <SectionCard title="Imagen">
      <div className="flex flex-col gap-4">
        {hasImage === null ? (
          <div className="h-44 animate-pulse rounded-lg bg-[#EEF0EB]" />
        ) : hasImage && objectUrl ? (
          <img src={objectUrl} alt="" className="h-44 w-full rounded-lg object-contain" />
        ) : (
          <div className="flex h-44 flex-col items-center justify-center gap-2 blueprint-grid rounded-[3px] border border-[#D3D8D0] text-[#4B5550]">
            <ImageIcon size={26} strokeWidth={1.5} />
            <p className="text-[13px]">Sin imagen</p>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) { setUploadError(null); uploadMut.mutate(f) } e.target.value = '' }}
        />
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploadMut.isPending}
          className="w-full rounded-lg border border-[#D3D8D0] py-2 text-[13px] font-medium text-[#2F3833] transition hover:bg-[#F6F7F4] disabled:opacity-50"
        >
          {uploadMut.isPending ? 'Subiendo...' : hasImage ? 'Cambiar imagen' : 'Subir imagen'}
        </button>
        {uploadError && <p role="alert" className="text-[12.5px] text-red-700">{uploadError}</p>}
        <button
          onClick={() => setTitleBlockOpen(true)}
          className="w-full rounded-lg border border-[#D3D8D0] py-2 text-[13px] font-medium text-[#2F3833] transition hover:bg-[#F6F7F4]"
        >
          Rótulo
        </button>
      </div>
      <ItemTitleBlockDialog open={titleBlockOpen} itemId={itemId} fullCode={fullCode} name={name} onClose={() => setTitleBlockOpen(false)} />
    </SectionCard>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export type ItemSheetOrigin = 'buscador' | 'formulas'

const BACK_BUTTON = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-[3px] border border-[#D3D8D0] bg-white text-[#4B5550] transition hover:bg-[#F6F7F4] hover:text-[#2F3833]'

/** Back arrow of the sheet: returns to the screen that opened it (Buscador, Fórmulas) or to Codificación. */
function SheetBackLink({ itemId, from }: { itemId: number; from?: ItemSheetOrigin }) {
  const icon = <ArrowLeft size={16} strokeWidth={2} />
  if (from === 'buscador') return <Link to="/app/buscador" aria-label="Volver al Buscador" className={BACK_BUTTON}>{icon}</Link>
  if (from === 'formulas') return <Link to="/app/formulas" search={{ itemId }} aria-label="Volver a Fórmulas" className={BACK_BUTTON}>{icon}</Link>
  return <Link to="/app/catalog" aria-label="Volver a Codificación" className={BACK_BUTTON}>{icon}</Link>
}

export function ItemFichaPage({ itemId, from }: { itemId: number; from?: ItemSheetOrigin }) {
  const navigate = useNavigate()
  const [editOpen, setEditOpen]   = useState(false)
  const qc = useQueryClient()

  const { data: item, isLoading } = useQuery<ItemDetail>({
    queryKey: ['item-detail', itemId],
    queryFn: () => apiClient.get<ItemDetail>(`/items/${itemId}`).then(r => r.data),
  })

  const cloneMut = useMutation({
    mutationFn: () => apiClient.post<ItemDetail>(`/items/${itemId}/clone`),
    onSuccess: (res) => navigate({ to: '/app/catalog/items/$itemId', params: { itemId: String(res.data.id) }, search: { from } }),
  })

  if (isLoading) {
    return <div className="flex h-full items-center justify-center text-[14px] text-[#646D67]">Cargando ficha...</div>
  }

  if (!item) {
    return <div className="flex h-full items-center justify-center text-[14px] text-[#646D67]">Item no encontrado</div>
  }

  const stockVariant =
    item.stockAvailable <= 0 ? 'danger'
    : item.stockAvailable < item.stockMin ? 'warning'
    : 'success'
  const stockUnit = item.unitPurchase ? `en ${item.unitPurchase}` : undefined
  const physicalTotal = item.stockAvailable + item.stockReserved + item.stockTotal

  const hasNotes = item.productionMemo || item.observations || item.operationComplement

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F3F4F1]">
      <PageHeader
        leading={<SheetBackLink itemId={itemId} from={from} />}
        kicker={<>Ficha del artículo · <span className="font-mono">{item.fullCode}</span></>}
        title={<>{item.fullName}{item.abbreviation && <span className="ml-2 text-[14px] font-normal text-[#4B5550]">({item.abbreviation})</span>}</>}
        actions={
          <>
            <button
              onClick={() => setEditOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-[3px] border border-[#D3D8D0] bg-white px-3 text-[13px] font-semibold text-[#141A15] transition hover:bg-[#F6F7F4]"
            >
              <Pencil size={14} strokeWidth={2} />
              Editar
            </button>
            <button
              onClick={() => cloneMut.mutate()}
              disabled={cloneMut.isPending}
              title="Clonar ítem"
              className="flex h-9 items-center gap-1.5 rounded-[3px] border border-[#D3D8D0] bg-white px-3 text-[13px] font-semibold text-[#141A15] transition hover:bg-[#F6F7F4] disabled:opacity-50"
            >
              <Copy size={14} strokeWidth={2} />
              {cloneMut.isPending ? 'Clonando...' : 'Clonar'}
            </button>
          </>
        }
      />

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6">

          {/* Stock row */}
          {/* Stock is kept in the supplier unit, as the original sheet showed it ("Stock en <U.M. prov.>"). */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <StatCard label="Disponible" value={item.stockAvailable} sub={stockUnit} variant={stockVariant} />
            <StatCard label="Reservado para ventas" value={item.stockReserved} sub={stockUnit} />
            {/* stockTotal holds the stock reserved for stock (RESERVED_STOCK), not a total. */}
            <StatCard label="Reservado para stock" value={item.stockTotal} sub={stockUnit} />
            <StatCard label="Total físico" value={physicalTotal} sub={stockUnit} />
            <StatCard label="Futuro" value={item.stockFuture} sub={stockUnit} />
            <StatCard
              label="Mínimo / Máximo"
              value={`${fmt(item.stockMin)} / ${fmt(item.stockMax)}`}
              sub={stockUnit}
            />
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Faltante ventas" value={fmt(item.shortageSales)} sub={stockUnit} />
            <StatCard label="Faltante stock" value={fmt(item.shortageStock)} sub={stockUnit} />
            <StatCard label="Faltante ventas a gestionar" value={fmt(item.shortageSalesPending)} sub={stockUnit} />
            <StatCard label="Faltante stock a gestionar" value={fmt(item.shortageStockPending)} sub={stockUnit} />
          </div>

          {item.shortageSales > 0 && (
            <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4">
              <AlertTriangle size={16} className="shrink-0 text-amber-600" />
              <p className="text-[14px] text-amber-800">
                Faltante de <strong>{fmt(item.shortageSales)}</strong> {item.unitPurchase ?? 'unidades'} para cubrir la demanda futura.
              </p>
            </div>
          )}

          {/* Paired rows: image beside commercial data, technical data beside locations. Each pair shares its height. */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(280px,1fr)_minmax(0,2fr)]">
              <ImageSection itemId={itemId} fullCode={item.fullCode} name={item.fullName} />
              <ItemCommercialCard key={`commercial-${item.id}`} item={item} />

              <SectionCard title="Datos Técnicos" meta="Calculados por Artículos">
                <InfoRow label="Método de peso" value={item.manualWeight ? 'Manual (por ítem)' : item.weightMethod} />
                <InfoRow label="Dimensión 2" value={item.dim2 != null ? String(item.dim2) : null} />
                <InfoRow label="Dimensión 3" value={item.dim3 != null ? String(item.dim3) : null} />
                <InfoRow label="Material" value={item.material} />
                <InfoRow label="Desarrollo mat." value={item.materialDevelopment != null ? fmt(item.materialDevelopment, 4) : null} />
                <InfoRow label="Unid. Emisión" value={item.unitIssueItem != null ? String(item.unitIssueItem) : null} />
                <InfoRow label="Fracc. Piezas" value={item.piecesFraction != null ? fmt(item.piecesFraction, 3) : null} />
                <p className="mb-1 mt-4 text-[12px] font-semibold text-[#2F3833]">Unidades</p>
                <InfoRow label="Peso" value={weightLabel(item)} />
                <InfoRow label="U.M. prov." value={item.unitPurchase} />
                <InfoRow label="U.M. cons." value={item.unitConsumption} />
                <InfoRow label="Rel. und. med." value={unitRelationLabel(item)} />
              </SectionCard>
              <ItemLayoutCard key={`layout-${item.id}`} item={item} />

              <ItemDocumentsCard key={`documents-${item.id}`} itemId={item.id} fullCode={item.fullCode} className="lg:col-span-2" />

              <ItemChangesCard key={`changes-${item.id}`} itemId={item.id} fullCode={item.fullCode} className="lg:col-span-2" />

              {hasNotes && (
                <SectionCard title="Notas" className="lg:col-span-2">
                  <InfoRow label="Memo Producción" value={item.productionMemo} />
                  <InfoRow label="Observaciones" value={item.observations} />
                  <InfoRow label="Complemento Op." value={item.operationComplement} />
                </SectionCard>
              )}
          </div>

          {/* Read-only recipe; editing lives in the Fórmulas page (segments 4, 5 and 8 only) */}
          {canHaveRecipe(item.fullCode) && <ReadOnlyFormulaCard itemId={itemId} />}

          {/* Destinos (where-used) */}
          <DestinosSection itemId={itemId} itemCode={item.fullCode} />

        </div>
      </div>

      <EditItemDialog
        open={editOpen}
        item={item}
        onClose={() => setEditOpen(false)}
        onSaved={() => qc.invalidateQueries({ queryKey: ['item-detail', itemId] })}
      />
    </div>
  )
}
