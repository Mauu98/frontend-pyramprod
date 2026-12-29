import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ClipboardPaste, Search } from 'lucide-react'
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
import { ItemImagePreview } from '@/components/formulas/ItemImagePreview'
import { useFileMigration } from '@/hooks/useFileMigration'
import {
  buildSearchIndex, countLabel, exportResultsXlsx, exportReviewXlsx, filterAndSortItems, nextConditions, segmentOf,
  type FormulaReviewIssue, type ItemIndexEntry, type SearchOrder,
} from '@/lib/item-search'
import type { Segment } from '@/types/api.types'

const SEARCH_HELP = 'Tipeá cualquier fragmento conocido del código o de la descripción. Cada búsqueda se suma a la anterior y va achicando la lista; para empezar de cero, borrá el texto. «Buscar lo copiado» busca directamente lo que tengas en el portapapeles, por ejemplo un código copiado desde un Excel o un correo. El orden puede ser por código o por nombre, sin perder lo que buscaste.'
const ACTIONS_HELP = '“Fórmula” abre la receta del artículo. Los segmentos 4, 5 y 8 la pueden editar; en los demás segmentos se muestra en solo lectura, junto con los productos donde se usa el artículo. “Ficha del artículo” abre todos sus datos: propiedades, ubicaciones, documentos e historial de cambios.'
const TOOLS_HELP = '“Exportar resultados” descarga un Excel con la lista tal como está filtrada. “Revisar fórmulas” controla todas las recetas del Sistema y, si encuentra errores, descarga un Excel con el listado. “Migración de archivos” copia o renombra en lote los archivos de una carpeta de tu PC según una lista de códigos, mediante el programa de escritorio.'

const BTN = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D0D5DD] bg-white px-3.5 text-[13px] font-semibold text-[#344054] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50'
const BTN_PRIMARY = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#2C6B2F] bg-[#2C6B2F] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#245A27]'

interface Notice { title: string; text: string }

/** General item search: cumulative filter over every item, plus the item's formula, sheet, files and reports. */
export function BuscadorPage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [text, setText] = useState('')
  const [conditions, setConditions] = useState<string[]>([])
  const [order, setOrder] = useState<SearchOrder>('code')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const [creating, setCreating] = useState(false)

  const { data: items = [], isLoading, isError } = useQuery<ItemIndexEntry[]>({
    queryKey: ['items-index'],
    refetchOnMount: 'always',
    queryFn: () => apiClient.get<ItemIndexEntry[]>('/items/index').then(r => r.data),
  })
  const { data: segments = [] } = useQuery({
    queryKey: ['segments'],
    queryFn: () => apiClient.get<Segment[]>('/segments').then(r => r.data),
  })

  const searchIndex = useMemo(() => buildSearchIndex(items), [items])
  const results = useMemo(() => filterAndSortItems(searchIndex, conditions, order), [searchIndex, conditions, order])
  const migration = useFileMigration(results.map(i => i.fullCode))
  const selected = useMemo(() => results.find(i => i.id === selectedId) ?? null, [results, selectedId])

  const segmentName = selected ? segments.find(s => s.code === segmentOf(selected.fullCode))?.name : undefined

  /** Applies new conditions and drops the selection when the new result set no longer contains it. */
  const applyConditions = (next: string[]) => {
    setConditions(next)
    const stillListed = filterAndSortItems(searchIndex, next, order).some(i => i.id === selectedId)
    if (!stillListed) setSelectedId(null)
  }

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
      const copied = raw.split(/\r?\n/)[0].trim()
      if (!copied) { toast('No hay nada copiado para buscar.', { variant: 'error' }); return }
      setText(copied)
      applyConditions([copied])
      toast(`Se buscó lo copiado: ${copied}`)
    } catch {
      toast('No pudimos leer el portapapeles. Permití el acceso desde el navegador o pegá el texto en el buscador.', { variant: 'error' })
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
    <div className="flex h-full flex-col overflow-hidden bg-[#f4f5f7]">
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#667085]">Codificación</p>
              <h1 className="mt-1 text-[24px] font-bold text-[#101828]">Buscador</h1>
              <p className="mt-1 text-[13px] text-[#475467]">Tipeá cualquier fragmento conocido del código o de la descripción.</p>
            </div>
            <button type="button" className={BTN_PRIMARY} onClick={() => setCreating(true)}>Nuevo artículo</button>
          </div>

          <div className="flex flex-wrap items-start gap-4">
            <section className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-xl border border-[#E4E7EC] bg-white shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5 border-b border-[#E4E7EC] p-3.5">
                <div className="flex h-11 min-w-[260px] flex-1 items-center gap-2 rounded-lg border border-[#D0D5DD] pl-3 pr-1.5">
                  <Search size={16} className="shrink-0 text-[#667085]" aria-hidden="true" />
                  <input
                    aria-label="Buscar por código o descripción"
                    value={text}
                    onChange={e => changeText(e.target.value)}
                    placeholder="Código o descripción…"
                    className="min-w-0 flex-1 bg-transparent text-[15px] outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => void searchClipboard()}
                    title="Buscar lo copiado en el portapapeles"
                    className={cn(BTN, 'h-8 px-2.5 text-[12px]')}
                  >
                    <ClipboardPaste size={14} aria-hidden="true" />
                    Buscar lo copiado
                  </button>
                </div>
                <HelpTip text={SEARCH_HELP} label="Ayuda: búsqueda" align="right" className="ml-0" />
                <div role="group" aria-label="Ordenar" className="flex overflow-hidden rounded-lg border border-[#D0D5DD]">
                  {([['code', 'Por código'], ['name', 'Por nombre']] as const).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={order === key}
                      onClick={() => changeOrder(key)}
                      className={cn(
                        'h-[42px] px-3 text-[13px] font-semibold first:border-r first:border-[#D0D5DD]',
                        order === key ? 'bg-[#2C6B2F] text-white' : 'bg-white text-[#344054] hover:bg-[#F9FAFB]',
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="border-b border-[#F2F4F7] px-4 py-2 text-[12px] text-[#475467]" aria-live="polite">
                {isLoading ? 'Cargando artículos…' : isError ? 'No se pudieron cargar los artículos.' : countLabel(results.length, items.length, conditions.length)}
              </div>
              <ItemResultsList items={results} selectedId={selectedId} onSelect={item => setSelectedId(item.id)} />
              <div className="flex flex-wrap items-center gap-2 border-t border-[#E4E7EC] bg-[#FAFBFC] px-3.5 py-3">
                <button type="button" className={BTN} disabled={results.length === 0} onClick={() => exportResultsXlsx(results)}>Exportar resultados (XLSX)</button>
                <button type="button" className={BTN} disabled={reviewing} onClick={() => void reviewFormulas()}>{reviewing ? 'Revisando…' : 'Revisar fórmulas'}</button>
                <button type="button" className={BTN} disabled={!migration.available} onClick={migration.start}>Migración de archivos</button>
                <button type="button" className={BTN} disabled>Relocalizar</button>
                <span className="ml-auto flex items-center"><HelpTip text={TOOLS_HELP} label="Ayuda: herramientas" placement="above" align="right" className="ml-0" /></span>
              </div>
            </section>

            <aside className="flex min-w-0 flex-[1_1_400px] flex-col gap-4">
              <div className="flex flex-col gap-3.5 rounded-xl border border-[#E4E7EC] bg-white p-[18px] shadow-sm">
                {selected ? (
                  <>
                    <ItemImagePreview key={selected.id} itemId={selected.id} alt={`Imagen de ${selected.fullCode}`} />
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-[15px] font-bold text-[#101828]">{selected.fullCode}</span>
                      <span className="text-[15px] font-semibold leading-snug text-[#101828]">{selected.fullName}</span>
                      <span className="text-[13px] text-[#475467]">Seg. {segmentOf(selected.fullCode)}{segmentName ? ` · ${segmentName}` : ''}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-[#D0D5DD] bg-[#FAFBFC] text-[13px] text-[#667085]">Sin artículo elegido</div>
                    <p className="text-[14px] text-[#475467]">Elegí un artículo de la lista para ver sus acciones.</p>
                  </>
                )}
                <div className="flex items-center gap-0.5">
                  <span className="text-[12px] font-semibold text-[#475467]">Acciones del artículo</span>
                  <HelpTip text={ACTIONS_HELP} label="Ayuda: acciones del artículo" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {selected ? (
                    <>
                      <Link to="/app/formulas" search={{ itemId: selected.id }} className={BTN_PRIMARY}>Fórmula</Link>
                      <Link to="/app/catalog/items/$itemId" params={{ itemId: String(selected.id) }} className={BTN}>Ficha del artículo</Link>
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
                  <p className="border-t border-[#F2F4F7] pt-3 text-[12px] text-[#667085]">Se listan solo los tipos de archivo que tiene el artículo.</p>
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
          // Clear the search so the new article is not hidden by the current filter.
          setText('')
          setConditions([])
          // Select it only once the refreshed index lists it, so the panel never flashes the empty state.
          await queryClient.refetchQueries({ queryKey: ['items-index'] })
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
