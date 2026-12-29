import { useState } from 'react'
import { ClipboardPaste, Copy, Layers, Plus } from 'lucide-react'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { segmentOf } from '@/lib/item-search'
import type { RecipeRef } from '@/lib/formulas'
import { DestinosCard } from './DestinosCard'
import { FormulaCard } from './FormulaCard'
import { ItemImagePreview } from './ItemImagePreview'

const NO_RECIPE_MESSAGE = 'Código no soporta receta.'
const NO_EXPLOSION_MESSAGE = 'El cálculo de requerimiento de materiales opera sobre recetas que contengan materiales, pero no sobre los materiales en sí mismos.'
const TOOLBAR_BTN = 'flex items-center gap-1.5 rounded-lg border border-[#D3D8D0] px-3 py-1.5 text-[13px] font-medium text-[#2F3833] transition hover:bg-[#F6F7F4] disabled:cursor-not-allowed disabled:opacity-50'

interface Notice { title: string; message: string }

/** Read-only workspace of an item whose segment cannot own a recipe: shows where it is used and explains the limits. */
export function ReadOnlyRecipeWorkspace({ product }: { product: RecipeRef }) {
  const [notice, setNotice] = useState<Notice | null>(null)
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-6">
        <div role="note" className="rounded-xl border border-[#FEDF89] bg-[#FFFAEB] px-4 py-3 text-[13px] leading-relaxed text-[#93370D]">
          <strong>Solo lectura.</strong> Este artículo es del segmento {segmentOf(product.code)} y no admite receta.
          Podés ver dónde se usa; agregar, copiar, pegar y calcular materiales no están disponibles.
        </div>
        <FormulaCard
          title="Componentes"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" disabled className="flex items-center gap-1.5 rounded-lg bg-[#2C6B2F] px-3 py-1.5 text-[13px] font-semibold text-white opacity-50 cursor-not-allowed">
                <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
                Agregar componente
              </button>
              <button type="button" className={TOOLBAR_BTN} onClick={() => setNotice({ title: 'Copiar receta', message: NO_RECIPE_MESSAGE })}>
                <Copy size={13} aria-hidden="true" />
                Copiar receta
              </button>
              <button type="button" className={TOOLBAR_BTN} onClick={() => setNotice({ title: 'Pegar receta', message: NO_RECIPE_MESSAGE })}>
                <ClipboardPaste size={13} aria-hidden="true" />
                Pegar receta
              </button>
            </div>
          }
        >
          <p className="px-6 py-10 text-center text-[14px] text-[#646D67]">{NO_RECIPE_MESSAGE}</p>
        </FormulaCard>
        <FormulaCard
          title="Explosión (todos los niveles)"
          actions={
            <button type="button" className={TOOLBAR_BTN} onClick={() => setNotice({ title: 'Calcular materiales', message: NO_EXPLOSION_MESSAGE })}>
              Calcular materiales
            </button>
          }
        >
          <div className="flex flex-col items-center gap-2 py-10 text-[#646D67]">
            <Layers size={28} strokeWidth={1.5} aria-hidden="true" />
            <p className="text-[14px]">Este producto no tiene componentes</p>
          </div>
        </FormulaCard>
        <DestinosCard itemId={product.id} />
      </div>
      <aside className="flex flex-col gap-6 lg:sticky lg:top-0 lg:self-start" aria-label="Imágenes">
        <FormulaCard title="Producto">
          <div className="flex flex-col gap-2 px-6 py-5">
            <ItemImagePreview key={product.id} itemId={product.id} alt={`Imagen de ${product.code}`} />
            <p className="truncate font-mono text-[12px] text-[#4B5550]">{product.code}</p>
          </div>
        </FormulaCard>
      </aside>
      <AlertDialog
        open={notice !== null}
        variant="info"
        title={notice?.title ?? ''}
        description={notice?.message}
        acknowledgeLabel="Aceptar"
        onCancel={() => setNotice(null)}
      />
    </div>
  )
}
