import { useRef, useState } from 'react'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { useToast } from '@/components/ui/use-toast'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { translateApiError, MAX_UPLOAD_MB } from '@/lib/api-error'
import { saveBlob } from '@/lib/file-download'
import { catalogService } from '@/services/catalog.service'
import { desktopService } from '@/services/desktop.service'
import { useDesktopJob } from '@/hooks/useDesktopJob'
import {
  DesktopJobTimeoutError, OPEN_DOCUMENT_CLAIMED_MS, OPEN_DOCUMENT_SLOW_HINT_MS, OPEN_DOCUMENT_UNCLAIMED_MS, documentResultMessage,
} from '@/lib/desktop-job'
import type { DesktopJobState } from '@/lib/desktop-job'
import type { ItemDocument, ItemDocumentType } from '@/types/api.types'

interface TypeInfo {
  type: ItemDocumentType
  ext: string
  kind: string
  /** Desktop program that opens the file; PDFs are opened by the browser instead. */
  program?: string
}

const OFFICE_TYPES: TypeInfo[] = [
  { type: 'PDF', ext: 'pdf', kind: 'PDF' },
  { type: 'DOCX', ext: 'docx', kind: 'Word', program: 'Word' },
  { type: 'XLSX', ext: 'xlsx', kind: 'Excel', program: 'Excel' },
]

const CAD_TYPES: TypeInfo[] = [
  { type: 'DWG', ext: 'dwg', kind: 'AutoCAD', program: 'AutoCAD' },
  { type: 'SLDPRT', ext: 'sldprt', kind: 'SolidWorks pieza', program: 'SolidWorks' },
  { type: 'SLDASM', ext: 'sldasm', kind: 'SolidWorks ensamble', program: 'SolidWorks' },
  { type: 'SLDDRW', ext: 'slddrw', kind: 'SolidWorks plano', program: 'SolidWorks' },
]

const TOTAL_TYPES = OFFICE_TYPES.length + CAD_TYPES.length
const BYTES_PER_KB = 1024
const BYTES_PER_MB = 1024 * 1024

const PRIMARY = 'rounded-md bg-[#2C6B2F] px-3 py-1.5 text-[12.5px] font-semibold text-white transition hover:bg-[#245A27] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-50'
const LINK = 'bg-transparent p-0 text-[12.5px] font-medium text-[#2C6B2F] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-50'
const LINK_DIM = 'bg-transparent p-0 text-[12.5px] font-medium text-[#667085] hover:underline focus-visible:rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F] disabled:cursor-not-allowed disabled:opacity-50'

type Busy = 'uploading' | 'removing'

function formatSize(bytes: number): string {
  if (bytes < BYTES_PER_KB) return `${bytes} B`
  if (bytes < BYTES_PER_MB) return `${Math.round(bytes / BYTES_PER_KB).toLocaleString('es-AR')} KB`
  return `${(bytes / BYTES_PER_MB).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

const MAX_SHOWN_NAME = 48

/** Shortens very long file names in the middle, keeping the start and the extension visible. */
function shortName(name: string) {
  return name.length <= MAX_SHOWN_NAME ? name : `${name.slice(0, 28)}…${name.slice(-16)}`
}

interface ErrorNotice { title: string; message: string; fileName?: string }

function DocumentTile({ info, doc, busy, opening, confirming, dropping, handlers }: {
  info: TypeInfo
  doc: ItemDocument | undefined
  busy: Busy | undefined
  /** A desktop job is running, so every "Abrir con" button waits. */
  opening: boolean
  confirming: boolean
  dropping: boolean
  handlers: {
    onOpen: () => void
    onDownload: () => void
    onPick: (file: File) => void
    onAskRemove: () => void
    onDragState: (dragging: boolean) => void
    onDropFile: (file: File) => void
  }
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const present = doc?.present === true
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
      {!dropping && present && doc.originalName && (
        <span title={doc.originalName} className="truncate text-[12px] text-[#667085]">{doc.originalName}</span>
      )}

      <div className="mt-auto flex flex-col items-start gap-1 pt-1">
        {present ? (
          <>
            <button type="button" className={PRIMARY} disabled={busy !== undefined || opening} onClick={handlers.onOpen}>
              {isPdf ? 'Abrir' : `Abrir con ${info.program}`}
            </button>
            <span className="flex flex-wrap gap-x-2.5">
              <button type="button" className={LINK_DIM} disabled={busy !== undefined} onClick={handlers.onDownload}>
                Descargar
              </button>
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
    </div>
  )
}

/** Progress and outcome of an "Abrir con ..." desktop job, with the install/download fallback. */
function OpenStatus({ info, fullCode, state, installerError, onDownloadInstaller, onDownloadFile, onDismiss }: {
  info: TypeInfo
  fullCode: string
  state: DesktopJobState
  installerError: string | null
  onDownloadInstaller: () => void
  onDownloadFile: () => void
  onDismiss: () => void
}) {
  const program = info.program ?? info.kind
  const fileName = `${fullCode}.${info.ext}`
  const dismiss = (
    <button type="button" className={LINK_DIM} onClick={onDismiss}>Cerrar</button>
  )
  const notOpenedBox = (stillWaiting: boolean) => (
    <div role="alert" className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
      <p className="font-semibold">¿No se abrió?</p>
      <p>Puede que el programa Pyramprod no esté instalado en esta PC, o que falte {program}.</p>
      {stillWaiting && <p>Si el programa está arrancando, seguimos esperando y se abre solo.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={PRIMARY} onClick={onDownloadInstaller}>Descargar programa Pyramprod</button>
        <button type="button" className={LINK} onClick={onDownloadFile}>Descargar el archivo</button>
        {dismiss}
      </div>
      {installerError && <p className="text-red-700">{installerError}</p>}
    </div>
  )
  if (state.phase === 'idle') return null
  if (state.phase === 'waiting') {
    return (
      <div className="flex flex-col gap-2">
        <p role="status" className="flex items-center gap-2 text-[13px] text-[#344054]">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D0D5DD] border-t-[#2C6B2F]" aria-hidden="true" />
          Abriendo {fileName} con {program}…
        </p>
        {state.slow && notOpenedBox(true)}
      </div>
    )
  }
  if (state.phase === 'notOpened') return notOpenedBox(false)
  if (state.phase === 'error') {
    const message = state.error instanceof DesktopJobTimeoutError
      ? 'El programa Pyramprod no respondió a tiempo. Volvé a intentar o descargá el archivo.'
      : translateApiError(state.error)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
        <span>{message}</span>
        <button type="button" className={LINK} onClick={onDownloadFile}>Descargar el archivo</button>
        {dismiss}
      </div>
    )
  }
  const ok = state.resultCode === 'OK'
  return (
    <div
      role="status"
      className={cn(
        'flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 text-[13px]',
        ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-800',
      )}
    >
      <span>{documentResultMessage(state.resultCode, info.ext, program, state.message)}</span>
      {!ok && <button type="button" className={LINK} onClick={onDownloadFile}>Descargar el archivo</button>}
      {dismiss}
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
  const [confirming, setConfirming] = useState<TypeInfo | null>(null)
  const { toast } = useToast()
  const [dropping, setDropping] = useState<ItemDocumentType | null>(null)
  const openJob = useDesktopJob()
  const [opened, setOpened] = useState<TypeInfo | null>(null)
  const [installerError, setInstallerError] = useState<string | null>(null)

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
      toast(`${info.kind} subido`)
    } catch (err) {
      showError('No se pudo subir el archivo', translateApiError(err))
    } finally {
      setBusyFor(info.type, undefined)
    }
  }

  const download = async (info: TypeInfo) => {
    try {
      const { blob, fileName } = await catalogService.downloadItemDocument(itemId, info.type)
      saveBlob(blob, fileName ?? `${fullCode}.${info.ext}`)
    } catch (err) {
      showError('No se pudo descargar el archivo', translateApiError(err))
    }
  }

  const openInBrowser = async (info: TypeInfo) => {
    // Opened synchronously so the popup blocker treats it as a direct result of the click.
    const tab = window.open('about:blank', '_blank')
    try {
      const { blob } = await catalogService.downloadItemDocument(itemId, info.type)
      if (tab) {
        const url = URL.createObjectURL(blob)
        // Not revoked: the new tab is a separate document, so there is no reliable unload hook from here.
        // The URL dies with this app tab; the cost is one PDF held in memory until then.
        tab.location.href = url
      }
    } catch (err) {
      tab?.close()
      showError('No se pudo abrir el archivo', translateApiError(err))
    }
  }

  const open = (info: TypeInfo) => {
    if (info.type === 'PDF') {
      void openInBrowser(info)
      return
    }
    setInstallerError(null)
    setOpened(info)
    openJob.start({ kind: 'OPEN_DOCUMENT', itemId, documentType: info.type }, {
      slowHintMs: OPEN_DOCUMENT_SLOW_HINT_MS, unclaimedTimeoutMs: OPEN_DOCUMENT_UNCLAIMED_MS, timeoutMs: OPEN_DOCUMENT_CLAIMED_MS,
    })
  }

  const downloadInstaller = async () => {
    setInstallerError(null)
    try {
      const { blob, fileName } = await desktopService.downloadInstaller()
      saveBlob(blob, fileName ?? 'PyramprodSetup.exe')
    } catch (err) {
      setInstallerError(translateApiError(err))
    }
  }

  const dismissOpen = () => {
    openJob.reset()
    setOpened(null)
    setInstallerError(null)
  }

  const remove = async (info: TypeInfo) => {
    setConfirming(null)
    setBusyFor(info.type, 'removing')
    try {
      await catalogService.deleteItemDocument(itemId, info.type)
      await qc.invalidateQueries({ queryKey })
      toast('Archivo quitado')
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
      busy={busy[info.type]}
      opening={openJob.isWaiting}
      confirming={confirming?.type === info.type}
      dropping={dropping === info.type}
      handlers={{
        onOpen: () => open(info),
        onDownload: () => void download(info),
        onPick: (file) => void upload(info, file),
        onAskRemove: () => setConfirming(info),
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
        {opened && (
          <OpenStatus
            info={opened}
            fullCode={fullCode}
            state={openJob.state}
            installerError={installerError}
            onDownloadInstaller={() => void downloadInstaller()}
            onDownloadFile={() => void download(opened)}
            onDismiss={dismissOpen}
          />
        )}
        <div className="flex flex-wrap justify-between gap-3 border-t border-[#F2F4F7] pt-3 text-[12.5px] text-[#667085]">
          <span>
            Al abrir o descargar se usa el nombre <span className="font-mono text-[13px]">{fullCode}.&lt;ext&gt;</span>; acá ves el nombre con el que se subió.
          </span>
          <span>Máx. {MAX_UPLOAD_MB} MB por archivo</span>
        </div>
        <div className="flex flex-col gap-0.5 text-[12.5px] text-[#667085]">
          <p>El PDF se abre en una pestaña. Word, Excel, AutoCAD y SolidWorks se abren con el programa de tu PC (necesita el programa Pyramprod instalado).</p>
          <p>Si lo modificás, guardalo y volvé a subirlo con Reemplazar.</p>
        </div>
      </div>
      <AlertDialog
        open={notice !== null}
        variant="error"
        title={notice?.title ?? ''}
        onCancel={() => setNotice(null)}
        description={notice && (
          notice.fileName ? (
            <>
              El archivo{' '}
              <span title={notice.fileName} className="break-all font-mono text-[12.5px] text-[#101828]">
                {shortName(notice.fileName)}
              </span>{' '}
              {notice.message}
            </>
          ) : notice.message
        )}
      />
      <AlertDialog
        open={confirming !== null}
        variant="warning"
        destructive
        title={confirming ? `¿Quitar el archivo .${confirming.ext}?` : ''}
        description={confirming && (
          <>Se borra <span className="break-all font-mono text-[12.5px] text-[#101828]">{fullCode}.{confirming.ext}</span> de este artículo. No se puede deshacer.</>
        )}
        confirmLabel="Quitar"
        pendingLabel="Quitando..."
        onCancel={() => setConfirming(null)}
        onConfirm={() => { const info = confirming; if (info) void remove(info) }}
      />
    </section>
  )
}
