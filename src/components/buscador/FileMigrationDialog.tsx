import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FormDialog } from '@/components/ui/form-dialog'
import { FormField } from '@/components/ui/form-field'
import { inputBase, textareaBase } from '@/components/ui/form-tokens'
import { useDesktopJob } from '@/hooks/useDesktopJob'
import { translateApiError } from '@/lib/api-error'
import { DesktopJobTimeoutError } from '@/lib/desktop-job'
import { saveBlob } from '@/lib/file-download'
import {
  MIGRATION_FILE_TYPES, listErrorMessage, migrationResultMessage, originFolder, parseExportList, parseRenameList,
} from '@/lib/file-migration'
import { cn } from '@/lib/utils'
import { companySettingsService } from '@/services/company-settings.service'
import { desktopService } from '@/services/desktop.service'
import type { FileMigrationOperation, FileMigrationType } from '@/types/api.types'

const BTN = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#D3D8D0] bg-white px-3.5 text-[13px] font-semibold text-[#2F3833] transition hover:bg-[#F6F7F4] disabled:cursor-not-allowed disabled:opacity-50'
const BTN_PRIMARY = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#2C6B2F] bg-[#2C6B2F] px-3.5 text-[13px] font-semibold text-white transition hover:bg-[#24582A] disabled:cursor-not-allowed disabled:opacity-50'
const LINK = 'text-[13px] font-semibold text-[#2C6B2F] underline'

/** The server expires an unclaimed job after 2 minutes. */
const UNCLAIMED_MS = 120_000
/** The helper may ask questions (folders, overwrites): it gets almost the 60 minutes the server allows. */
const CLAIMED_MS = 3_540_000
const SLOW_HINT_MS = 15_000

/** Copies or renames files in bulk through the desktop program, from a list of codes. */
export function FileMigrationDialog({ open, onClose, codes, filesRoot, isAdmin }: {
  open: boolean
  onClose: () => void
  /** Codes of the Buscador's current filtered list; they prefill the list. */
  codes: string[]
  filesRoot: string | null
  isAdmin: boolean
}) {
  const queryClient = useQueryClient()
  const job = useDesktopJob()
  const [fileType, setFileType] = useState<FileMigrationType | ''>('')
  const [list, setList] = useState('')
  const [chooseOrigin, setChooseOrigin] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [editingRoot, setEditingRoot] = useState(false)
  const [rootDraft, setRootDraft] = useState('')
  const [installerError, setInstallerError] = useState<string | null>(null)

  // The list is prefilled each time the dialog opens, not while it is open (state adjusted during render).
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setList(codes.join('\n'))
      setFormError(null)
      setEditingRoot(false)
      setInstallerError(null)
    }
  }

  const saveRoot = useMutation({
    mutationFn: () => companySettingsService.update({ filesRoot: rootDraft }),
    onSuccess: settings => {
      queryClient.setQueryData(['company-settings'], settings)
      setEditingRoot(false)
    },
  })

  const type = MIGRATION_FILE_TYPES.find(t => t.type === fileType)
  const waiting = job.isWaiting
  const showForm = !!filesRoot && !editingRoot

  const close = () => {
    job.reset()
    onClose()
  }

  const run = (operation: FileMigrationOperation) => {
    setFormError(null)
    if (!type) { setFormError('Elegí el tipo de archivo en «Gestionar archivos».'); return }
    const parsed = operation === 'EXPORT' ? parseExportList(list) : parseRenameList(list)
    if (!parsed.ok) { setFormError(listErrorMessage(parsed)); return }
    job.start(
      { kind: 'MIGRATE_FILES', migration: { operation, fileType: type.type, chooseOrigin, entries: parsed.entries } },
      { slowHintMs: SLOW_HINT_MS, unclaimedTimeoutMs: UNCLAIMED_MS, timeoutMs: CLAIMED_MS },
    )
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

  const installBox = (heading: string, text: string, stillWaiting = false) => (
    <div role="alert" className="flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-800">
      <p className="font-semibold">{heading}</p>
      <p>{text}</p>
      {stillWaiting && <p>Si el programa está arrancando, seguimos esperando y se abre solo.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={BTN_PRIMARY} onClick={() => void downloadInstaller()}>Descargar programa Pyramprod</button>
      </div>
      {installerError && <p className="text-red-700">{installerError}</p>}
    </div>
  )

  const status = () => {
    const state = job.state
    if (state.phase === 'idle') return null
    if (state.phase === 'waiting') {
      return (
        <div className="flex flex-col gap-2">
          <p role="status" className="flex items-center gap-2 text-[13px] text-[#2F3833]">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#D3D8D0] border-t-[#2C6B2F]" aria-hidden="true" />
            {state.claimed ? 'El programa Pyramprod está trabajando. Respondé lo que te pregunte en tu PC…' : 'Abriendo el programa Pyramprod…'}
          </p>
          {state.slow && installBox('¿No se abrió?', 'Puede que el programa Pyramprod no esté instalado en esta PC.', true)}
        </div>
      )
    }
    if (state.phase === 'notOpened') {
      return installBox('¿No se abrió?', 'Puede que el programa Pyramprod no esté instalado en esta PC o que sea una versión anterior a la 0.3.0.')
    }
    if (state.phase === 'error') {
      const message = state.error instanceof DesktopJobTimeoutError
        ? 'El programa Pyramprod no respondió a tiempo. Volvé a intentar.'
        : translateApiError(state.error)
      return <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">{message}</p>
    }
    if (state.resultCode === 'HELPER_OUTDATED') {
      return installBox('Hay que actualizar el programa', migrationResultMessage(state))
    }
    const ok = state.resultCode === 'OK'
    return (
      <p
        role="status"
        className={cn(
          'rounded-lg border px-4 py-3 text-[13px]',
          ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-800',
        )}
      >
        {migrationResultMessage(state)}
      </p>
    )
  }

  return (
    <FormDialog open={open} title="Migración de archivos" subtitle="Copiá o renombrá archivos en lote a partir de una lista de códigos." width="w-[640px]" onClose={close}>
      <div className="flex flex-col gap-4">
        {!filesRoot || editingRoot ? (
          <div className="flex flex-col gap-2">
            {!filesRoot && (
              <p className="rounded-lg bg-[#F6F7F4] px-3 py-2 text-[12px] text-[#4B5550]">
                {isAdmin
                  ? 'Todavía no se configuró la carpeta de archivos de la empresa. Indicá dónde están las carpetas arch_dwg, arch_pdf, etc.'
                  : 'Todavía no se configuró la carpeta de archivos de la empresa. Pedile a un administrador que la configure.'}
              </p>
            )}
            {isAdmin && (
              <FormField label="Carpeta de archivos de la empresa" helper="Por ejemplo \\SERVIDOR\Pyramprod. Cada PC puede elegir su propia ruta si no ve esta carpeta.">
                <input
                  aria-label="Carpeta de archivos de la empresa"
                  className={inputBase}
                  value={rootDraft}
                  maxLength={300}
                  onChange={e => setRootDraft(e.target.value)}
                  placeholder="\\SERVIDOR\Pyramprod"
                />
              </FormField>
            )}
            {saveRoot.isError && <p role="alert" className="text-[13px] text-red-700">{translateApiError(saveRoot.error)}</p>}
            {isAdmin && (
              <div className="flex justify-end gap-2">
                {editingRoot && <button type="button" className={BTN} onClick={() => setEditingRoot(false)}>Cancelar</button>}
                <button type="button" className={BTN_PRIMARY} disabled={saveRoot.isPending} onClick={() => saveRoot.mutate()}>Guardar carpeta</button>
              </div>
            )}
          </div>
        ) : (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#4B5550]">
            <span>Carpeta de archivos de la empresa: <span className="font-mono text-[#141A15]">{filesRoot}</span></span>
            {isAdmin && <button type="button" className={LINK} onClick={() => { setRootDraft(filesRoot); setEditingRoot(true) }}>Cambiar</button>}
          </p>
        )}

        {showForm && (
          <>
            <FormField label="Gestionar archivos" required helper={type ? `Origen: ${originFolder(filesRoot, type.folder)}` : undefined}>
              <select aria-label="Gestionar archivos" className={inputBase} value={fileType} disabled={waiting} onChange={e => setFileType(e.target.value as FileMigrationType | '')}>
                <option value="">Gestionar archivos…</option>
                {MIGRATION_FILE_TYPES.map(t => <option key={t.type} value={t.type}>{t.type}</option>)}
              </select>
            </FormField>
            <FormField
              label="Lista"
              helper="Una línea por archivo. Para exportar alcanza con el código; para renombrar escribí «nombre actual;nombre nuevo». Se prellena con la lista filtrada del Buscador."
              error={formError ?? undefined}
            >
              <textarea
                aria-label="Lista de códigos"
                className={cn(textareaBase, 'h-48 font-mono text-[13px]')}
                value={list}
                disabled={waiting}
                onChange={e => setList(e.target.value)}
                spellCheck={false}
              />
            </FormField>
            <label className="flex items-center gap-2 text-[13px] text-[#2F3833]">
              <input type="checkbox" checked={chooseOrigin} disabled={waiting} onChange={e => setChooseOrigin(e.target.checked)} />
              Elegir otra carpeta de origen en mi PC
            </label>
            <p className="rounded-lg bg-[#F6F7F4] px-3 py-2 text-[12px] text-[#4B5550]">
              «Exportar lista» copia los archivos a la carpeta de destino que elijas en tu PC. «Renombrar lista» cambia los nombres dentro de la carpeta de origen: para mayor seguridad, trabajá sobre una copia de los archivos.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" className={BTN} onClick={close}>Cerrar</button>
              <button type="button" className={BTN} disabled={waiting} onClick={() => run('RENAME')}>Renombrar lista</button>
              <button type="button" className={BTN_PRIMARY} disabled={waiting} onClick={() => run('EXPORT')}>Exportar lista</button>
            </div>
          </>
        )}
        {status()}
      </div>
    </FormDialog>
  )
}
