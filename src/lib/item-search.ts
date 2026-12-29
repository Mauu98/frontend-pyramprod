import * as XLSX from 'xlsx'
import { canHaveRecipe } from '@/lib/formulas'

/** Light item entry returned by GET /items/index. */
export interface ItemIndexEntry {
  id: number
  fullCode: string
  fullName: string
}

export type SearchOrder = 'code' | 'name'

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

/** Lower-cases and strips accents so the search ignores case and diacritics. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

/** An item with its code and name already normalized, so filtering never re-normalizes the index. */
export interface IndexedItem {
  item: ItemIndexEntry
  code: string
  name: string
}

/** Normalizes the whole index once; reuse the result for every keystroke. */
export function buildSearchIndex(items: ItemIndexEntry[]): IndexedItem[] {
  return items.map(item => ({ item, code: normalizeText(item.fullCode), name: normalizeText(item.fullName) }))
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
  return [...conditions, nextText]
}

/** True when the item's code or name contains every (already normalized) needle. */
function matchesNeedles(entry: IndexedItem, needles: string[]): boolean {
  return needles.every(needle => entry.name.includes(needle) || entry.code.includes(needle))
}

/** True when the item's code or name contains every condition. */
export function matchesConditions(item: ItemIndexEntry, conditions: string[]): boolean {
  return matchesNeedles(buildSearchIndex([item])[0], conditions.map(normalizeText))
}

/** Applies the conditions and the chosen order to a pre-normalized index, without mutating it. */
export function filterAndSortItems(index: IndexedItem[], conditions: string[], order: SearchOrder): ItemIndexEntry[] {
  const needles = conditions.map(normalizeText)
  const filtered = index.filter(entry => matchesNeedles(entry, needles)).map(entry => entry.item)
  return filtered.sort((a, b) => order === 'name'
    ? a.fullName.localeCompare(b.fullName, 'es') || a.fullCode.localeCompare(b.fullCode)
    : a.fullCode.localeCompare(b.fullCode))
}

/** Count caption under the search box, including the accumulated-filter notice. */
export function countLabel(shown: number, total: number, conditionCount: number): string {
  const base = `${shown.toLocaleString('es-AR')} de ${total.toLocaleString('es-AR')} artículos`
  return conditionCount > 1 ? `${base} · filtro acumulado (${conditionCount} búsquedas)` : base
}

/** Sheet rows of the results export: header plus one row per item. */
export function buildResultRows(items: ItemIndexEntry[]): string[][] {
  return [['Código', 'Descripción', 'Segmento'], ...items.map(i => [i.fullCode, i.fullName, segmentOf(i.fullCode)])]
}

/** Downloads the given (already filtered) items as an Excel file. */
export function exportResultsXlsx(items: ItemIndexEntry[]) {
  const sheet = XLSX.utils.aoa_to_sheet(buildResultRows(items))
  sheet['!cols'] = [{ wch: 14 }, { wch: 80 }, { wch: 10 }]
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Items filtrados')
  XLSX.writeFile(book, 'listado_articulos.xlsx')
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
