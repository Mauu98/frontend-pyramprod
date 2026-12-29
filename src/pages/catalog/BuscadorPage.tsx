import { useCallback, useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardPaste, MapPin, Search, X } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { HelpTip } from '@/components/ui/HelpTip'
import { useToast } from '@/components/ui/use-toast'
import { ItemFilesSelector } from '@/components/buscador/ItemFilesSelector'
import { ItemReportsSelector } from '@/components/buscador/ItemReportsSelector'
import { NewItemDialog } from '@/components/buscador/NewItemDialog'
import { ItemResultsList } from '@/components/buscador/ItemResultsList'
import { SortMenu } from '@/components/buscador/SortMenu'
import { PageHeader } from '@/components/ui/PageHeader'
import { ItemImagePreview } from '@/components/formulas/ItemImagePreview'
import { useFileMigration } from '@/hooks/useFileMigration'
import { readBuscadorSession, writeBuscadorSession } from '@/lib/buscador-session'
import {
  countLabel, exportReviewXlsx, MAX_CONDITION_LENGTH, nextConditions, segmentOf,
  type FormulaReviewIssue, type ItemSearchEntry, type SearchOrder,
} from '@/lib/item-search'
import { catalogService } from '@/services/catalog.service'
import { itemSearchService, type ItemSearchFilters } from '@/services/item-search.service'
import type { ItemDetail, Segment } from '@/types/api.types'

const SEARCH_HELP = 'Tipeá cualquier fragmento conocido del código o de la descripción. Cada búsqueda se suma a la anterior y va achicando la lista; para empezar de cero, borrá el texto. «Buscar lo copiado» busca directamente lo que tengas en el portapapeles, por ejemplo un código copiado desde un Excel o un correo. Debajo podés filtrar además por ubicación (por ejemplo «galpón 2» o «S3-Z1»), y ordenar la lista por código o por nombre sin perder lo que buscaste.'
const ACTIONS_HELP = '“Fórmula” abre la receta del artículo. Los segmentos 4, 5 y 8 la pueden editar; en los demás segmentos se muestra en solo lectura, junto con los productos donde se usa el artículo. “Ficha del artículo” abre todos sus datos: propiedades, ubicaciones, documentos e historial de cambios.'
const TOOLS_HELP = '“Exportar resultados” descarga un Excel con todos los resultados de la búsqueda actual. “Revisar fórmulas” controla todas las recetas del Sistema y, si encuentra errores, descarga un Excel con el listado. “Migración de archivos” copia o renombra en lote los archivos de una carpeta de tu PC según una lista de códigos, mediante el programa de escritorio.'

const BTN = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D3D8D0] bg-white px-3.5 text-[13px] font-semibold text-[#2F3833] transition hover:bg-[#F6F7F4] disabled:cursor-not-allowed disabled:opacity-50'
const BTN_PRIMARY = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#2C6B2F] bg-[#2C6B2F] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#24582A]'

interface Notice { title: string; text: string }

const TYPING_DEBOUNCE_MS = 250

/** Returns `value` after it stopped changing for `delayMs`, so a request is not sent on every keystroke. */
function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return debounced
}

/** General item search: cumulative filter over every item, plus the item's formula, sheet, files and reports. */
export function BuscadorPage() {
  const { toast } = useToast()
  // Restored from the tab session so "back" from an item's sheet lands on the same search.
  const [restored] = useState(readBuscadorSession)
  const [text, setText] = useState(restored?.text ?? '')
  const [conditions, setConditions] = useState<string[]>(restored?.conditions ?? [])
  const [order, setOrder] = useState<SearchOrder>(restored?.order ?? 'code')
  const [selectedId, setSelectedId] = useState<number | null>(restored?.selectedId ?? null)
  const [location, setLocation] = useState(restored?.location ?? '')
  const [notice, setNotice] = useState<Notice | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [creating, setCreating] = useState(false)
  const [exporting, setExporting] = useState(false)

  const liveFilters = useMemo<ItemSearchFilters>(() => ({ conditions, location, order }), [conditions, location, order])
  const filters = useDebounced(liveFilters, TYPING_DEBOUNCE_MS)
  const filtersKey = JSON.stringify(filters)
  const settledOnLiveFilters = filtersKey === JSON.stringify(liveFilters)

  const search = useInfiniteQuery({
    queryKey: ['items-search', filters],
    queryFn: ({ pageParam, signal }) => itemSearchService.searchPage(filters, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: lastPage => lastPage.nextCursor,
    placeholderData: keepPreviousData,
    refetchOnMount: 'always',
  })
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = search
  const items = useMemo(() => search.data?.pages.flatMap(page => page.items) ?? [], [search.data])
  const total = search.data?.pages[0]?.total ?? null
  const searching = search.isLoading || search.isPlaceholderData || !settledOnLiveFilters
  const { data: segments = [] } = useQuery({
    queryKey: ['segments'],
    queryFn: () => apiClient.get<Segment[]>('/segments').then(r => r.data),
  })

  useEffect(() => {
    writeBuscadorSession({ text, conditions, order, selectedId, location })
  }, [text, conditions, order, selectedId, location])

  const migration = useFileMigration(() => itemSearchService.codes(filters))
  const listedSelection = useMemo(() => items.find(i => i.id === selectedId) ?? null, [items, selectedId])
  // A selection beyond the loaded pages (restored after coming back from the item sheet) is read on its own.
  const { data: selectedDetail } = useQuery({
    queryKey: ['item-detail', selectedId],
    queryFn: () => apiClient.get<ItemDetail>(`/items/${selectedId}`).then(r => r.data),
    enabled: selectedId !== null && listedSelection === null,
  })
  const selected: ItemSearchEntry | null = listedSelection ?? (selectedDetail && selectedDetail.id === selectedId
    ? { id: selectedDetail.id, fullCode: selectedDetail.fullCode, fullName: selectedDetail.fullName, locations: selectedDetail.locations ?? [] }
    : null)

  const segmentName = selected ? segments.find(s => s.code === segmentOf(selected.fullCode))?.name : undefined

  // When the filters change, the selection is dropped once the new search settled without listing it. A selection
  // restored with the same filters stays even if it sits beyond the first page.
  const [checkedFilters, setCheckedFilters] = useState(filtersKey)
  if (filtersKey !== checkedFilters && !searching && !search.isFetching) {
    setCheckedFilters(filtersKey)
    if (selectedId !== null && listedSelection === null) setSelectedId(null)
  }

  const loadMore = useCallback(() => { void fetchNextPage() }, [fetchNextPage])

  const applyConditions = (next: string[]) => setConditions(next)

  const changeLocation = (value: string) => setLocation(value)

  const changeText = (value: string) => {
    applyConditions(nextConditions(conditions, text, value))
    setText(value)
  }

  const changeOrder = (next: SearchOrder) => {
    setOrder(next)
  }

  const searchClipboard = async () => {
    try {
      const raw = await navigator.clipboard.readText()
      const copied = raw.split(/\r?\n/)[0].trim().slice(0, MAX_CONDITION_LENGTH)
      if (!copied) { toast('No hay nada copiado para buscar.', { variant: 'error' }); return }
      setText(copied)
      applyConditions([copied])
      toast(`Se buscó lo copiado: ${copied}`)
    } catch {
      toast('No pudimos leer el portapapeles. Permití el acceso desde el navegador o pegá el texto en el buscador.', { variant: 'error' })
    }
  }

  const exportResults = async () => {
    setExporting(true)
    try {
      await itemSearchService.exportXlsx(filters)
    } catch (err) {
      toast(translateApiError(err), { variant: 'error' })
    } finally {
      setExporting(false)
    }
  }

  const reviewFormulas = async () => {
    setReviewing(true)
    try {
      const { data } = await apiClient.get<FormulaReviewIssue[]>('/formulas/review')
      if (data.length === 0) { setNotice({ title: 'Revisión de fórmulas', text: 'No se encontraron fórmulas con errores.' }); return }
      exportReviewXlsx(data)
      toast(`Se descargó el listado: ${data.length} ${data.length === 1 ? 'fórmula con errores' : 'fórmulas con errores'}`)
    } catch (err) {
      toast(translateApiError(err), { variant: 'error' })
    } finally {
      setReviewing(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#F3F4F1]">
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
          <PageHeader
            className="px-0 pt-0"
            kicker="Codificación"
            title="Buscador"
            help="Tipeá cualquier fragmento conocido del código o de la descripción."
            actions={<button type="button" className={BTN_PRIMARY} onClick={() => setCreating(true)}>Nuevo artículo</button>}
          />

          <div className="flex flex-wrap items-start gap-4">
            <section className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-xl border border-[#D3D8D0] bg-white shadow-sm">
              <div className="flex flex-col gap-2.5 border-b border-[#D3D8D0] p-3.5">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-lg border border-[#D3D8D0] pl-3 pr-1.5">
                    <Search size={16} className="shrink-0 text-[#4B5550]" aria-hidden="true" />
                    <input
                      aria-label="Buscar por código o descripción"
                      value={text}
                      onChange={e => changeText(e.target.value)}
                      placeholder="Código o descripción…"
                      maxLength={MAX_CONDITION_LENGTH}
                      className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => void searchClipboard()}
                      title="Buscar lo copiado en el portapapeles"
                      className={cn(BTN, 'h-8 shrink-0 px-2.5 text-[12px]')}
                    >
                      <ClipboardPaste size={14} aria-hidden="true" />
                      Buscar lo copiado
                    </button>
                  </div>
                  <HelpTip text={SEARCH_HELP} label="Ayuda: búsqueda" align="right" className="ml-0" />
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="flex h-10 min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-[#D3D8D0] pl-3 pr-1.5">
                    <MapPin size={16} className="shrink-0 text-[#4B5550]" aria-hidden="true" />
                    <input
                      aria-label="Filtrar por ubicación"
                      value={location}
                      onChange={e => changeLocation(e.target.value)}
                      placeholder="Filtrar por ubicación (ej. galpón 2, S3-Z1)…"
                      maxLength={MAX_CONDITION_LENGTH}
                      className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
                    />
                    {location !== '' && (
                      <button type="button" onClick={() => changeLocation('')} aria-label="Quitar filtro de ubicación"
                        className="flex h-8 w-8 items-center justify-center rounded text-[#4B5550] hover:bg-[#F6F7F4]">
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <SortMenu value={order} onChange={changeOrder} />
                </div>
              </div>
              <div className="border-b border-[#E4E8E2] px-4 py-2 text-[12px] text-[#4B5550]" aria-live="polite">
                {search.isError ? translateApiError(search.error) : searching || total === null ? 'Buscando artículos…' : countLabel(total, conditions.length, location)}
              </div>
              <ItemResultsList
                items={items}
                selectedId={selectedId}
                onSelect={item => setSelectedId(item.id)}
                resetKey={filtersKey}
                hasMore={hasNextPage}
                loadingMore={isFetchingNextPage}
                loadMoreFailed={search.isFetchNextPageError}
                onEndReached={loadMore}
                emptyMessage={search.isError ? 'No se pudieron cargar los artículos.' : searching ? null : 'Ningún artículo coincide con la búsqueda.'}
              />
              {search.isFetchNextPageError && (
                <div className="flex items-center gap-2 border-t border-[#E4E8E2] px-4 py-2 text-[12px] text-[#B42318]" role="alert">
                  No se pudieron cargar más artículos.
                  <button type="button" onClick={loadMore} className="font-semibold text-[#2C6B2F] hover:underline">Reintentar</button>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 border-t border-[#D3D8D0] bg-[#F6F7F4] px-3.5 py-3">
                <button type="button" className={BTN} disabled={exporting || searching || items.length === 0} onClick={() => void exportResults()}>{exporting ? 'Exportando…' : 'Exportar resultados (XLSX)'}</button>
                <button type="button" className={BTN} disabled={reviewing} onClick={() => void reviewFormulas()}>{reviewing ? 'Revisando…' : 'Revisar fórmulas'}</button>
                <button type="button" className={BTN} disabled={!migration.available || migration.starting || searching || items.length === 0} onClick={migration.start}>{migration.starting ? 'Preparando…' : 'Migración de archivos'}</button>
                <span className="ml-auto flex items-center"><HelpTip text={TOOLS_HELP} label="Ayuda: herramientas" placement="above" align="right" className="ml-0" /></span>
              </div>
            </section>

            <aside className="flex min-w-0 flex-[1_1_400px] flex-col gap-4">
              <div className="flex flex-col gap-3.5 rounded-xl border border-[#D3D8D0] bg-white p-[18px] shadow-sm">
                {selected ? (
                  <>
                    <ItemImagePreview key={selected.id} itemId={selected.id} alt={`Imagen de ${selected.fullCode}`} />
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[15px] font-bold text-[#141A15]">{selected.fullCode}</span>
                      <span className="text-[15px] font-semibold leading-snug text-[#141A15]">{selected.fullName}</span>
                      <span className="text-[13px] text-[#4B5550]">Seg. {segmentOf(selected.fullCode)}{segmentName ? ` · ${segmentName}` : ''}</span>
                      <span className="text-[13px] text-[#4B5550]">
                        {selected.locations && selected.locations.length > 0
                          ? <>Ubicación: <span className="font-medium text-[#2F3833]">{selected.locations.join(' / ')}</span></>
                          : 'Sin ubicación asignada'}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-[#D3D8D0] bg-[#F6F7F4] text-[13px] text-[#4B5550]">Sin artículo elegido</div>
                    <p className="text-[14px] text-[#4B5550]">Elegí un artículo de la lista para ver sus acciones.</p>
                  </>
                )}
                <div className="flex items-center gap-0.5">
                  <span className="text-[12px] font-semibold text-[#4B5550]">Acciones del artículo</span>
                  <HelpTip text={ACTIONS_HELP} label="Ayuda: acciones del artículo" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {selected ? (
                    <>
                      <Link to="/app/formulas" search={{ itemId: selected.id }} className={BTN_PRIMARY}>Fórmula</Link>
                      <Link to="/app/catalog/items/$itemId" params={{ itemId: String(selected.id) }} search={{ from: 'buscador' }} className={BTN}>Ficha del artículo</Link>
                    </>
                  ) : (
                    <>
                      <button type="button" disabled className={cn(BTN_PRIMARY, 'cursor-not-allowed opacity-50')}>Fórmula</button>
                      <button type="button" disabled className={BTN}>Ficha del artículo</button>
                    </>
                  )}
                </div>
                {selected ? (
                  <ItemFilesSelector key={selected.id} itemId={selected.id} fullCode={selected.fullCode} />
                ) : (
                  <p className="border-t border-[#E4E8E2] pt-3 text-[12px] text-[#4B5550]">Se listan solo los tipos de archivo que tiene el artículo.</p>
                )}
                <ItemReportsSelector item={selected} />
              </div>
            </aside>
          </div>
        </div>
      </div>
      <NewItemDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={async itemId => {
          // Search by the new code so the article is listed whatever the previous filter was, then select it.
          const { fullCode } = await catalogService.getItem(itemId)
          setText(fullCode)
          setConditions([fullCode])
          setLocation('')
          setSelectedId(itemId)
        }}
      />
      {migration.dialog}
      <AlertDialog
        open={notice !== null}
        variant="info"
        title={notice?.title ?? ''}
        description={notice?.text}
        acknowledgeLabel="Aceptar"
        onCancel={() => setNotice(null)}
      />
    </div>
  )
}
