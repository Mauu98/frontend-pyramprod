import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { ArrowDown, ArrowUp, ClipboardPaste, Copy, Download, Plus, Trash2 } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { Checkbox } from '@/components/ui/checkbox'
import { inputBase } from '@/components/ui/form-tokens'
import { useToast } from '@/components/ui/use-toast'
import {
  canHaveRecipe, exportComponentsXlsx, filterAndSortLines, formatQuantity, readClipboardRecipe,
  writeClipboardRecipe, type FormulaLine, type RecipeRef, type SortKey,
} from '@/lib/formulas'
import { AddFormulaDialog } from './AddFormulaDialog'
import { CountPill, FormulaCard, TH } from './FormulaCard'
import { PasteRecipeDialog } from './PasteRecipeDialog'
import { QuantityDialog } from './QuantityDialog'

type PendingRemoval = 'checked' | 'all' | null

const TOOLBAR_BTN = 'flex items-center gap-1.5 rounded-lg border border-[#E4E7EC] px-3 py-1.5 text-[13px] font-medium text-[#344054] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50'

/** Editable list of the direct components of a recipe with bulk actions, copy/paste and Excel export. */
export function RecipeComponentsCard({ product, lines, selectedLineId, onSelectLine, onChanged }: {
  product: RecipeRef
  lines: FormulaLine[]
  selectedLineId: number | null
  onSelectLine: (lineId: number | null) => void
  onChanged: () => void
}) {
  const { toast } = useToast()
  const [filter, setFilter] = useState('')
  const [sort, setSort] = useState<{ key: SortKey; dir: 'asc' | 'desc' } | null>(null)
  const [checked, setChecked] = useState<Set<number>>(new Set())
  const [addOpen, setAddOpen] = useState(false)
  const [pasteOpen, setPasteOpen] = useState(false)
  const [editing, setEditing] = useState<FormulaLine | null>(null)
  const [pendingRemoval, setPendingRemoval] = useState<PendingRemoval>(null)
  const [clipboard, setClipboard] = useState<RecipeRef | null>(readClipboardRecipe)

  const visible = useMemo(() => filterAndSortLines(lines, filter, sort), [lines, filter, sort])
  // Only visible rows count: a row hidden by the filter is never removed by "Quitar tildados".
  const checkedIds = useMemo(() => visible.filter(l => checked.has(l.id)).map(l => l.id), [visible, checked])
  const allVisibleChecked = visible.length > 0 && visible.every(l => checked.has(l.id))

  const toggleSort = (key: SortKey) => setSort(prev =>
    prev?.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' })
  const toggleChecked = (id: number, on: boolean) => setChecked(prev => {
    const next = new Set(prev)
    if (on) next.add(id); else next.delete(id)
    return next
  })
  const toggleAllVisible = (on: boolean) => setChecked(prev => {
    const next = new Set(prev)
    visible.forEach(l => (on ? next.add(l.id) : next.delete(l.id)))
    return next
  })

  const removeMut = useMutation({
    mutationFn: (mode: Exclude<PendingRemoval, null>) => mode === 'all'
      ? apiClient.delete(`/formulas`, { params: { productId: product.id } })
      : apiClient.post('/formulas/delete-batch', { productId: product.id, formulaIds: checkedIds }),
    onSuccess: () => { setPendingRemoval(null); setChecked(new Set()); onSelectLine(null); onChanged() },
    onError: (err: unknown) => { setPendingRemoval(null); toast(translateApiError(err, 'fallback.deleteFormulaLines'), { variant: 'error' }) },
  })

  const copyRecipe = () => {
    writeClipboardRecipe(product)
    setClipboard(product)
    toast(`Receta copiada: ${product.code}`)
  }

  const canPaste = clipboard !== null && clipboard.id !== product.id
  const removalCount = pendingRemoval === 'all' ? lines.length : checkedIds.length

  const sortIcon = (key: SortKey) => sort?.key === key
    ? (sort.dir === 'asc' ? <ArrowUp size={12} aria-hidden="true" /> : <ArrowDown size={12} aria-hidden="true" />)
    : null
  const ariaSort = (key: SortKey) => sort?.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'

  return (
    <FormulaCard
      title="Componentes"
      meta={<CountPill value={lines.length} />}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-[#2C6B2F] px-3 py-1.5 text-[13px] font-semibold text-white transition-colors hover:bg-[#245A27]">
            <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
            Agregar componente
          </button>
          <button type="button" onClick={() => setPendingRemoval('checked')} disabled={checkedIds.length === 0} className={TOOLBAR_BTN}>
            <Trash2 size={13} aria-hidden="true" />
            Quitar tildados ({checkedIds.length})
          </button>
          <button type="button" onClick={() => setPendingRemoval('all')} disabled={lines.length === 0} className={TOOLBAR_BTN}>
            Quitar todos
          </button>
          <button type="button" onClick={copyRecipe} className={TOOLBAR_BTN}>
            <Copy size={13} aria-hidden="true" />
            Copiar receta
          </button>
          <button type="button" onClick={() => setPasteOpen(true)} disabled={!canPaste} className={TOOLBAR_BTN}
            title={clipboard === null ? 'Primero copiá una receta' : clipboard.id === product.id ? 'No se puede pegar una receta sobre sí misma' : `Pegar la receta de ${clipboard.code}`}>
            <ClipboardPaste size={13} aria-hidden="true" />
            Pegar receta
          </button>
          <button type="button" onClick={() => exportComponentsXlsx(product.code, lines)} disabled={lines.length === 0} className={TOOLBAR_BTN}>
            <Download size={13} aria-hidden="true" />
            Exportar Excel
          </button>
        </div>
      }
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-[#F2F4F7] px-6 py-3">
        <input
          aria-label="Buscar en la receta (código o descripción)"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          placeholder="Buscar en la receta (código o descripción)"
          className={cn(inputBase, 'max-w-[360px]')}
        />
        <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#344054]">
          <Checkbox checked={allVisibleChecked} onCheckedChange={v => toggleAllVisible(v === true)} aria-label="Seleccionar todos" />
          Seleccionar todos
        </label>
      </div>

      {lines.length === 0 ? (
        <p className="px-6 py-10 text-center text-[14px] text-[#98A2B3]">Esta receta todavía no tiene componentes.</p>
      ) : (
        <div className="max-h-[480px] overflow-auto">
          <table className="w-full text-[14px]">
            <thead className="sticky top-0 bg-white">
              <tr className="border-b border-[#F2F4F7] text-left">
                <th scope="col" className="w-10 px-6 py-3"><span className="sr-only">Tildar</span></th>
                <th scope="col" aria-sort={ariaSort('code')} className={TH}>
                  <button type="button" onClick={() => toggleSort('code')} className="flex items-center gap-1 uppercase tracking-[0.1em]">Código {sortIcon('code')}</button>
                </th>
                <th scope="col" aria-sort={ariaSort('name')} className={TH}>
                  <button type="button" onClick={() => toggleSort('name')} className="flex items-center gap-1 uppercase tracking-[0.1em]">Descripción {sortIcon('name')}</button>
                </th>
                <th scope="col" className={cn(TH, 'text-right')}>Cantidad</th>
                <th scope="col" className={TH}>Medida</th>
                <th scope="col" className={TH}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {visible.map(line => (
                <tr
                  key={line.id}
                  onClick={() => onSelectLine(line.id)}
                  aria-selected={selectedLineId === line.id}
                  className={cn('cursor-pointer border-b border-[#F2F4F7] hover:bg-[#F9FAFB]', selectedLineId === line.id && 'bg-[#F1F8F1]')}
                >
                  <td className="px-6 py-2.5" onClick={e => e.stopPropagation()}>
                    <Checkbox checked={checked.has(line.id)} onCheckedChange={v => toggleChecked(line.id, v === true)} aria-label={`Tildar ${line.componentCode}`} />
                  </td>
                  <td className="px-3 py-2.5">
                    <button type="button" onClick={() => onSelectLine(line.id)} className="font-mono text-[13px] text-[#344054]">{line.componentCode}</button>
                  </td>
                  <td className="px-3 py-2.5 text-[14px] text-[#101828]">
                    {line.componentName}
                    {line.memo && <span className="ml-2 text-[12px] text-[#98A2B3]">({line.memo})</span>}
                  </td>
                  <td className="px-3 py-2.5 text-right" onClick={e => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setEditing(line)}
                      aria-label={`Modificar cantidad de ${line.componentCode}`}
                      className="rounded-md bg-[#F2F4F7] px-2.5 py-1 font-semibold text-[#101828] transition hover:bg-[#E4E7EC]"
                    >
                      {formatQuantity(line.quantity)}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 text-[13px] text-[#667085]">{line.componentUnit ?? '—'}</td>
                  <td className="px-3 py-2.5" onClick={e => e.stopPropagation()}>
                    {canHaveRecipe(line.componentCode) && (
                      <Link to="/app/formulas" search={{ itemId: line.componentId }} className="text-[13px] font-medium text-[#2C6B2F] hover:underline">
                        Abrir su receta ↗
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-[13px] text-[#98A2B3]">Ningún componente coincide con la búsqueda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F2F4F7] px-6 py-3 text-[12px] text-[#667085]">
        <span>{lines.length} {lines.length === 1 ? 'componente' : 'componentes'} · {checkedIds.length} {checkedIds.length === 1 ? 'tildado' : 'tildados'}</span>
        <span>Tocá la cantidad para modificarla. Cada cambio se graba al instante.</span>
      </div>

      <AddFormulaDialog open={addOpen} onClose={() => setAddOpen(false)} productId={product.id} onSaved={onChanged} />
      <QuantityDialog line={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
      <PasteRecipeDialog
        open={pasteOpen}
        source={clipboard}
        target={product}
        targetLines={lines}
        onClose={() => setPasteOpen(false)}
        onSaved={({ added, summed }) => { onChanged(); toast(`Receta pegada: ${added} ${added === 1 ? 'agregado' : 'agregados'}, ${summed} ${summed === 1 ? 'sumado' : 'sumados'}`) }}
      />
      <AlertDialog
        open={pendingRemoval !== null}
        variant="warning"
        title="Quitar componentes"
        description={pendingRemoval === 'all'
          ? '¿Quitar todos los componentes de la receta?'
          : removalCount === 1
            ? '¿Quitar el componente tildado de la receta?'
            : `¿Quitar los ${removalCount} componentes tildados de la receta?`}
        confirmLabel="Quitar"
        destructive
        isPending={removeMut.isPending}
        onCancel={() => setPendingRemoval(null)}
        onConfirm={() => pendingRemoval && removeMut.mutate(pendingRemoval)}
      />
    </FormulaCard>
  )
}
