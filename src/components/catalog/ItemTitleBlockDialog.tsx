import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { translateApiError } from '@/lib/api-error'
import { saveBlob } from '@/lib/file-download'
import { catalogService } from '@/services/catalog.service'
import { desktopService } from '@/services/desktop.service'
import { useDesktopJob } from '@/hooks/useDesktopJob'
import { resultFallbackMessage, type DesktopJobState } from '@/lib/desktop-job'
import { FormDialog } from '@/components/ui/form-dialog'
import { ErrorBanner, FormActions } from '@/components/ui/form-field'
import { inputBase } from '@/components/ui/form-tokens'
import { Checkbox } from '@/components/ui/checkbox'
import { CreateItemPdfDialog } from '@/components/catalog/CreateItemPdfDialog'
import { useToast } from '@/components/ui/use-toast'
import {
  LEGEND_POSITION_MAX, LEGEND_POSITION_MIN, TITLE_BLOCK_FIELDS, allFlags, toForm, unsavedEdits, valuesToPersist,
  type TitleBlockFieldDef, type TitleBlockForm, type TitleBlockKey, type TitleBlockSaveFlags,
} from '@/lib/title-block'
import type { DesktopInfo, DesktopResultCode, ItemTitleBlock } from '@/types/api.types'

const FORM_ID = 'item-title-block-form'
const LINK_BUTTON = 'text-[12.5px] font-semibold text-[#2C6B2F] hover:underline'

interface DialogProps {
  open: boolean
  itemId: number
  fullCode: string
  /** Item full name, shown next to the code in the PDF dialog. */
  name: string
  onClose: () => void
}

/** "Rótulo" dialog: loads the persisted title block and edits it with a per-field "Grabar" flag. */
export function ItemTitleBlockDialog({ open, itemId, fullCode, name, onClose }: DialogProps) {
  const { data, isFetchedAfterMount, isLoading, isError, error } = useQuery({
    queryKey: ['item-title-block', itemId],
    queryFn: () => catalogService.getItemTitleBlock(itemId),
    enabled: open,
    staleTime: 0,
    // A refetch while a desktop job runs (focus returns from the helper) must not remount the form.
    refetchOnWindowFocus: false,
  })

  return (
    <FormDialog open={open} title="Rótulo" subtitle={fullCode} onClose={onClose} width="w-[760px]">
      {isLoading && <div className="h-40 animate-pulse rounded-lg bg-[#F2F4F7]" />}
      {isError && <ErrorBanner message={translateApiError(error)} />}
      {data && isFetchedAfterMount && <TitleBlockForm key={itemId} itemId={itemId} fullCode={fullCode} name={name} persisted={data} onClose={onClose} />}
    </FormDialog>
  )
}

function TitleBlockForm({ itemId, fullCode, name, persisted, onClose }: {
  itemId: number
  fullCode: string
  name: string
  persisted: ItemTitleBlock
  onClose: () => void
}) {
  const qc = useQueryClient()
  const { toast } = useToast()
  // Edited values live here so a later "Crear PDF" can print unsaved edits through effectiveValues().
  const [values, setValues] = useState<TitleBlockForm>(() => toForm(persisted))
  const [save, setSave] = useState<TitleBlockSaveFlags>(() => allFlags(false))
  const [showChanges, setShowChanges] = useState(false)
  const [pdfOpen, setPdfOpen] = useState(false)
  const [notice, setNotice] = useState<string[]>([])
  const [apiErr, setApiErr] = useState<string | null>(null)
  const writeJob = useDesktopJob()
  const testJob = useDesktopJob()
  // One helper job at a time: both buttons launch the same pyramprod:// program.
  const desktopBusy = writeJob.isWaiting || testJob.isWaiting
  const { data: info } = useQuery({
    queryKey: ['desktop-info'],
    queryFn: desktopService.getDesktopInfo,
    staleTime: 5 * 60_000,
    retry: false,
  })

  // The drawing only receives persisted values, so any difference with the saved block is worth a heads-up.
  const persistedForm = toForm(persisted)
  const hasUnsavedEdits = TITLE_BLOCK_FIELDS.some(f => values[f.key] !== persistedForm[f.key])

  const mutation = useMutation({
    mutationFn: (body: ItemTitleBlock) => catalogService.saveItemTitleBlock(itemId, body),
    onSuccess: saved => {
      // Stays open, as the original screen did, so the user can go straight to "Crear PDF" or "Actualizar DWG".
      qc.setQueryData(['item-title-block', itemId], saved)
      setValues(toForm(saved))
      setNotice([])
      setApiErr(null)
      toast('Rótulo guardado')
    },
    onError: (err: unknown) => setApiErr(translateApiError(err)),
  })

  const setValue = (key: TitleBlockKey, value: string) => setValues(prev => ({ ...prev, [key]: value }))
  const setFlag = (key: TitleBlockKey, value: boolean) => {
    setSave(prev => ({ ...prev, [key]: value }))
    setNotice([])
  }
  const setAllFlags = (value: boolean) => {
    setSave(allFlags(value))
    setNotice([])
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    setApiErr(null)
    // Same rule as the original screen: any edited field left unchecked blocks the whole save.
    const skipped = unsavedEdits(persisted, values, save)
    setNotice(skipped.map(f => `No se tildó la casilla para grabar ${f.label.toUpperCase()}.`))
    if (skipped.length > 0) {
      // A blocked change-letter field must be visible so the user can tick or revert it.
      if (skipped.some(f => f.change)) setShowChanges(true)
      return
    }
    mutation.mutate(valuesToPersist(persisted, values, save))
  }

  const renderField = (field: TitleBlockFieldDef) => (
    <FieldRow
      key={field.key}
      field={field}
      value={values[field.key]}
      saved={save[field.key]}
      onValue={v => setValue(field.key, v)}
      onSaved={v => setFlag(field.key, v)}
    />
  )
  const mainFields = TITLE_BLOCK_FIELDS.filter(f => !f.change)

  return (
    <>
    <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[13px] text-[#344054]">
          <Checkbox checked={showChanges} onCheckedChange={v => setShowChanges(v === true)} />
          Mostrar letras de cambio
        </label>
        <div className="flex items-center gap-4">
          <button type="button" className={LINK_BUTTON} onClick={() => setAllFlags(true)}>Grabar todos</button>
          <button type="button" className={LINK_BUTTON} onClick={() => setAllFlags(false)}>Desgrabar todos</button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {mainFields.map(renderField)}
      </div>

      {showChanges && (
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-t border-[#F2F4F7] pt-4 sm:grid-cols-2">
          {TITLE_BLOCK_FIELDS.filter(f => f.change).map(renderField)}
        </div>
      )}

      {notice.length > 0 && (
        <div role="status" className="flex flex-col gap-1 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
          {notice.map(line => <p key={line}>{line}</p>)}
        </div>
      )}
      {apiErr && <ErrorBanner message={apiErr} />}

      {hasUnsavedEdits && (
        <p role="status" className="text-[12.5px] text-amber-800">
          Hay cambios sin grabar: al actualizar el DWG solo se escriben los campos ya grabados.
        </p>
      )}
      <DesktopHelperBlock info={info} writeState={writeJob.state} testState={testJob.state} busy={desktopBusy} onTest={() => testJob.start({ kind: 'CONNECTION_TEST' })} />

      <FormActions
        pending={mutation.isPending}
        isEdit={false}
        label="Grabar"
        onClose={onClose}
        leading={
          <>
            <button
              type="button"
              onClick={() => setPdfOpen(true)}
              className="shrink-0 rounded-lg border border-[#2C6B2F] bg-white px-4 py-2 text-[13px] font-semibold text-[#2C6B2F] transition hover:bg-[#F3F9F3]"
            >
              Crear PDF
            </button>
            <button
              type="button"
              disabled={desktopBusy}
              onClick={() => writeJob.start({ kind: 'WRITE_TITLE_BLOCK', itemId })}
              className="shrink-0 rounded-lg border border-[#2C6B2F] bg-white px-4 py-2 text-[13px] font-semibold text-[#2C6B2F] transition hover:bg-[#F3F9F3] disabled:opacity-50"
            >
              {writeJob.isWaiting ? 'Actualizando…' : 'Actualizar DWG'}
            </button>
          </>
        }
      />
    </form>
    {/* Outside the form: a submit inside the PDF dialog would otherwise bubble through the portal to it. */}
    <CreateItemPdfDialog
      open={pdfOpen}
      itemId={itemId}
      fullCode={fullCode}
      name={name}
      titleBlock={values}
      initialShowChangeLetters={showChanges}
      unsavedLabels={unsavedEdits(persisted, values, allFlags(false)).map(f => f.label)}
      onClose={() => setPdfOpen(false)}
    />
    </>
  )
}

function FieldRow({ field, value, saved, onValue, onSaved }: {
  field: TitleBlockFieldDef
  value: string
  saved: boolean
  onValue: (value: string) => void
  onSaved: (saved: boolean) => void
}) {
  const id = `title-block-${field.key}`
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-[12.5px] font-medium text-[#667085]">{field.label}</label>
        <label className="flex items-center gap-1.5 text-[12px] text-[#667085]">
          <Checkbox checked={saved} onCheckedChange={v => onSaved(v === true)} aria-label={`Grabar ${field.label}`} />
          Grabar
        </label>
      </div>
      <input
        id={id}
        className={inputBase}
        type={field.kind === 'number' ? 'number' : 'text'}
        step={field.kind === 'number' ? 1 : undefined}
        min={field.kind === 'number' ? LEGEND_POSITION_MIN : undefined}
        max={field.kind === 'number' ? LEGEND_POSITION_MAX : undefined}
        maxLength={field.maxLength}
        value={value}
        onChange={e => onValue(e.target.value)}
      />
    </div>
  )
}

const CODE_EMPHASIS: Partial<Record<DesktopResultCode, string>> = {
  AUTOCAD_NOT_INSTALLED: 'border-red-200 bg-red-50 text-red-800',
  DRAWING_FILE_NOT_FOUND: 'border-amber-200 bg-amber-50 text-amber-800',
  DRAWING_NOT_OPEN: 'border-amber-200 bg-amber-50 text-amber-800',
  DRAWING_MUST_BE_CLOSED: 'border-amber-200 bg-amber-50 text-amber-800',
  CLOSE_AUTOCAD_FIRST: 'border-amber-200 bg-amber-50 text-amber-800',
  DRAWINGS_FOLDER_NOT_SET: 'border-amber-200 bg-amber-50 text-amber-800',
  FAILED: 'border-red-200 bg-red-50 text-red-800',
}

const DEFAULT_INSTALLER_NAME = 'PyramprodSetup.exe'

/** Downloads the helper installer through the authenticated API client (a plain link would carry no JWT). */
function DownloadLink({ info }: { info: DesktopInfo | undefined }) {
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!info?.downloadUrl) return null

  async function download() {
    setDownloading(true)
    setError(null)
    try {
      const { blob, fileName } = await desktopService.downloadInstaller()
      saveBlob(blob, fileName ?? DEFAULT_INSTALLER_NAME)
    } catch (err) {
      setError(translateApiError(err))
    } finally {
      setDownloading(false)
    }
  }

  return (
    <span className="inline-flex flex-col gap-1">
      <button type="button" className={`${LINK_BUTTON} self-start disabled:cursor-not-allowed disabled:opacity-60`} disabled={downloading} onClick={download}>
        {downloading ? 'Descargando…' : `Descargar programa (v${info.latestVersion})`}
      </button>
      {error && <span role="alert" className="text-[12.5px] text-red-700">{error}</span>}
    </span>
  )
}

/** Outcome of a helper job: progress while waiting, API message when done, install hint when never opened. */
function JobStatus({ state, info, waitingLabel }: { state: DesktopJobState; info: DesktopInfo | undefined; waitingLabel: boolean }) {
  const versions = info?.supportedVersions ?? []
  if (state.phase === 'idle') return null
  if (state.phase === 'waiting') {
    return (
      <p role="status" className="flex items-center gap-2 text-[13px] text-[#344054]">
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D0D5DD] border-t-[#2C6B2F]" />
        {!state.claimed
          ? 'Abriendo el programa de rótulos…'
          : waitingLabel ? 'Escribiendo el rótulo en AutoCAD…' : 'Comprobando AutoCAD…'}
        {!state.claimed && state.link?.startsWith('pyramprod://') && (
          <a href={state.link} className={LINK_BUTTON}>¿No se abrió? Abrir el programa</a>
        )}
      </p>
    )
  }
  if (state.phase === 'notOpened') {
    return (
      <div role="status" className="flex flex-col gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
        <p>¿No se abrió el programa? Puede que no esté instalado.</p>
        <DownloadLink info={info} />
        {versions.length > 0 && <p>Versiones compatibles: {versions.join(', ')}.</p>}
      </div>
    )
  }
  if (state.phase === 'error') {
    return <ErrorBanner message={state.error instanceof Error && !('response' in state.error) ? state.error.message : translateApiError(state.error)} />
  }
  const code = state.resultCode
  if (code === 'OK') {
    return (
      <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-[13px] text-green-800">
        <p>{state.message || resultFallbackMessage('OK', versions)}</p>
        {state.detectedProducts.length > 0 && <p className="mt-1">Detectado: {state.detectedProducts.join(', ')}.</p>}
      </div>
    )
  }
  const tone = (code && CODE_EMPHASIS[code]) ?? CODE_EMPHASIS.FAILED
  return (
    <div role="status" className={`rounded-lg border px-4 py-3 text-[13px] ${tone}`}>
      <p>{state.message || resultFallbackMessage(code, versions)}</p>
      {code === 'AUTOCAD_NOT_INSTALLED' && <div className="mt-1"><DownloadLink info={info} /></div>}
    </div>
  )
}

/** "Programa de rótulos": supported versions, download link, DWG update feedback and connection test. */
function DesktopHelperBlock({ info, writeState, testState, busy, onTest }: {
  info: DesktopInfo | undefined
  writeState: DesktopJobState
  testState: DesktopJobState
  busy: boolean
  onTest: () => void
}) {
  const testing = testState.phase === 'waiting'
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-[#E4E7EC] bg-[#F9FAFB] px-4 py-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-[#344054]">Programa de rótulos</p>
        <div className="flex items-center gap-4">
          <DownloadLink info={info} />
          <button type="button" className={LINK_BUTTON} disabled={busy} onClick={onTest}>
            {testing ? 'Probando…' : 'Probar conexión'}
          </button>
        </div>
      </div>
      {info && info.supportedVersions.length > 0 && (
        <p className="text-[12.5px] text-[#667085]">Versiones compatibles: {info.supportedVersions.join(', ')}.</p>
      )}
      <JobStatus state={writeState} info={info} waitingLabel />
      <JobStatus state={testState} info={info} waitingLabel={false} />
    </section>
  )
}
