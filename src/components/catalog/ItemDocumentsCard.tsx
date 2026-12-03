import { useRef, useState } from 'react'
import { FormDialog } from '@/components/ui/form-dialog'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { translateApiError, MAX_UPLOAD_MB } from '@/lib/api-error'
import { catalogService } from '@/services/catalog.service'
import type { ItemDocument, ItemDocumentType } from '@/types/api.types'

interface TypeInfo {
  type: ItemDocumentType
  ext: string
  kind: string
}

const OFFICE_TYPES: TypeInfo[] = [
  { type: 'PDF', ext: 'pdf', kind: 'PDF' },
  { type: 'DOCX', ext: 'docx', kind: 'Word' },
  { type: 'XLSX', ext: 'xlsx', kind: 'Excel' },
]

const CAD_TYPES: TypeInfo[] = [
  { type: 'DWG', ext: 'dwg', kind: 'AutoCAD' },
  { type: 'SLDPRT', ext: 'sldprt', kind: 'SolidWorks pieza' },
  { type: 'SLDASM', ext: 'sldasm', kind: 'SolidWorks ensamble' },
  { type: 'SLDDRW', ext: 'slddrw', kind: 'SolidWorks plano' },
]

const TOTAL_TYPES = OFFICE_TYPES.length + CAD_TYPES.length
const BLOB_URL_TTL_MS = 60_000
const BYTES_PER_KB = 1024
const BYTES_PER_MB = 1024 * 1024

const LINK = 'bg-transparent p-0 text-[12.5px] font-medium text-[#2C6B2F] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-50'
const LINK_DIM = 'bg-transparent p-0 text-[12.5px] font-medium text-[#667085] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-50'
const LINK_DANGER = 'bg-transparent p-0 text-[12.5px] font-medium text-[#B42318] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318]'

type Busy = 'uploading' | 'removing'

function formatSize(bytes: number): string {
  if (bytes < BYTES_PER_KB) return `${bytes} B`
  if (bytes < BYTES_PER_MB) return `${Math.round(bytes / BYTES_PER_KB).toLocaleString('es-AR')} KB`
  return `${(bytes / BYTES_PER_MB).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

/** Saves a blob through a temporary anchor so the browser downloads it under the given name. */
function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_TTL_MS)
}

const MAX_SHOWN_NAME = 48

/** Shortens very long file names in the middle, keeping the start and the extension visible. */
function shortName(name: string) {
  return name.length <= MAX_SHOWN_NAME ? name : `${name.slice(0, 28)}…${name.slice(-16)}`
}

interface ErrorNotice { title: string; message: string; fileName?: string }

function DocumentTile({ info, doc, fullCode, busy, confirming, dropping, handlers }: {
  info: TypeInfo
  doc: ItemDocument | undefined
  fullCode: string
  busy: Busy | undefined
  confirming: boolean
  dropping: boolean
  handlers: {
    onOpen: () => void
    onPick: (file: File) => void
    onAskRemove: () => void
    onCancelRemove: () => void
    onRemove: () => void
    onDragState: (dragging: boolean) => void
    onDropFile: (file: File) => void
  }
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const present = doc?.present === true
  const fileName = `${fullCode}.${info.ext}`
  const isPdf = info.type === 'PDF'
  const locked = busy !== undefined || confirming

  const state = dropping ? 'drop' : present ? 'has' : 'miss'
  const label = dropping ? 'Soltá acá' : busy === 'uploading' ? 'Subiendo...' : present ? 'Cargado' : 'Sin cargar'
  const dotColor = dropping ? 'text-[#2C6B2F]' : present ? 'text-[#17794A]' : 'text-[#98A2B3]'
  const detail = dropping
    ? 'Arrastrando archivo…'
    : present && doc.size != null && doc.uploadedAt
      ? `${formatSize(doc.size)} · ${formatDate(doc.uploadedAt)}`
      : null

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); if (!dropping && !locked) handlers.onDragState(true) }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) handlers.onDragState(false) }}
      onDrop={(e) => {
        e.preventDefault()
        handlers.onDragState(false)
        const file = e.dataTransfer.files[0]
        if (file && !locked) handlers.onDropFile(file)
      }}
      className={cn(
        'relative flex min-w-0 flex-col gap-1.5 rounded-lg border px-3 py-2.5',
        state === 'has' && 'border-[#BFE0CC] bg-white',
        state === 'miss' && 'border-dashed border-[#E4E7EC] bg-transparent',
        state === 'drop' && 'border-dashed border-[#2C6B2F] bg-[#EAF4EA]',
        busy && 'opacity-70',
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept={`.${info.ext}`}
        className="hidden"
        aria-label={`Elegir archivo .${info.ext}`}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) handlers.onPick(file)
        }}
      />
      <b className="font-mono text-[13px] font-medium text-[#101828]">.{info.ext}</b>
      <span className="text-[12.5px] leading-tight text-[#667085]">{info.kind}</span>
      <span className={cn('inline-flex items-center gap-[5px] whitespace-nowrap text-[11.5px] font-medium', dotColor)}>
        <span className="size-[7px] shrink-0 rounded-full bg-current" aria-hidden="true" />
        {label}
      </span>
      {detail && (
        <span className="text-[12px] tabular-nums text-[#667085]">{detail}</span>
      )}

      {confirming ? (
        <div className="mt-auto flex flex-col gap-1 rounded-md bg-[#FEF3F2] px-2 py-1.5 text-[12px] text-[#344054]">
          <span>¿Quitar {fileName}?</span>
          <span className="flex gap-2.5">
            <button type="button" className={LINK_DANGER} onClick={handlers.onRemove}>Sí, quitar</button>
            <button type="button" className={LINK_DIM} onClick={handlers.onCancelRemove}>Cancelar</button>
          </span>
        </div>
      ) : (
        <div className="mt-auto flex flex-col items-start gap-1 pt-1">
          {present ? (
            <>
              <button type="button" className={LINK} disabled={busy !== undefined} onClick={handlers.onOpen}>
                {isPdf ? 'Abrir' : 'Descargar'}
              </button>
              <span className="flex flex-wrap gap-x-2.5">
                <button type="button" className={LINK_DIM} disabled={busy !== undefined}
                  onClick={() => inputRef.current?.click()}>
                  Reemplazar
                </button>
                <button type="button" className={LINK_DIM} disabled={busy !== undefined} onClick={handlers.onAskRemove}>
                  Quitar
                </button>
              </span>
            </>
          ) : (
            <button type="button" className={LINK} disabled={busy !== undefined}
              onClick={() => inputRef.current?.click()}>
              Subir
            </button>
          )}
        </div>
      )}
    </div>
  )
}

/** Item documents (PDF, Office and CAD files) stored per item: upload, replace, open/download and remove. */
export function ItemDocumentsCard({ itemId, fullCode, className }: {
  itemId: number
  fullCode: string
  className?: string
}) {
  const qc = useQueryClient()
  const queryKey = ['item-documents', itemId]
  const { data: documents = [], isLoading } = useQuery({
    queryKey,
    queryFn: () => catalogService.getItemDocuments(itemId),
  })
  const [busy, setBusy] = useState<Partial<Record<ItemDocumentType, Busy>>>({})
  const [notice, setNotice] = useState<ErrorNotice | null>(null)
  const [confirming, setConfirming] = useState<ItemDocumentType | null>(null)
  const [dropping, setDropping] = useState<ItemDocumentType | null>(null)

  const loaded = documents.filter(d => d.present).length
  // Errors open a dialog instead of rendering inside the tile, so long messages never stretch the grid.
  const showError = (title: string, message: string, fileName?: string) => setNotice({ title, message, fileName })
  const setBusyFor = (type: ItemDocumentType, value: Busy | undefined) =>
    setBusy(prev => ({ ...prev, [type]: value }))

  const upload = async (info: TypeInfo, file: File) => {
    if (!file.name.toLowerCase().endsWith(`.${info.ext}`)) {
      showError('Tipo de archivo incorrecto', `no es de tipo .${info.ext}. Cargá un archivo .${info.ext} válido.`, file.name)
      return
    }
    if (file.size > MAX_UPLOAD_MB * BYTES_PER_MB) {
      const sizeMb = (file.size / BYTES_PER_MB).toLocaleString('es-AR', { maximumFractionDigits: 1 })
      showError('Archivo demasiado grande', `pesa ${sizeMb} MB. El máximo permitido es ${MAX_UPLOAD_MB} MB.`, file.name)
      return
    }
    setBusyFor(info.type, 'uploading')
    try {
      await catalogService.uploadItemDocument(itemId, info.type, file)
      await qc.invalidateQueries({ queryKey })
    } catch (err) {
      showError('No se pudo subir el archivo', translateApiError(err))
    } finally {
      setBusyFor(info.type, undefined)
    }
  }

  const open = async (info: TypeInfo) => {
    // Opened synchronously so the popup blocker treats it as a direct result of the click.
    const tab = info.type === 'PDF' ? window.open('about:blank', '_blank') : null
    try {
      const { blob, fileName } = await catalogService.downloadItemDocument(itemId, info.type)
      if (tab) {
        const url = URL.createObjectURL(blob)
        // Not revoked: the new tab is a separate document, so there is no reliable unload hook from here.
        // The URL dies with this app tab; the cost is one PDF held in memory until then.
        tab.location.href = url
      } else {
        saveBlob(blob, fileName ?? `${fullCode}.${info.ext}`)
      }
    } catch (err) {
      tab?.close()
      showError('No se pudo abrir el archivo', translateApiError(err))
    }
  }

  const remove = async (info: TypeInfo) => {
    setConfirming(null)
    setBusyFor(info.type, 'removing')
    try {
      await catalogService.deleteItemDocument(itemId, info.type)
      await qc.invalidateQueries({ queryKey })
    } catch (err) {
      showError('No se pudo quitar el archivo', translateApiError(err))
    } finally {
      setBusyFor(info.type, undefined)
    }
  }

  const renderTile = (info: TypeInfo) => (
    <DocumentTile
      key={info.type}
      info={info}
      doc={documents.find(d => d.type === info.type)}
      fullCode={fullCode}
      busy={busy[info.type]}
      confirming={confirming === info.type}
      dropping={dropping === info.type}
      handlers={{
        onOpen: () => void open(info),
        onPick: (file) => void upload(info, file),
        onAskRemove: () => setConfirming(info.type),
        onCancelRemove: () => setConfirming(null),
        onRemove: () => void remove(info),
        onDragState: (dragging) => setDropping(dragging ? info.type : prev => (prev === info.type ? null : prev)),
        onDropFile: (file) => void upload(info, file),
      }}
    />
  )

  return (
    <section
      aria-labelledby="item-documents-title"
      className={cn('flex flex-col rounded-xl border border-[#E4E7EC] bg-white', className)}
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#F2F4F7] px-6 py-4">
        <h3 id="item-documents-title" className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#667085]">Documentos</h3>
        <span className="text-[11px] text-[#98A2B3]">{loaded} de {TOTAL_TYPES} cargados</span>
      </div>
      <div className="flex flex-col gap-4 px-6 py-5">
        {isLoading ? (
          <p className="text-[13px] text-[#98A2B3]">Cargando...</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[3fr_4fr]">
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#667085]">Oficina</span>
              <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-3">{OFFICE_TYPES.map(renderTile)}</div>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#667085]">CAD</span>
              <div className="grid flex-1 grid-cols-2 gap-2 sm:grid-cols-4">{CAD_TYPES.map(renderTile)}</div>
            </div>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-3 border-t border-[#F2F4F7] pt-3 text-[12.5px] text-[#667085]">
          <span>
            Se guarda como <span className="font-mono text-[13px]">{fullCode}.&lt;ext&gt;</span>, sin importar el nombre del archivo subido.
          </span>
          <span>Máx. {MAX_UPLOAD_MB} MB por archivo</span>
        </div>
      </div>
      <FormDialog open={notice !== null} title={notice?.title ?? ''} onClose={() => setNotice(null)} width="w-[min(460px,calc(100vw-32px))]">
        {notice && (
          <div className="flex flex-col gap-5">
            <p className="text-[14px] leading-relaxed text-[#344054]">
              {notice.fileName ? (
                <>
                  El archivo{' '}
                  <span title={notice.fileName} className="break-all font-mono text-[13px] font-medium text-[#101828]">
                    {shortName(notice.fileName)}
                  </span>{' '}
                  {notice.message}
                </>
              ) : notice.message}
            </p>
            <div className="flex justify-end">
              <button
                type="button"
                autoFocus
                onClick={() => setNotice(null)}
                className="rounded-lg bg-[#2C6B2F] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#245a27] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </FormDialog>
    </section>
  )
}
