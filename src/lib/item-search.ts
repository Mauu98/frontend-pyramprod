import * as XLSX from 'xlsx'
import { canHaveRecipe } from '@/lib/formulas'

/** One result row returned by GET /items/find. */
export interface ItemSearchEntry {
  id: number
  fullCode: string
  fullName: string
  /** Warehouse locations in the item's list order (free text). */
  locations?: string[]
}

export type SearchOrder = 'code' | 'name'

/** Most conditions the server accepts in one search; older ones are dropped past this. */
export const MAX_CONDITIONS = 10
/** Longest text the server accepts per condition or location. */
export const MAX_CONDITION_LENGTH = 100

/** Segments whose items are bought (the item's quotations are their report). */
const PURCHASE_SEGMENTS = new Set(['1', '2', '3', '6'])

/** Segment of an item: the first digit of its code. */
export function segmentOf(code: string): string {
  return code.charAt(0)
}

/** True for the segments (4, 5, 8) that can own a recipe; these are highlighted in the list. */
export function isRecipeSegment(code: string): boolean {
  return canHaveRecipe(code)
}

/** True for purchase items (segments 1, 2, 3 and 6). */
export function isPurchaseSegment(code: string): boolean {
  return PURCHASE_SEGMENTS.has(segmentOf(code))
}

/**
 * Cumulative filter: each change adds a condition that narrows the list, even when the text is replaced
 * without shortening it. Text that extends the last condition (typing letter by letter) replaces it instead,
 * so "abc" typed in order is one condition. Shorter text restarts from just the current text; empty clears all.
 */
export function nextConditions(conditions: string[], previousText: string, nextText: string): string[] {
  if (nextText === '') return []
  if (nextText.length < previousText.length) return [nextText]
  const last = conditions[conditions.length - 1]
  if (last !== undefined && nextText.startsWith(last)) return [...conditions.slice(0, -1), nextText]
  return [...conditions, nextText].slice(-MAX_CONDITIONS)
}

/** Count caption under the search box: the server total plus the accumulated-filter and location notices. */
export function countLabel(total: number, conditionCount: number, location = ''): string {
  let label = `${total.toLocaleString('es-AR')} ${total === 1 ? 'artículo' : 'artículos'}`
  if (conditionCount > 1) label += ` · filtro acumulado (${conditionCount} búsquedas)`
  if (location.trim() !== '') label += ` · ubicación: ${location.trim()}`
  return label
}

/** Recipe line whose raw-material quantity does not match its product's dimensions. */
export interface FormulaReviewIssue {
  productId: number
  productCode: string
  productName: string
  materialId: number
  materialCode: string
  materialName: string
  expectedQuantity: number
  actualQuantity: number
}

/** Sheet rows of the recipe review export. */
export function buildReviewRows(issues: FormulaReviewIssue[]): (string | number)[][] {
  return [
    ['Código', 'Descripción', 'Material', 'Descripción del material', 'Cantidad esperada', 'Cantidad en la receta'],
    ...issues.map(i => [i.productCode, i.productName, i.materialCode, i.materialName, i.expectedQuantity, i.actualQuantity]),
  ]
}

/** Downloads the inconsistent recipes as an Excel file. */
export function exportReviewXlsx(issues: FormulaReviewIssue[]) {
  const sheet = XLSX.utils.aoa_to_sheet(buildReviewRows(issues))
  sheet['!cols'] = [{ wch: 14 }, { wch: 60 }, { wch: 14 }, { wch: 60 }, { wch: 18 }, { wch: 20 }]
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Fórmulas a corregir')
  XLSX.writeFile(book, 'formulas_con_errores.xlsx')
}
