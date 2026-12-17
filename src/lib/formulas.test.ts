import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildComponentRows, buildPasteOverrides, canHaveRecipe, filterAndSortLines, findPasteDuplicates,
  MAX_RECENT_RECIPES, pushRecentRecipe, readClipboardRecipe, readRecentRecipes, writeClipboardRecipe,
  type FormulaLine,
} from './formulas'

const line = (id: number, componentId: number, code: string, name: string, quantity: number): FormulaLine => ({
  id, productId: 1, productCode: '4AAA', productName: 'P', componentId, componentCode: code,
  componentName: name, componentUnit: 'Un.', quantity, sortOrder: null, memo: null,
})

describe('canHaveRecipe', () => {
  it('accepts segments 4, 5 and 8 only', () => {
    expect(['4A', '5B', '8C'].every(canHaveRecipe)).toBe(true)
    expect(['1A', '0B', '9C', '', null, undefined].some(canHaveRecipe)).toBe(false)
  })
})

describe('session storage helpers', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
    })
  })

  it('keeps the most recent recipe first without duplicates', () => {
    pushRecentRecipe({ id: 1, code: 'A', name: 'a' })
    pushRecentRecipe({ id: 2, code: 'B', name: 'b' })
    pushRecentRecipe({ id: 1, code: 'A', name: 'a' })
    expect(readRecentRecipes().map(r => r.id)).toEqual([1, 2])
  })

  it('caps the visited list', () => {
    for (let i = 1; i <= MAX_RECENT_RECIPES + 5; i++) pushRecentRecipe({ id: i, code: `C${i}`, name: 'n' })
    const recent = readRecentRecipes()
    expect(recent).toHaveLength(MAX_RECENT_RECIPES)
    expect(recent[0].id).toBe(MAX_RECENT_RECIPES + 5)
  })

  it('round-trips the clipboard recipe', () => {
    expect(readClipboardRecipe()).toBeNull()
    writeClipboardRecipe({ id: 9, code: 'X', name: 'x' })
    expect(readClipboardRecipe()).toEqual({ id: 9, code: 'X', name: 'x' })
  })
})

describe('paste helpers', () => {
  const source = [line(1, 10, '6A', 'Tornillo', 2), line(2, 20, '6B', 'Tuerca', 5), line(3, 30, '6C', 'Arandela', 1)]
  const target = [line(7, 10, '6A', 'Tornillo', 10), line(8, 99, '6Z', 'Otro', 1)]

  it('finds components present in both recipes', () => {
    const dups = findPasteDuplicates(source, target)
    expect(dups).toHaveLength(1)
    expect(dups[0]).toMatchObject({ componentId: 10, sourceQuantity: 2, targetQuantity: 10 })
  })

  it('only overrides the duplicates chosen to add up', () => {
    const dups = findPasteDuplicates(source, [...target, line(9, 20, '6B', 'Tuerca', 1)])
    expect(buildPasteOverrides(dups, {})).toEqual({ 10: 'ADD_QUANTITY', 20: 'ADD_QUANTITY' })
    expect(buildPasteOverrides(dups, { 20: 'KEEP' })).toEqual({ 10: 'ADD_QUANTITY' })
  })
})

describe('filterAndSortLines', () => {
  const lines = [line(1, 1, '6B10', 'Tuerca', 1), line(2, 2, '6A2', 'Tornillo', 1), line(3, 3, '6A10', 'Arandela', 1)]

  it('filters by code or name, case-insensitive', () => {
    expect(filterAndSortLines(lines, 'tor', null).map(l => l.id)).toEqual([2])
    expect(filterAndSortLines(lines, '6a', null).map(l => l.id)).toEqual([2, 3])
  })

  it('sorts with natural numeric order and keeps server order without a sort', () => {
    expect(filterAndSortLines(lines, '', { key: 'code', dir: 'asc' }).map(l => l.componentCode)).toEqual(['6A2', '6A10', '6B10'])
    expect(filterAndSortLines(lines, '', { key: 'name', dir: 'desc' }).map(l => l.componentName)).toEqual(['Tuerca', 'Tornillo', 'Arandela'])
    expect(filterAndSortLines(lines, '', null).map(l => l.id)).toEqual([1, 2, 3])
  })
})

describe('buildComponentRows', () => {
  it('adds a header and a total row', () => {
    const rows = buildComponentRows([line(1, 1, '6A', 'Tornillo', 2)])
    expect(rows[0]).toEqual(['Código', 'Nombre', 'Cantidad', 'Unidad'])
    expect(rows[1]).toEqual(['6A', 'Tornillo', 2, 'Un.'])
    expect(rows[2][0]).toBe('Total')
    expect(rows[2][1]).toBe('1 componentes')
  })
})
