import type { DesktopResultCode, FileMigrationEntry, FileMigrationType } from '@/types/api.types'

export interface MigrationFileType {
  type: FileMigrationType
  /** Subfolder of the company folder that holds these files. */
  folder: string
  extension: string
}

/** File types of the tool, in the order the original "Gestionar archivos" list offered them. */
export const MIGRATION_FILE_TYPES: MigrationFileType[] = [
  { type: 'JPG', folder: 'arch_bmp', extension: 'jpg' },
  { type: 'BMP', folder: 'arch_bmp', extension: 'bmp' },
  { type: 'PNG', folder: 'arch_bmp', extension: 'png' },
  { type: 'XLS', folder: 'arch_xls', extension: 'xlsx' },
  { type: 'CSV', folder: 'arch_cvs', extension: 'csv' },
  { type: 'DOC', folder: 'arch_doc', extension: 'doc' },
  { type: 'PDF', folder: 'arch_pdf', extension: 'pdf' },
  { type: 'DWG', folder: 'arch_dwg', extension: 'dwg' },
  { type: 'DXF', folder: 'arch_dwg', extension: 'dxf' },
  { type: 'SLDPRT', folder: 'arch_sldprt', extension: 'sldprt' },
  { type: 'SLDASM', folder: 'arch_sldasm', extension: 'sldasm' },
  { type: 'SLDDRW', folder: 'arch_slddwr', extension: 'slddrw' },
]

export type ParsedList =
  | { ok: true; entries: FileMigrationEntry[] }
  | { ok: false; reason: 'empty' | 'missingNewName' | 'invalidName' | 'tooMany'; line?: number; text?: string }

const FORBIDDEN_NAME = /[\\/:*?"<>|]/
const LAST_CONTROL_CHAR = 0x1f
const DELETE_CHAR = 0x7f
const DEVICE_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?$/i
/** Same cap as the API. */
export const MAX_MIGRATION_ENTRIES = 20000
const MAX_NAME = 60

/** A file name without path parts or characters Windows forbids; mirrors the API validation. */
export function isSafeFileName(name: string): boolean {
  return name.length > 0 && name.length <= MAX_NAME && !FORBIDDEN_NAME.test(name)
    && ![...name].some(ch => ch.charCodeAt(0) <= LAST_CONTROL_CHAR || ch.charCodeAt(0) === DELETE_CHAR)
    && !name.startsWith(' ') && !name.endsWith(' ') && !name.endsWith('.') && !DEVICE_NAME.test(name)
}

/** Origin folder shown to the user: the company folder plus the file type's subfolder, with its own separator. */
export function originFolder(root: string, folder: string): string {
  const separator = root.includes('\\') ? '\\' : '/'
  const trimmed = root.replace(/[\\/]+$/, '')
  return `${trimmed}${separator}${folder}`
}

function cleanLines(text: string): Array<{ line: number; text: string }> {
  return text.split(/\r?\n/)
    .map((raw, index) => ({ line: index + 1, text: raw.trim() }))
    .filter(l => l.text !== '')
}

/** Export list: one name per line (anything after ';' is ignored); blank lines are skipped. */
export function parseExportList(text: string): ParsedList {
  const lines = cleanLines(text)
  if (lines.length === 0) return { ok: false, reason: 'empty' }
  if (lines.length > MAX_MIGRATION_ENTRIES) return { ok: false, reason: 'tooMany' }
  const entries: FileMigrationEntry[] = []
  for (const l of lines) {
    const code = l.text.split(';')[0].trim()
    if (!isSafeFileName(code)) return { ok: false, reason: 'invalidName', line: l.line, text: l.text }
    entries.push({ code })
  }
  return { ok: true, entries }
}

/** Rename list: "current name;new name" per line; every line must carry both columns. */
export function parseRenameList(text: string): ParsedList {
  const lines = cleanLines(text)
  if (lines.length === 0) return { ok: false, reason: 'empty' }
  if (lines.length > MAX_MIGRATION_ENTRIES) return { ok: false, reason: 'tooMany' }
  const entries: FileMigrationEntry[] = []
  for (const l of lines) {
    const [code, newName] = l.text.split(';').map(part => part.trim())
    if (!newName) return { ok: false, reason: 'missingNewName', line: l.line, text: l.text }
    if (!isSafeFileName(code) || !isSafeFileName(newName)) return { ok: false, reason: 'invalidName', line: l.line, text: l.text }
    entries.push({ code, newName })
  }
  return { ok: true, entries }
}

/** Spanish explanation of why a list cannot be processed. */
export function listErrorMessage(error: Extract<ParsedList, { ok: false }>): string {
  switch (error.reason) {
    case 'empty':
      return 'Escribí la lista de códigos, uno por línea. Por norma de codificación son de 10 dígitos.'
    case 'tooMany':
      return `La lista tiene demasiadas líneas: el máximo por vez es ${MAX_MIGRATION_ENTRIES}. Dividila en partes.`
    case 'missingNewName':
      return `Falta la columna del nombre nuevo en la línea ${error.line}: «${error.text}». Las columnas se separan con «;»: la primera es el nombre a reemplazar y la segunda el nombre nuevo.`
    default:
      return `El nombre de la línea ${error.line} no es válido: «${error.text}». No puede tener «\\ / : * ? " < > |».`
  }
}

export interface MigrationOutcome {
  resultCode: DesktopResultCode | null
  message: string | null
  filesDone?: number
  filesNotFound?: number
  filesFailed?: number
}

/** Short Spanish summary of a finished migration job. */
export function migrationResultMessage(outcome: MigrationOutcome): string {
  const { resultCode, message } = outcome
  switch (resultCode) {
    case 'HELPER_OUTDATED':
      return 'El programa Pyramprod de esta PC es una versión anterior y no sabe migrar archivos. Descargá la versión nueva, instalala y volvé a intentar.'
    case 'CANCELLED':
      return message?.trim() || `Cancelaste la operación.${counts(outcome)}`
    case 'FILES_ROOT_NOT_SET':
      return 'No se eligió la carpeta de archivos de la empresa en esta PC. No se hizo ningún cambio.'
    case 'DESTINATION_NOT_SET':
      return 'No se eligió la carpeta de destino. No se copió ningún archivo.'
    case 'ORIGIN_NOT_FOUND':
      return message?.trim() || 'No se encontró la carpeta de origen.'
    case 'NO_FILES_FOUND':
      return `No se encontró ningún archivo de la lista en la carpeta de origen.${counts(outcome)}`
    case 'OK':
    case 'MIGRATION_ERRORS':
      return message?.trim() || `Terminó la migración.${counts(outcome)}`
    default:
      return message?.trim() || 'No se pudo completar la migración de archivos.'
  }
}

function counts(outcome: MigrationOutcome): string {
  const { filesDone, filesNotFound, filesFailed } = outcome
  if (filesDone === undefined && filesNotFound === undefined && filesFailed === undefined) return ''
  return ` Procesados: ${filesDone ?? 0}. Sin archivo: ${filesNotFound ?? 0}. Con error: ${filesFailed ?? 0}.`
}
