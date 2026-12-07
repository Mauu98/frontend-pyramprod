import { useEffect, useMemo, useState } from 'react'
import { Maximize2 } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'
import { translateApiError } from '@/lib/api-error'
import { saveBlob } from '@/lib/file-download'
import {
  SCALE_MAX, SCALE_MIN, centeredPlacement, defaultPlacement, frameRect, imageRect, pageSize, rectsOverlap, titleBlockRect, unsavedFieldsMessage,
  type PdfOrientation, type PdfPlacement, type Rect,
} from '@/lib/item-pdf'
import { useItemPdfPreview } from '@/hooks/useItemPdfPreview'
import { effectiveValues, type TitleBlockForm } from '@/lib/title-block'
import { catalogService } from '@/services/catalog.service'
import { FormDialog } from '@/components/ui/form-dialog'
import { ErrorBanner, FormActions } from '@/components/ui/form-field'
import { Checkbox } from '@/components/ui/checkbox'
import { useToast } from '@/components/ui/use-toast'
import type { ItemPdfLayout, ItemPdfRequest } from '@/types/api.types'

const FORM_ID = 'item-pdf-form'
const PREVIEW_WIDTH_PX: Record<PdfOrientation, number> = { PORTRAIT: 400, LANDSCAPE: 560 }
const PLACEHOLDER_ASPECT = 4 / 3
const SEGMENT_BASE = 'px-3 py-1.5 text-[13px] font-medium transition'

interface DialogProps {
  open: boolean
  itemId: number
  fullCode: string
  name: string
  /** Title block values as currently edited, saved or not; they are printed only in this PDF. */
  titleBlock: TitleBlockForm
  initialShowChangeLetters: boolean
  /** Labels of title block fields edited on screen but not saved; they are printed in this PDF. */
  unsavedLabels: string[]
  onClose: () => void
}

/** "Crear PDF" dialog: page options, image position with a live A4 preview, and the PDF download. */
export function CreateItemPdfDialog({ open, itemId, fullCode, name, titleBlock, initialShowChangeLetters, unsavedLabels, onClose }: DialogProps) {
  const { data: layouts, isFetchedAfterMount, isLoading, isError, error } = useQuery({
    queryKey: ['item-pdf-layouts', itemId],
    queryFn: () => catalogService.getItemPdfLayouts(itemId),
    enabled: open,
    staleTime: 0,
    refetchOnWindowFocus: false,
  })

  return (
    <FormDialog open={open} title="Crear PDF" subtitle={`${fullCode} · ${name}`} onClose={onClose} width="w-[1080px]">
      {isLoading && <div className="h-64 animate-pulse rounded-lg bg-[#F2F4F7]" />}
      {isError && <ErrorBanner message={translateApiError(error)} />}
      {layouts && isFetchedAfterMount && (
        <PdfForm
          itemId={itemId}
          fullCode={fullCode}
          layouts={layouts}
          titleBlock={titleBlock}
          initialShowChangeLetters={initialShowChangeLetters}
          unsavedLabels={unsavedLabels}
          onClose={onClose}
        />
      )}
    </FormDialog>
  )
}

/** The item's image as an object URL with its natural aspect ratio; url stays null when the item has no image. */
function useItemImage(itemId: number) {
  const [url, setUrl] = useState<string | null>(null)
  const [isLoading, setLoading] = useState(true)
  const [aspect, setAspect] = useState(PLACEHOLDER_ASPECT)

  useEffect(() => {
    let objectUrl: string | null = null
    let cancelled = false
    apiClient.get<Blob>(`/items/${itemId}/image`, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        objectUrl = URL.createObjectURL(res.data)
        setUrl(objectUrl)
      })
      .catch(() => { /* no image: the preview shows the placeholder */ })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [itemId])

  return { url, aspect, setAspect, isLoading }
}

function PdfForm({ itemId, fullCode, layouts, titleBlock, initialShowChangeLetters, unsavedLabels, onClose }: {
  itemId: number
  fullCode: string
  layouts: ItemPdfLayout[]
  titleBlock: TitleBlockForm
  initialShowChangeLetters: boolean
  unsavedLabels: string[]
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { toast } = useToast()
  const image = useItemImage(itemId)
  const [orientation, setOrientation] = useState<PdfOrientation>('LANDSCAPE')
  const [withTitleBlock, setWithTitleBlock] = useState(true)
  const [showChangeLetters, setShowChangeLetters] = useState(initialShowChangeLetters)
  const [placement, setPlacement] = useState<PdfPlacement>(() => placementFor(layouts, 'LANDSCAPE', true))
  const [apiErr, setApiErr] = useState<string | null>(null)

  const page = pageSize(orientation)
  const hasImage = image.url !== null
  const aspect = hasImage ? image.aspect : PLACEHOLDER_ASPECT
  const picture = imageRect(orientation, placement, aspect)
  const block = titleBlockRect(orientation, showChangeLetters)
  const overlaps = withTitleBlock && rectsOverlap(picture, block)

  // The same payload feeds the download and the preview, so the preview shows exactly what downloads.
  const pdfRequest = useMemo<ItemPdfRequest>(() => ({
    orientation,
    withTitleBlock,
    showChangeLetters,
    ...placement,
    titleBlock: effectiveValues(titleBlock),
  }), [orientation, withTitleBlock, showChangeLetters, placement, titleBlock])
  const preview = useItemPdfPreview(itemId, pdfRequest)
  const unsavedNotice = unsavedFieldsMessage(unsavedLabels)

  const mutation = useMutation({
    mutationFn: () => catalogService.createItemPdf(itemId, pdfRequest),
    onSuccess: ({ blob, fileName }) => {
      saveBlob(blob, fileName ?? `${fullCode}.pdf`)
      qc.invalidateQueries({ queryKey: ['item-pdf-layouts', itemId] })
      toast('PDF generado')
    },
    onError: (err: unknown) => setApiErr(translateApiError(err)),
  })

  const changeOrientation = (next: PdfOrientation) => {
    setOrientation(next)
    setPlacement(placementFor(layouts, next, withTitleBlock))
  }
  const changeTitleBlock = (next: boolean) => {
    setWithTitleBlock(next)
    // Without a saved layout the defaults depend on the title block (portrait scale 80 vs 100).
    if (!layouts.some(l => l.orientation === orientation)) setPlacement(defaultPlacement(orientation, next))
  }
  const patch = (change: Partial<PdfPlacement>) => setPlacement(prev => ({ ...prev, ...change }))

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setApiErr(null)
    mutation.mutate()
  }

  const [enlarged, setEnlarged] = useState(false)

  return (
    <form id={FORM_ID} onSubmit={submit} className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_auto]">
      <div className="flex flex-col gap-5">
        <Segmented
          label="Hoja A4"
          value={orientation}
          options={[{ value: 'PORTRAIT', label: 'Vertical' }, { value: 'LANDSCAPE', label: 'Horizontal' }]}
          onChange={changeOrientation}
        />
        <Segmented
          label="Rótulo"
          value={withTitleBlock ? 'with' : 'without'}
          options={[{ value: 'with', label: 'Con rótulo' }, { value: 'without', label: 'Sin rótulo' }]}
          onChange={v => changeTitleBlock(v === 'with')}
        />
        <label className="flex items-center gap-2 text-[13px] text-[#344054]">
          <Checkbox checked={showChangeLetters} onCheckedChange={v => setShowChangeLetters(v === true)} />
          Mostrar letras de cambio
        </label>

        <div className="flex flex-col gap-3 border-t border-[#F2F4F7] pt-4">
          <div className="flex items-center justify-between">
            <p className="text-[12.5px] font-semibold text-[#344054]">Posición imagen</p>
            <button
              type="button"
              className="text-[12.5px] font-semibold text-[#2C6B2F] hover:underline"
              onClick={() => setPlacement(prev => centeredPlacement(orientation, prev.scalePercent))}
            >
              Centrar
            </button>
          </div>
          <Slider label="Horizontal (X)" unit="mm" min={0} max={page.width} value={placement.centerX} onChange={v => patch({ centerX: v })} />
          <Slider label="Vertical (Y)" unit="mm" min={0} max={page.height} value={placement.centerY} onChange={v => patch({ centerY: v })} />
          <Slider label="Escala" unit="%" min={SCALE_MIN} max={SCALE_MAX} value={placement.scalePercent} onChange={v => patch({ scalePercent: v })} />
          <p className="text-[12px] text-[#667085]">
            X/Y es el centro de la imagen, medido desde la esquina superior izquierda de la hoja.
          </p>
          {overlaps && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800">
              La imagen se superpone con el rótulo.
            </p>
          )}
        </div>
        {apiErr && <ErrorBanner message={apiErr} />}
      </div>

      <div className="flex flex-col items-center gap-2">
      <Preview
        pdfUrl={preview.isCurrent ? preview.url : null}
        updating={preview.isUpdating}
        orientation={orientation}
        placement={placement}
        picture={picture}
        block={withTitleBlock ? block : null}
        imageUrl={image.url}
        imageLoading={image.isLoading}
        onImageSize={(width, height) => image.setAspect(width / height)}
      />
      {preview.error && <p role="alert" className="max-w-[300px] text-[12.5px] text-red-700">{preview.error}</p>}
      <button
        type="button"
        onClick={() => setEnlarged(true)}
        disabled={!preview.isCurrent || !preview.url}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 text-[13px] font-medium text-[#344054] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Maximize2 size={14} aria-hidden="true" />
        Ampliar
      </button>
      <FormDialog open={enlarged} title="Vista previa del PDF" subtitle={fullCode} onClose={() => setEnlarged(false)} width="w-[1200px]">
        {preview.url && (
          <iframe title="Vista previa ampliada del PDF" src={`${preview.url}#view=Fit&navpanes=0`} className="h-[78vh] w-full rounded-lg border border-[#E4E7EC] bg-white" />
        )}
      </FormDialog>
      </div>

      {unsavedNotice && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 md:col-span-2">
          {unsavedNotice}
        </p>
      )}

      <FormActions
        pending={mutation.isPending}
        isEdit={false}
        label="Descargar PDF"
        onClose={onClose}
        leading={
          <span className="max-w-[300px] self-center text-[12px] leading-tight text-[#667085]">
            Los valores sin grabar del rótulo se imprimen solo en este PDF.
          </span>
        }
      />
    </form>
  )
}

/** Saved layout of the orientation, or the defaults when none was saved. */
function placementFor(layouts: ItemPdfLayout[], orientation: PdfOrientation, withTitleBlock: boolean): PdfPlacement {
  const saved = layouts.find(l => l.orientation === orientation)
  if (!saved) return defaultPlacement(orientation, withTitleBlock)
  return { centerX: saved.centerX, centerY: saved.centerY, scalePercent: saved.scalePercent }
}

function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[12.5px] font-semibold text-[#344054]">{label}</p>
      <div role="group" aria-label={label} className="inline-flex self-start overflow-hidden rounded-lg border border-[#E4E7EC]">
        {options.map(option => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={`${SEGMENT_BASE} ${option.value === value ? 'bg-[#2C6B2F] text-white' : 'bg-white text-[#344054] hover:bg-[#F9FAFB]'}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function Slider({ label, unit, min, max, value, onChange }: {
  label: string
  unit: string
  min: number
  max: number
  value: number
  onChange: (value: number) => void
}) {
  const id = `pdf-slider-${label}`
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[12.5px]">
        <label htmlFor={id} className="font-medium text-[#667085]">{label}</label>
        <span className="tabular-nums text-[#344054]">{Number(value.toFixed(1))} {unit}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        aria-valuetext={`${Number(value.toFixed(1))} ${unit}`}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-[#2C6B2F]"
      />
    </div>
  )
}

/** Live A4 preview drawn with the same formulas as the PDF: image first, then frame and title block on top. */
function Preview({ pdfUrl, updating, orientation, placement, picture, block, imageUrl, imageLoading, onImageSize }: {
  /** Real server PDF; when set it covers the lightweight preview. */
  pdfUrl: string | null
  updating: boolean
  orientation: PdfOrientation
  placement: PdfPlacement
  picture: Rect
  block: Rect | null
  imageUrl: string | null
  imageLoading: boolean
  onImageSize: (width: number, height: number) => void
}) {
  const page = pageSize(orientation)
  const frame = frameRect(orientation)
  const pct = (value: number, total: number) => `${(value / total) * 100}%`
  const place = (rect: Rect) => ({
    left: pct(rect.x, page.width), top: pct(rect.y, page.height),
    width: pct(rect.width, page.width), height: pct(rect.height, page.height),
  })

  return (
    <div className="flex items-start justify-center">
      <div
        data-testid="pdf-preview"
        className="relative overflow-hidden border border-[#D0D5DD] bg-white shadow-sm"
        style={{ width: PREVIEW_WIDTH_PX[orientation], aspectRatio: `${page.width} / ${page.height}` }}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            draggable={false}
            className="absolute max-w-none"
            style={place(picture)}
            onLoad={e => onImageSize(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)}
          />
        ) : (
          !imageLoading && (
            <div
              className="absolute flex items-center justify-center border-2 border-dashed border-[#98A2B3] bg-[#F9FAFB] text-[11px] text-[#98A2B3]"
              style={place(picture)}
            >
              Sin imagen
            </div>
          )
        )}
        <div className="pointer-events-none absolute border border-black" style={place(frame)} />
        {block && (
          <div
            className="pointer-events-none absolute border border-[#2C6B2F]/70"
            style={{
              ...place(block),
              backgroundImage: 'repeating-linear-gradient(45deg, rgba(44,107,47,0.22) 0 2px, transparent 2px 6px)',
            }}
          />
        )}
        <div className="pointer-events-none absolute inset-y-0 border-l border-dashed border-[#2C6B2F]/50" style={{ left: pct(placement.centerX, page.width) }} />
        <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#2C6B2F]/50" style={{ top: pct(placement.centerY, page.height) }} />
        {pdfUrl && (
          <iframe title="Vista previa del PDF" src={`${pdfUrl}#view=FitH&toolbar=0`} className="absolute inset-0 h-full w-full border-0 bg-white" />
        )}
        {updating && (
          <span role="status" className="absolute right-1.5 top-1.5 rounded bg-white/90 px-1.5 py-0.5 text-[11px] font-medium text-[#2C6B2F] shadow-sm">
            Actualizando…
          </span>
        )}
      </div>
    </div>
  )
}
