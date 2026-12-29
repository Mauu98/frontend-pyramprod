import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { apiClient } from '@/lib/api-client'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormField } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import { ArticleFormDialog } from '@/components/catalog/ArticleFormDialog'
import { NewItemForm } from '@/components/catalog/NewItemForm'
import type { Family, ItemClass, Segment } from '@/types/api.types'

const BTN = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D3D8D0] bg-white px-3.5 text-[13px] font-semibold text-[#2F3833] transition hover:bg-[#F6F7F4]'
const BTN_PRIMARY = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#2C6B2F] bg-[#2C6B2F] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#24582A] disabled:cursor-not-allowed disabled:opacity-50'

function MissingNotice({ text }: { text: string }) {
  return (
    <p className="rounded-lg bg-[#F6F7F4] px-3 py-2 text-[12px] text-[#4B5550]">
      {text}{' '}
      <Link to="/app/catalog" className="font-semibold text-[#2C6B2F] underline">Ir a Codificación</Link>
    </p>
  )
}

/**
 * Starts a new article from the Buscador: pick Segmento, Familia and Clase, then hand over to the same
 * creation form Codificación uses for that class (NewItemForm for segment 4, ArticleFormDialog otherwise).
 */
export function NewItemDialog({ open, onClose, onCreated }: {
  open: boolean
  onClose: () => void
  /** Called with the new item id once it has been saved. */
  onCreated: (itemId: number) => void
}) {
  const [segmentId, setSegmentId] = useState<number | null>(null)
  const [familyId, setFamilyId] = useState<number | null>(null)
  const [classId, setClassId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)

  const { data: segments = [], isLoading: loadingSegments } = useQuery({
    queryKey: ['segments'],
    queryFn: () => apiClient.get<Segment[]>('/segments').then(r => r.data),
    enabled: open,
  })
  const { data: families = [], isLoading: loadingFamilies } = useQuery({
    queryKey: ['families', segmentId],
    queryFn: () => apiClient.get<Family[]>(`/segments/${segmentId}/families`).then(r => r.data),
    enabled: open && segmentId !== null,
  })
  const { data: itemClasses = [], isLoading: loadingClasses } = useQuery({
    queryKey: ['item-classes', familyId],
    queryFn: () => apiClient.get<ItemClass[]>(`/families/${familyId}/item-classes`).then(r => r.data),
    enabled: open && familyId !== null,
  })

  const segment = segments.find(s => s.id === segmentId) ?? null
  const family = families.find(f => f.id === familyId) ?? null
  const itemClass = itemClasses.find(c => c.id === classId) ?? null

  const close = () => {
    setSegmentId(null); setFamilyId(null); setClassId(null); setCreating(false)
    onClose()
  }
  const finish = (itemId: number) => {
    close()
    onCreated(itemId)
  }

  const chooseSegment = (value: string) => { setSegmentId(value ? Number(value) : null); setFamilyId(null); setClassId(null) }
  const chooseFamily = (value: string) => { setFamilyId(value ? Number(value) : null); setClassId(null) }

  return (
    <>
      <FormDialog open={open && !creating} title="Nuevo artículo" subtitle="Elegí dónde se codifica el artículo." width="w-[560px]" onClose={close}>
        <div className="flex flex-col gap-4">
          <FormField label="Segmento" required>
            <select aria-label="Segmento" className={inputBase} value={segmentId ?? ''} onChange={e => chooseSegment(e.target.value)}>
              <option value="">{loadingSegments ? 'Cargando…' : 'Elegí un segmento'}</option>
              {segments.map(s => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
            </select>
          </FormField>
          {segment && (
            <FormField label="Familia" required>
              <select aria-label="Familia" className={inputBase} value={familyId ?? ''} onChange={e => chooseFamily(e.target.value)} disabled={loadingFamilies}>
                <option value="">{loadingFamilies ? 'Cargando…' : 'Elegí una familia'}</option>
                {families.map(f => <option key={f.id} value={f.id}>{f.code} — {f.name}</option>)}
              </select>
            </FormField>
          )}
          {segment && !loadingFamilies && families.length === 0 && (
            <MissingNotice text="Este segmento todavía no tiene familias. Se crean desde Codificación." />
          )}
          {family && (
            <FormField label="Clase" required>
              <select aria-label="Clase" className={inputBase} value={classId ?? ''} onChange={e => setClassId(e.target.value ? Number(e.target.value) : null)} disabled={loadingClasses}>
                <option value="">{loadingClasses ? 'Cargando…' : 'Elegí una clase'}</option>
                {itemClasses.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
              </select>
            </FormField>
          )}
          {family && !loadingClasses && itemClasses.length === 0 && (
            <MissingNotice text="Esta familia todavía no tiene clases. Se crean desde Codificación." />
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={BTN} onClick={close}>Cancelar</button>
            <button type="button" className={BTN_PRIMARY} disabled={!itemClass} onClick={() => setCreating(true)}>Continuar</button>
          </div>
        </div>
      </FormDialog>

      {creating && itemClass && segment && family && (
        itemClass.segmentCode === '4' ? (
          <NewItemForm open itemType={itemClass} onSave={item => finish(item.id)} onClose={() => setCreating(false)} />
        ) : (
          <ArticleFormDialog
            open
            itemClass={itemClass}
            segmentLabel={`${segment.code} — ${segment.name}`}
            familyLabel={`${family.code} — ${family.name}`}
            familyName={family.name}
            onSaved={saved => { if (saved) finish(saved.id) }}
            onClose={() => setCreating(false)}
          />
        )
      )}
    </>
  )
}
