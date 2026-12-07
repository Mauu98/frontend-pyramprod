import type { ItemTitleBlock } from '@/types/api.types'

export type TitleBlockKey = keyof ItemTitleBlock

export interface TitleBlockFieldDef {
  key: TitleBlockKey
  label: string
  /** Text length limit; absent for the numeric legend position. */
  maxLength?: number
  kind: 'text' | 'number'
  /** Change letters, dates and authors only show when "Mostrar letras de cambio" is on. */
  change?: boolean
}

/** Every title block field in screen order, with its label and column length limit. */
export const TITLE_BLOCK_FIELDS: TitleBlockFieldDef[] = [
  { key: 'issueDate', label: 'Fecha realiz.', maxLength: 10, kind: 'text' },
  { key: 'drafter', label: 'Dibujante', maxLength: 45, kind: 'text' },
  { key: 'supervisor', label: 'Supervisor', maxLength: 45, kind: 'text' },
  { key: 'standard', label: 'Norma', maxLength: 45, kind: 'text' },
  { key: 'surfaceTreatment', label: 'Trat. sup.', maxLength: 45, kind: 'text' },
  { key: 'quantity', label: 'Cantidad', maxLength: 45, kind: 'text' },
  { key: 'replaces', label: 'Sustituye a', maxLength: 45, kind: 'text' },
  { key: 'replacedBy', label: 'Reempl. por', maxLength: 45, kind: 'text' },
  { key: 'changeLetterA', label: 'Letra cambio (A)', maxLength: 45, kind: 'text', change: true },
  { key: 'changeLetterB', label: 'Letra cambio (B)', maxLength: 45, kind: 'text', change: true },
  { key: 'changeLetterC', label: 'Letra cambio (C)', maxLength: 45, kind: 'text', change: true },
  { key: 'changeDateA', label: 'Fecha cambio (A)', maxLength: 10, kind: 'text', change: true },
  { key: 'changeDateB', label: 'Fecha cambio (B)', maxLength: 10, kind: 'text', change: true },
  { key: 'changeDateC', label: 'Fecha cambio (C)', maxLength: 10, kind: 'text', change: true },
  { key: 'changeAuthorA', label: 'Autor cambio (A)', maxLength: 20, kind: 'text', change: true },
  { key: 'changeAuthorB', label: 'Autor cambio (B)', maxLength: 20, kind: 'text', change: true },
  { key: 'changeAuthorC', label: 'Autor cambio (C)', maxLength: 20, kind: 'text', change: true },
  { key: 'legendLine1', label: 'Leyenda (línea 1)', maxLength: 45, kind: 'text' },
  { key: 'legendLine2', label: 'Leyenda (línea 2)', maxLength: 45, kind: 'text' },
  { key: 'legendX', label: 'Posición leyenda (X)', kind: 'number' },
  { key: 'legendY', label: 'Posición leyenda (Y)', kind: 'number' },
]

/** Editable form state: every value as a string, numbers included. */
export type TitleBlockForm = Record<TitleBlockKey, string>

/** Per-field "Grabar" flags. */
export type TitleBlockSaveFlags = Record<TitleBlockKey, boolean>

/** Converts persisted values into form strings (null becomes empty). */
export function toForm(block: ItemTitleBlock): TitleBlockForm {
  const form = {} as TitleBlockForm
  for (const { key } of TITLE_BLOCK_FIELDS) form[key] = block[key] == null ? '' : String(block[key])
  return form
}

/** Converts form strings back into API values: blank becomes null, numbers are parsed. */
export function fromForm(form: TitleBlockForm): ItemTitleBlock {
  const block: Record<string, string | number | null> = {}
  for (const field of TITLE_BLOCK_FIELDS) block[field.key] = toApiValue(field, form[field.key])
  return block as unknown as ItemTitleBlock
}

/** Java Integer bounds: the legend position is stored as an INTEGER column. */
export const LEGEND_POSITION_MIN = -2147483648
export const LEGEND_POSITION_MAX = 2147483647

/** One form string as its API value: blank becomes null, numbers are truncated and clamped to the column range. */
function toApiValue(field: TitleBlockFieldDef, raw: string): string | number | null {
  if (raw.trim() === '') return null
  if (field.kind === 'text') return raw
  const parsed = Math.trunc(Number(raw))
  if (!Number.isFinite(parsed)) return null
  return Math.min(LEGEND_POSITION_MAX, Math.max(LEGEND_POSITION_MIN, parsed))
}

/** Builds a flags record with every field set to the same value. */
export function allFlags(value: boolean): TitleBlockSaveFlags {
  const flags = {} as TitleBlockSaveFlags
  for (const { key } of TITLE_BLOCK_FIELDS) flags[key] = value
  return flags
}

/**
 * Values to persist: the edited value for checked fields, the previously persisted value for the rest.
 * Unchecked edits are never sent.
 */
export function valuesToPersist(persisted: ItemTitleBlock, edited: TitleBlockForm, save: TitleBlockSaveFlags): ItemTitleBlock {
  const merged = toForm(persisted)
  for (const { key } of TITLE_BLOCK_FIELDS) if (save[key]) merged[key] = edited[key]
  return fromForm(merged)
}

/** Fields whose edited value differs from the persisted one and are not marked to be saved. */
export function unsavedEdits(persisted: ItemTitleBlock, edited: TitleBlockForm, save: TitleBlockSaveFlags): TitleBlockFieldDef[] {
  const saved = toForm(persisted)
  // Compare API values, not raw strings, so "5" vs "05" or "5.0" is not a pending edit.
  return TITLE_BLOCK_FIELDS.filter(field =>
    !save[field.key] && toApiValue(field, edited[field.key]) !== toApiValue(field, saved[field.key]))
}

/**
 * Effective values for a single use (e.g. a PDF): everything as edited on screen, saved or not.
 * Intended for the future "Crear PDF" action.
 */
export function effectiveValues(edited: TitleBlockForm): ItemTitleBlock {
  return fromForm(edited)
}
