import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { HelpTip } from '@/components/ui/HelpTip'
import { useToast } from '@/components/ui/use-toast'
import { translateApiError } from '@/lib/api-error'
import { saveBlob } from '@/lib/file-download'
import { OPEN_DOCUMENT_CLAIMED_MS, OPEN_DOCUMENT_SLOW_HINT_MS, OPEN_DOCUMENT_UNCLAIMED_MS } from '@/lib/desktop-job'
import { catalogService } from '@/services/catalog.service'
import { desktopService } from '@/services/desktop.service'
import { useDesktopJob } from '@/hooks/useDesktopJob'
import { OpenStatus } from '@/components/catalog/ItemDocumentsCard'
import { CAD_TYPES, OFFICE_TYPES, type TypeInfo } from '@/lib/item-document-types'
import type { ItemDocumentType } from '@/types/api.types'

const BLOB_URL_TTL_MS = 60_000
const ALL_TYPES: TypeInfo[] = [...OFFICE_TYPES, ...CAD_TYPES]
const FILES_HELP = 'El combo muestra solo los tipos de archivo que tiene cargados el artículo. “Abrir” lo ejecuta con su programa en tu PC mediante el programa de escritorio.'

/** "Archivos del artículo": lists only the document types the item has and opens one with the desktop helper. */
export function ItemFilesSelector({ itemId, fullCode }: { itemId: number; fullCode: string }) {
  const { toast } = useToast()
  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['item-documents', itemId],
    queryFn: () => catalogService.getItemDocuments(itemId),
  })
  const available = ALL_TYPES.filter(info => documents.some(d => d.type === info.type && d.present))
  const [chosen, setChosen] = useState<ItemDocumentType | ''>('')
  const current = available.find(info => info.type === chosen) ?? available[0] ?? null
  const openJob = useDesktopJob()
  const [opened, setOpened] = useState<TypeInfo | null>(null)
  const [installerError, setInstallerError] = useState<string | null>(null)

  const openInBrowser = async (info: TypeInfo) => {
    // Opened synchronously so the popup blocker treats it as a direct result of the click.
    const tab = window.open('about:blank', '_blank')
    try {
      const { blob } = await catalogService.downloadItemDocument(itemId, info.type)
      if (tab) {
        const url = URL.createObjectURL(blob)
        tab.location.href = url
        setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_TTL_MS)
      }
    } catch (err) {
      tab?.close()
      toast(translateApiError(err), { variant: 'error' })
    }
  }

  const open = () => {
    if (!current) return
    if (current.type === 'PDF') { void openInBrowser(current); return }
    setInstallerError(null)
    setOpened(current)
    openJob.start({ kind: 'OPEN_DOCUMENT', itemId, documentType: current.type }, {
      slowHintMs: OPEN_DOCUMENT_SLOW_HINT_MS, unclaimedTimeoutMs: OPEN_DOCUMENT_UNCLAIMED_MS, timeoutMs: OPEN_DOCUMENT_CLAIMED_MS,
    })
  }

  const downloadFile = async (info: TypeInfo) => {
    try {
      const { blob, fileName } = await catalogService.downloadItemDocument(itemId, info.type)
      saveBlob(blob, fileName ?? `${fullCode}.${info.ext}`)
    } catch (err) {
      toast(translateApiError(err), { variant: 'error' })
    }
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

  const dismiss = () => { openJob.reset(); setOpened(null); setInstallerError(null) }
  const hint = isLoading ? 'Buscando archivos…' : available.length === 0 ? 'Este artículo no tiene archivos.' : 'Se abre con el programa de escritorio.'

  return (
    <div className="flex flex-col gap-1.5 border-t border-[#F2F4F7] pt-3">
      <div className="flex items-center gap-0.5">
        <label htmlFor="buscador-files" className="text-[12px] font-semibold text-[#475467]">Archivos del artículo</label>
        <HelpTip text={FILES_HELP} label="Ayuda: archivos" />
      </div>
      <div className="flex gap-2">
        <select
          id="buscador-files"
          value={current?.type ?? ''}
          disabled={available.length === 0}
          onChange={e => setChosen(e.target.value as ItemDocumentType)}
          className="h-10 min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-white px-2.5 text-[14px] text-[#101828] disabled:bg-[#F9FAFB] disabled:text-[#98A2B3]"
        >
          {available.map(info => <option key={info.type} value={info.type}>{info.ext.toUpperCase()} · {info.kind}</option>)}
        </select>
        <button
          type="button"
          onClick={open}
          disabled={!current || openJob.isWaiting}
          className="h-10 rounded-lg border border-[#D0D5DD] bg-white px-4 text-[13px] font-semibold text-[#344054] transition hover:bg-[#F9FAFB] disabled:cursor-not-allowed disabled:opacity-50"
        >
          Abrir
        </button>
      </div>
      <span className="text-[12px] text-[#667085]">{hint}</span>
      {opened && (
        <OpenStatus
          info={opened}
          fullCode={fullCode}
          state={openJob.state}
          installerError={installerError}
          onDownloadInstaller={() => void downloadInstaller()}
          onDownloadFile={() => void downloadFile(opened)}
          onDismiss={dismiss}
        />
      )}
    </div>
  )
}
