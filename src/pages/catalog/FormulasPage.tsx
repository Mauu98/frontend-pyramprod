import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { FlaskConical } from 'lucide-react'
import { apiClient } from '@/lib/api-client'
import type { ItemDetail } from '@/types/api.types'
import { canHaveRecipe, pushRecentRecipe, readRecentRecipes, type FormulaLine, type RecipeRef } from '@/lib/formulas'
import { DestinosCard } from '@/components/formulas/DestinosCard'
import { ExplosionCard } from '@/components/formulas/ExplosionCard'
import { FormulaCard } from '@/components/formulas/FormulaCard'
import { ItemImagePreview } from '@/components/formulas/ItemImagePreview'
import { ItemSearchInput } from '@/components/formulas/ItemSearchInput'
import { ReadOnlyRecipeWorkspace } from '@/components/formulas/ReadOnlyRecipeWorkspace'
import { RecipeComponentsCard } from '@/components/formulas/RecipeComponentsCard'

/** Recipes (BOM) workspace: segments 4, 5 and 8 are editable; any other item opens read-only with its destinations. */
export function FormulasPage() {
  const { itemId } = useSearch({ from: '/app/formulas' })
  const navigate = useNavigate()
  
  const { data: item, isLoading, isError } = useQuery<ItemDetail>({
    queryKey: ['item-detail', itemId],
    queryFn: () => apiClient.get<ItemDetail>(`/items/${itemId}`).then(r => r.data),
    enabled: itemId !== undefined,
  })

  const isRecipeOwner = !!item && canHaveRecipe(item.fullCode)

  useEffect(() => {
    if (item && canHaveRecipe(item.fullCode)) {
      pushRecentRecipe({ id: item.id, code: item.fullCode, name: item.fullName })
    }
  }, [item])

  const open = (id: number) => navigate({ to: '/app/formulas', search: { itemId: id } })

  return (
    <div className="flex h-full flex-col overflow-hidden bg-[#f4f5f7]">
      <div className="flex shrink-0 flex-wrap items-center gap-4 border-b border-[#E4E7EC] bg-white px-6 py-4">
        <FlaskConical size={18} className="shrink-0 text-[#2C6B2F]" aria-hidden="true" />
        <h1 className="text-[16px] font-bold text-[#101828]">Fórmulas</h1>
        <div className="w-[320px] max-w-full">
          <ItemSearchInput
            key={itemId ?? 'none'}
            selected={null}
            onSelect={r => { if (r) open(r.id) }}
            ariaLabel="Buscar artículo"
            placeholder="Buscar artículo por código o nombre..."
          />
        </div>
        {item && (
          <>
            <span className="rounded-lg bg-[#F2F4F7] px-3 py-1.5 font-mono text-[13px] font-bold text-[#344054]">
              {item.fullCode} <span className="font-sans font-semibold">{item.fullName}</span>
            </span>
            <label className="flex items-center gap-2 text-[13px] text-[#667085]">
              Saltar a…
              <select
                value=""
                onChange={e => { if (e.target.value) open(Number(e.target.value)) }}
                className="h-[34px] max-w-[260px] rounded-lg border border-[#E4E7EC] bg-white px-2 text-[13px] text-[#344054]"
              >
                <option value="">Recetas visitadas</option>
                {readRecentRecipes().filter(r => r.id !== item.id).map(r => (
                  <option key={r.id} value={r.id}>{r.code} {r.name}</option>
                ))}
              </select>
            </label>
            <Link
              to="/app/catalog/items/$itemId"
              params={{ itemId: String(item.id) }}
              className="ml-auto text-[13px] font-medium text-[#2C6B2F] hover:underline"
            >
              Ver ficha del artículo
            </Link>
          </>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-[1280px]">
          {itemId === undefined ? (
            <Placeholder text="Buscá un artículo para abrir su receta. Los segmentos 4, 5 y 8 se pueden editar; el resto se muestra en solo lectura." />
          ) : isLoading ? (
            <Placeholder text="Cargando receta..." />
          ) : isError || !item ? (
            <Placeholder text="No se encontró el artículo." />
          ) : isRecipeOwner ? (
            <RecipeWorkspace key={item.id} product={{ id: item.id, code: item.fullCode, name: item.fullName }} />
          ) : (
            <ReadOnlyRecipeWorkspace key={item.id} product={{ id: item.id, code: item.fullCode, name: item.fullName }} />
          )}
        </div>
      </div>
    </div>
  )
}

function Placeholder({ text }: { text: string }) {
  return <p className="py-20 text-center text-[14px] text-[#98A2B3]">{text}</p>
}

/** Everything about one open recipe; remounted per product so selections never leak between recipes. */
function RecipeWorkspace({ product }: { product: RecipeRef }) {
  const qc = useQueryClient()
  const [selectedLineId, setSelectedLineId] = useState<number | null>(null)

  const { data: lines = [] } = useQuery<FormulaLine[]>({
    queryKey: ['formulas', product.id],
    queryFn: () => apiClient.get<FormulaLine[]>(`/formulas?productId=${product.id}`).then(r => r.data),
  })

  const selectedLine = useMemo(() => lines.find(l => l.id === selectedLineId) ?? null, [lines, selectedLineId])

  const onChanged = () => {
    qc.invalidateQueries({ queryKey: ['formulas', product.id] })
    // Any recipe above this one explodes through it, so every cached explosion may be stale.
    qc.invalidateQueries({ queryKey: ['explosion'] })
    qc.invalidateQueries({ queryKey: ['destinos'] })
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="flex min-w-0 flex-col gap-6">
        <RecipeComponentsCard
          product={product}
          lines={lines}
          selectedLineId={selectedLine?.id ?? null}
          onSelectLine={setSelectedLineId}
          onChanged={onChanged}
        />
        <ExplosionCard itemId={product.id} itemCode={product.code} />
        <DestinosCard itemId={product.id} />
      </div>

      <aside className="flex flex-col gap-6 lg:sticky lg:top-0 lg:self-start" aria-label="Imágenes">
        <FormulaCard title="Producto">
          <div className="flex flex-col gap-2 px-6 py-5">
            <ItemImagePreview key={product.id} itemId={product.id} alt={`Imagen de ${product.code}`} />
            <p className="truncate font-mono text-[12px] text-[#667085]">{product.code}</p>
          </div>
        </FormulaCard>
        <FormulaCard title="Componente seleccionado">
          <div className="flex flex-col gap-2 px-6 py-5">
            {selectedLine ? (
              <>
                <ItemImagePreview key={selectedLine.componentId} itemId={selectedLine.componentId} alt={`Imagen de ${selectedLine.componentCode}`} />
                <p className="truncate font-mono text-[12px] text-[#667085]">{selectedLine.componentCode}</p>
              </>
            ) : (
              <p className="py-6 text-center text-[13px] text-[#98A2B3]">Elegí un componente de la lista para ver su imagen.</p>
            )}
          </div>
        </FormulaCard>
      </aside>
    </div>
  )
}
