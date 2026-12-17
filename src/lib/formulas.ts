import * as XLSX from 'xlsx'

export interface FormulaLine {
  id: number
  productId: number
  productCode: string
  productName: string
  componentId: number
  componentCode: string
  componentName: string
  componentUnit: string | null
  quantity: number
  sortOrder: number | null
  memo: string | null
}

export interface ItemSearchResult {
  id: number
  fullCode: string
  fullName: string
  abbreviation: string | null
}

export interface ExplosionLine {
  depth: number
  componentId: number
  componentCode: string
  componentName: string
  accumulatedQuantity: number
  unit: string | null
  parentCode: string | null
}

export interface ExplosionResult {
  productId: number
  productCode: string
  productName: string
  lines: ExplosionLine[]
}

export interface RecipeRef {
  id: number
  code: string
  name: string
}

export type DuplicateChoice = 'ADD' | 'KEEP'

export interface PasteDuplicate {
  componentId: number
  componentCode: string
  componentName: string
  unit: string | null
  sourceQuantity: number
  targetQuantity: number
}

/** Segments allowed to own a recipe (first digit of the item code); mirrors the backend rule. */
const RECIPE_SEGMENTS = new Set(['4', '5', '8'])
const RECENT_KEY = 'formulas.recent'
const CLIPBOARD_KEY = 'formulas.clipboard'
export const MAX_RECENT_RECIPES = 20

/** True when the item code belongs to a segment that can have a recipe (4, 5 or 8). */
export function canHaveRecipe(code: string | null | undefined): boolean {
  return !!code && RECIPE_SEGMENTS.has(code.charAt(0))
}

/** Formats a quantity with up to three decimals using the es-AR convention. */
export function formatQuantity(value: number, maxDecimals = 3): string {
  return value.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: maxDecimals })
}

function readJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value))
  } catch { /* storage unavailable: the feature degrades silently */ }
}

/** Recipes opened in this session, most recent first. */
export function readRecentRecipes(): RecipeRef[] {
  return readJson<RecipeRef[]>(RECENT_KEY) ?? []
}

/** Moves the recipe to the front of the visited list, capped at MAX_RECENT_RECIPES. */
export function pushRecentRecipe(recipe: RecipeRef): RecipeRef[] {
  const next = [recipe, ...readRecentRecipes().filter(r => r.id !== recipe.id)].slice(0, MAX_RECENT_RECIPES)
  writeJson(RECENT_KEY, next)
  return next
}

/** The recipe currently held as copy source, if any. */
export function readClipboardRecipe(): RecipeRef | null {
  return readJson<RecipeRef>(CLIPBOARD_KEY)
}

/** Remembers the recipe as the copy source. */
export function writeClipboardRecipe(recipe: RecipeRef) {
  writeJson(CLIPBOARD_KEY, recipe)
}

/** Components of the source recipe that already exist in the target one. */
export function findPasteDuplicates(source: FormulaLine[], target: FormulaLine[]): PasteDuplicate[] {
  const targetByComponent = new Map(target.map(line => [line.componentId, line]))
  return source.flatMap(line => {
    const existing = targetByComponent.get(line.componentId)
    return existing
      ? [{
        componentId: line.componentId,
        componentCode: line.componentCode,
        componentName: line.componentName,
        unit: line.componentUnit,
        sourceQuantity: line.quantity,
        targetQuantity: existing.quantity,
      }]
      : []
  })
}

/** Builds the per-component overrides sent to the copy endpoint (only the ones to add up). */
export function buildPasteOverrides(
  duplicates: PasteDuplicate[],
  choices: Record<number, DuplicateChoice>,
): Record<number, 'ADD_QUANTITY'> {
  const overrides: Record<number, 'ADD_QUANTITY'> = {}
  for (const dup of duplicates) {
    if ((choices[dup.componentId] ?? 'ADD') === 'ADD') overrides[dup.componentId] = 'ADD_QUANTITY'
  }
  return overrides
}

export type SortKey = 'code' | 'name'

/** Filters by code or name fragment and optionally sorts; the server order is kept when no sort is set. */
export function filterAndSortLines(
  lines: FormulaLine[],
  filter: string,
  sort: { key: SortKey; dir: 'asc' | 'desc' } | null,
): FormulaLine[] {
  const needle = filter.trim().toLowerCase()
  const filtered = needle
    ? lines.filter(l => l.componentCode.toLowerCase().includes(needle) || l.componentName.toLowerCase().includes(needle))
    : lines
  if (!sort) return filtered
  const pick = (l: FormulaLine) => (sort.key === 'code' ? l.componentCode : l.componentName)
  const sign = sort.dir === 'asc' ? 1 : -1
  return [...filtered].sort((a, b) => sign * pick(a).localeCompare(pick(b), 'es', { numeric: true }))
}

/** Sheet rows for the direct-components export: header, one row per component, and a total row. */
export function buildComponentRows(lines: FormulaLine[]): (string | number)[][] {
  return [
    ['Código', 'Nombre', 'Cantidad', 'Unidad'],
    ...lines.map(l => [l.componentCode, l.componentName, l.quantity, l.componentUnit ?? '']),
    ['Total', `${lines.length} componentes`, '', ''],
  ]
}

/** Downloads the direct components of a recipe as an Excel file. */
export function exportComponentsXlsx(productCode: string, lines: FormulaLine[]) {
  const sheet = XLSX.utils.aoa_to_sheet(buildComponentRows(lines))
  sheet['!cols'] = [{ wch: 14 }, { wch: 44 }, { wch: 12 }, { wch: 10 }]
  const book = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(book, sheet, 'Receta')
  XLSX.writeFile(book, `${productCode}_receta.xlsx`)
}
