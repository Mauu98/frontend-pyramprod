import { useEffect, useRef, useState, type ReactNode } from 'react'
import * as XLSX from 'xlsx'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { cn } from '@/lib/utils'
import { formatNumber } from '@/lib/item-units'
import { catalogService } from '@/services/catalog.service'
import type { ItemChange, ItemChangeField, ItemChangeValue } from '@/types/api.types'

const COLLAPSED_COUNT = 3
const PAGE_SIZE = 50

type Kind = 'text' | 'dim' | 'money' | 'date' | 'weight' | 'factor' | 'quantity' | 'integer'

const NUMERIC_KINDS: Kind[] = ['dim', 'money', 'weight', 'factor', 'quantity', 'integer']

interface Column {
  field: ItemChangeField
  header: string
  label: string
  kind: Kind
  /** Only recorded once the commercial fields started being tracked; older rows show a dash. */
  commercial?: boolean
  /** Only recorded once weight, unit factor, stock limits, lead time and locations started being tracked. */
  properties?: boolean
  /** Only recorded once the exchange rate started being tracked. */
  exchangeRate?: boolean
  /** Suffix shown next to the value in "Por cambio". */
  unit?: string
}

// Order and headers of the history table.
const COLUMNS: Column[] = [
  { field: 'code', header: 'Código', label: 'Código', kind: 'text' },
  { field: 'fullName', header: 'Nombre', label: 'Nombre', kind: 'text' },
  { field: 'abbreviation', header: 'Abrv', label: 'Abreviatura', kind: 'text' },
  { field: 'description', header: 'Detalle', label: 'Detalle', kind: 'text' },
  { field: 'dim2', header: 'Dim2', label: 'Dimensión 2', kind: 'dim' },
  { field: 'dim3', header: 'Dim3', label: 'Dimensión 3', kind: 'dim' },
  { field: 'unitPurchase', header: 'UM Ext.', label: 'U.M. provisión', kind: 'text' },
  { field: 'unitConsumption', header: 'UM Int.', label: 'U.M. consumo', kind: 'text' },
  { field: 'currency', header: 'Moneda', label: 'Moneda', kind: 'text', commercial: true },
  { field: 'exchangeRate', header: 'T.C.', label: 'Tipo de cambio', kind: 'factor', exchangeRate: true },
  { field: 'salePrice', header: '$Venta', label: 'Precio de venta', kind: 'money', commercial: true },
  { field: 'saleDate', header: 'Fecha Vta.', label: 'Fecha de venta', kind: 'date', commercial: true },
  { field: 'purchasePrice', header: '$Compra', label: 'Precio de compra', kind: 'money', commercial: true },
  { field: 'costDate', header: 'Fecha Costo', label: 'Fecha de costo', kind: 'date', commercial: true },
  { field: 'observations', header: 'Observaciones', label: 'Observaciones', kind: 'text', commercial: true },
  { field: 'productionMemo', header: 'Memo Producción', label: 'Memo producción', kind: 'text', commercial: true },
  { field: 'weight', header: 'Peso', label: 'Peso', kind: 'weight', properties: true, unit: 'Kg.' },
  { field: 'unitConversionFactor', header: 'Rel. UM', label: 'Relación de unidades', kind: 'factor', properties: true },
  { field: 'stockMin', header: 'Stock mín.', label: 'Stock mínimo', kind: 'quantity', properties: true },
  { field: 'stockMax', header: 'Stock máx.', label: 'Stock máximo', kind: 'quantity', properties: true },
  { field: 'daysLeadTime', header: 'Días aprov.', label: 'Días de aprovisionamiento', kind: 'integer', properties: true },
  { field: 'locations', header: 'Ubicaciones', label: 'Ubicaciones', kind: 'text', properties: true },
]

const COLUMN_BY_FIELD = Object.fromEntries(COLUMNS.map(c => [c.field, c])) as Record<ItemChangeField, Column>

const pad = (n: number) => String(n).padStart(2, '0')

/** ISO instant to "dd/mm/yyyy HH:mm" in the viewer's time zone. */
function formatDateTime(iso: string): string {
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** "yyyy-mm-dd" to "dd/mm/yyyy" without going through Date, so no time zone shift. */
function formatDay(value: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : value
}

/** Display text for a value, or null when it is empty. */
function formatValue(kind: Kind, value: ItemChangeValue | undefined): string | null {
  if (value == null || value === '') return null
  if (kind === 'date') return formatDay(String(value))
  if (typeof value === 'number') {
    switch (kind) {
      case 'money': return formatNumber(value, 2, 2)
      case 'weight': return formatNumber(value, 2, 4)
      case 'factor': return formatNumber(value, 0, 4)
      case 'quantity': return formatNumber(value, 0, 3)
      case 'integer': return formatNumber(value, 0, 0)
      default: return formatNumber(value, 0, 3)
    }
  }
  return value
}

const OLD_CHIP = 'rounded bg-[#FDECEA] px-[5px] tabular-nums text-[#B42318] line-through [overflow-wrap:anywhere]'
const NEW_CHIP = 'rounded bg-[#E6F4EC] px-[5px] font-medium tabular-nums text-[#17794A] [overflow-wrap:anywhere]'

function ValueChip({ kind, value, tone, unit }: { kind: Kind; value: ItemChangeValue; tone: 'old' | 'new'; unit?: string }) {
  const formatted = formatValue(kind, value)
  const text = formatted != null && unit ? `${formatted} ${unit}` : formatted
  return (
    <span className={cn(tone === 'old' ? OLD_CHIP : NEW_CHIP, text == null && 'italic opacity-80')}>
      {text ?? 'vacío'}
    </span>
  )
}

function ChangeEntry({ entry }: { entry: ItemChange }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 border-t border-[#F2F4F7] py-3 first:border-t-0 first:pt-1 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4">
      <div className="flex gap-2 sm:flex-col sm:gap-0.5">
        <b className="text-[13px] font-medium tabular-nums text-[#101828]">{formatDateTime(entry.changedAt)}</b>
        {entry.changedBy && <span className="text-[12.5px] text-[#667085]">{entry.changedBy}</span>}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        {entry.changes.map(change => {
          const col = COLUMN_BY_FIELD[change.field]
          return (
            <div key={change.field} className="grid grid-cols-1 items-baseline gap-0.5 text-[13px] sm:grid-cols-[130px_minmax(0,1fr)] sm:gap-2.5">
              <span className="text-[#667085]">{col?.label ?? change.field}</span>
              <span className="flex min-w-0 flex-wrap items-baseline gap-1.5">
                <ValueChip kind={col?.kind ?? 'text'} value={change.before} tone="old" unit={col?.unit} />
                <span className="text-[#667085]" aria-hidden="true">→</span>
                <ValueChip kind={col?.kind ?? 'text'} value={change.after} tone="new" unit={col?.unit} />
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Cell text of one history row; columns the row predates read as a dash. */
function cellText(entry: ItemChange, col: Column): string {
  if (col.commercial && !entry.commercialTracked) return '—'
  if (col.properties && !entry.propertiesTracked) return '—'
  if (col.exchangeRate && !entry.exchangeRateTracked) return '—'
  return formatValue(col.kind, entry.values[col.field]) ?? ''
}

function ChangesTable({ entries, loadMore }: {
  entries: ItemChange[]
  loadMore: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <div className="overflow-x-auto rounded-lg border border-[#E4E7EC]">
        <table className="w-full min-w-[2000px] border-collapse text-[12.5px]">
          <thead>
            <tr>
              {['Fecha', 'Usuario', ...COLUMNS.map(c => c.header)].map(h => (
                <th key={h} scope="col" className="whitespace-nowrap border-b border-[#E4E7EC] bg-[#F2F4F7] px-2.5 py-[7px] text-left text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#667085]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map(entry => {
              const changed = new Map(entry.changes.map(c => [c.field, c.after]))
              const changedOn = formatDateTime(entry.changedAt).split(' ')[0]
              return (
                <tr key={entry.id} className="[&:last-child>td]:border-b-0">
                  <td className="whitespace-nowrap border-b border-[#E4E7EC] px-2.5 py-[7px] text-right tabular-nums text-[#101828]">{formatDateTime(entry.changedAt)}</td>
                  <td className="whitespace-nowrap border-b border-[#E4E7EC] px-2.5 py-[7px] text-[#101828]">{entry.changedBy ?? ''}</td>
                  {COLUMNS.map(col => {
                    const isChanged = changed.has(col.field)
                    const after = isChanged ? formatValue(col.kind, changed.get(col.field)) ?? 'vacío' : null
                    return (
                      <td
                        key={col.field}
                        title={isChanged ? `Cambió a ${after} el ${changedOn}` : undefined}
                        className={cn(
                          'whitespace-nowrap border-b border-[#E4E7EC] px-2.5 py-[7px] text-[#101828]',
                          NUMERIC_KINDS.includes(col.kind) && 'text-right tabular-nums',
                          isChanged && 'cursor-help bg-[#FEF3C7] font-medium',
                        )}
                      >
                        {cellText(entry, col)}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-[12px] text-[#667085]">
        <span>
          <i className="mr-[5px] inline-block size-2.5 rounded-[2px] border border-[#D97706] bg-[#FEF3C7] align-[-1px]" aria-hidden="true" />
          Valor que se cambió en esa fecha (pasá el mouse para ver el nuevo)
        </span>
        <span>Cada fila muestra los valores que el artículo tuvo hasta esa fecha.</span>
      </div>
      {loadMore}
    </div>
  )
}

/** Writes the full table to an .xlsx named after the item code. */
function exportChanges(entries: ItemChange[], fullCode: string) {
  const headers = ['Fecha', 'Usuario', ...COLUMNS.map(c => c.header)]
  const rows = entries.map(e => [
    formatDateTime(e.changedAt),
    e.changedBy ?? '',
    ...COLUMNS.map(col => cellText(e, col)),
  ])
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows])
  ws['!cols'] = [
    { wch: 17 }, { wch: 14 }, { wch: 14 }, { wch: 36 }, { wch: 14 }, { wch: 40 }, { wch: 10 }, { wch: 10 },
    { wch: 10 }, { wch: 10 }, { wch: 14 }, { wch: 10 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 30 },
    { wch: 30 },
    { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 18 }, { wch: 18 },
  ].slice(0, headers.length)
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Cambios')
  XLSX.writeFile(wb, `${fullCode}-cambios.xlsx`)
}

type View = 'diff' | 'table'

const BTN = 'rounded-lg border border-[#E4E7EC] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#101828] hover:bg-[#F9FAFB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]'

/** Item change history: what changed per save ("Por cambio") or the full table, with Excel export. */
export function ItemChangesCard({ itemId, fullCode, className }: {
  itemId: number
  fullCode: string
  className?: string
}) {
  const sectionRef = useRef<HTMLElement>(null)
  const {
    data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ['item-changes', itemId, 'pages'],
    queryFn: ({ pageParam }) => catalogService.getItemChangesPage(itemId, pageParam, PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    // Class/family renames elsewhere also write history rows; always refetch when the ficha opens.
    staleTime: 0,
  })
  const [view, setView] = useState<View>('diff')
  const [showAll, setShowAll] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState(false)

  // Offset pages can overlap when a change is recorded between loads; keep the first copy of each row.
  const seen = new Set<number>()
  const changes = (data?.pages.flatMap(p => p.content) ?? [])
    .filter(entry => !seen.has(entry.id) && Boolean(seen.add(entry.id)))
  const total = data?.pages[0]?.totalElements ?? 0
  const latest = changes[0]
  const summary = latest
    ? `${total} ${total === 1 ? 'cambio' : 'cambios'} · último ${formatDateTime(latest.changedAt)}${latest.changedBy ? ` por ${latest.changedBy}` : ''}`
    : null
  const visible = showAll ? changes : changes.slice(0, COLLAPSED_COUNT)
  const remaining = Math.max(0, total - changes.length)
  const showMore = !showAll ? changes.length > COLLAPSED_COUNT || !!hasNextPage : !!hasNextPage

  const handleMore = () => {
    if (!showAll) setShowAll(true)
    else void fetchNextPage()
  }

  const handleExport = async () => {
    setExporting(true)
    setExportError(false)
    try {
      exportChanges(await catalogService.getAllItemChanges(itemId), fullCode)
    } catch {
      setExportError(true)
    } finally {
      setExporting(false)
    }
  }

  // Opened from the Buscador's "Historial de cambios" report: bring the card into view.
  // Router navigation uses pushState (no hashchange event), so the hash is read from the router location.
  const hash = useRouterState({ select: state => state.location.hash })
  useEffect(() => {
    if (hash === 'historial' || hash === '#historial') sectionRef.current?.scrollIntoView({ block: 'start' })
  }, [hash])

  return (
    <section
      id="historial"
      ref={sectionRef}
      aria-labelledby="item-changes-title"
      className={cn('flex flex-col rounded-xl border border-[#E4E7EC] bg-white', className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2F4F7] px-6 py-4">
        <div className="flex flex-col gap-0.5">
          <h3 id="item-changes-title" className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#667085]">Historial de cambios</h3>
          {summary && <span className="text-[12.5px] text-[#667085]">{summary}</span>}
        </div>
        {changes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Vista" className="inline-flex rounded-lg bg-[#F2F4F7] p-[3px]">
              {([['diff', 'Por cambio'], ['table', 'Tabla completa']] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={view === key}
                  onClick={() => setView(key)}
                  className={cn(
                    'rounded-md px-3 py-[5px] text-[12.5px] font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]',
                    view === key ? 'bg-white text-[#101828] shadow-sm' : 'bg-transparent text-[#667085]',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" className={cn(BTN, 'disabled:cursor-not-allowed disabled:opacity-60')} disabled={exporting} onClick={() => void handleExport()}>
              {exporting ? 'Exportando...' : 'Exportar a Excel'}
            </button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-4 px-6 py-5">
        {exportError && (
          <p role="alert" className="text-[13px] text-[#B42318]">No se pudo exportar el historial de cambios.</p>
        )}
        {isLoading ? (
          <p className="text-[13px] text-[#98A2B3]">Cargando...</p>
        ) : isError ? (
          <p role="alert" className="text-[13px] text-[#B42318]">No se pudo cargar el historial de cambios.</p>
        ) : changes.length === 0 ? (
          <p className="text-[13px] text-[#667085]">Todavía no hay cambios registrados.</p>
        ) : view === 'diff' ? (
          <>
            <div className="flex flex-col">
              {visible.map(entry => <ChangeEntry key={entry.id} entry={entry} />)}
            </div>
            {showMore && (
              <button
                type="button"
                onClick={handleMore}
                disabled={isFetchingNextPage}
                className="self-start bg-transparent p-0 text-[12.5px] font-semibold text-[#2C6B2F] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isFetchingNextPage ? 'Cargando...' : 'Ver más'}
              </button>
            )}
          </>
        ) : (
          <ChangesTable
            entries={changes}
            loadMore={hasNextPage && (
              <button
                type="button"
                className={cn(BTN, 'self-start disabled:cursor-not-allowed disabled:opacity-60')}
                disabled={isFetchingNextPage}
                onClick={() => void fetchNextPage()}
              >
                {isFetchingNextPage ? 'Cargando...' : `Cargar ${Math.min(PAGE_SIZE, remaining)} más`}
              </button>
            )}
          />
        )}
        <p className="border-t border-[#F2F4F7] pt-3 text-[12.5px] text-[#667085]">
          Registra cambios de identificación (código, nombre, abreviatura, detalle), dimensiones, unidades, peso, relación de unidades, stock mínimo y máximo, días de aprovisionamiento, ubicaciones y datos comerciales (moneda, tipo de cambio, precios, fechas, observaciones, memo), solo si cambió algún campo. No registra cantidades de stock, imagen ni documentos.
        </p>
      </div>
    </section>
  )
}
