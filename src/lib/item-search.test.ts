import { describe, expect, it } from 'vitest'
import {
  buildResultRows, buildReviewRows, countLabel, filterAndSortItems, isPurchaseSegment, isRecipeSegment,
  buildSearchIndex, matchesConditions, nextConditions, segmentOf, type ItemIndexEntry,
} from './item-search'

const item = (id: number, fullCode: string, fullName: string): ItemIndexEntry => ({ id, fullCode, fullName })
const ITEMS = [
  item(1, '4002001007', 'Soporte lateral de planchuela'),
  item(2, '1002001001', 'Planchuela SAE1010 1"x1/8"'),
  item(3, '2003001004', 'Bulón hexagonal 3/8"'),
  item(4, '8001001001', 'Equipo completo línea A'),
]

describe('nextConditions', () => {
  it('keeps one condition while the text is typed letter by letter', () => {
    let conds: string[] = []
    let prev = ''
    for (const text of ['a', 'ab', 'abc']) { conds = nextConditions(conds, prev, text); prev = text }
    expect(conds).toEqual(['abc'])
  })

  it('adds a condition when the text is replaced without shortening it', () => {
    expect(nextConditions(['sae'], 'sae', '1/8')).toEqual(['sae', '1/8'])
  })

  it('restarts from the current text when the text gets shorter', () => {
    expect(nextConditions(['sae', '1/8'], '1/8', '1/')).toEqual(['1/'])
  })

  it('clears everything when the text is emptied', () => {
    expect(nextConditions(['p', 'pl'], 'pl', '')).toEqual([])
  })
})

const INDEX = buildSearchIndex(ITEMS)

describe('matchesConditions', () => {
  it('matches the code or the name, ignoring case and accents', () => {
    expect(matchesConditions(ITEMS[2], ['BULON'])).toBe(true)
    expect(matchesConditions(ITEMS[2], ['2003'])).toBe(true)
  })

  it('requires every accumulated condition', () => {
    expect(matchesConditions(ITEMS[0], ['plan', '4002'])).toBe(true)
    expect(matchesConditions(ITEMS[1], ['plan', '4002'])).toBe(false)
  })
})

describe('filterAndSortItems', () => {
  it('returns everything when there are no conditions', () => {
    expect(filterAndSortItems(INDEX, [], 'code')).toHaveLength(4)
  })

  it('sorts by code or by name without mutating the source', () => {
    const snapshot = [...ITEMS]
    expect(filterAndSortItems(INDEX, [], 'code').map(i => i.id)).toEqual([2, 3, 1, 4])
    expect(filterAndSortItems(INDEX, [], 'name').map(i => i.id)).toEqual([3, 4, 2, 1])
    expect(ITEMS).toEqual(snapshot)
  })

  it('keeps only the items matching the accumulated conditions', () => {
    expect(filterAndSortItems(INDEX, ['plan', 'sae'], 'code').map(i => i.id)).toEqual([2])
  })
})

describe('segments', () => {
  it('reads the segment from the first digit', () => {
    expect(segmentOf('4002001007')).toBe('4')
  })

  it('flags recipe segments 4, 5 and 8 and purchase segments 1, 2, 3 and 6', () => {
    expect(['4', '5', '8'].map(s => isRecipeSegment(`${s}000000000`))).toEqual([true, true, true])
    expect(isRecipeSegment('1000000000')).toBe(false)
    expect(['1', '2', '3', '6'].every(s => isPurchaseSegment(`${s}000000000`))).toBe(true)
    expect(isPurchaseSegment('4000000000')).toBe(false)
  })
})

describe('countLabel', () => {
  it('shows the accumulated-filter notice only past one condition', () => {
    expect(countLabel(3, 10, 1)).toBe('3 de 10 artículos')
    expect(countLabel(3, 10, 3)).toBe('3 de 10 artículos · filtro acumulado (3 búsquedas)')
  })
})

describe('export rows', () => {
  it('builds header plus one row per item', () => {
    expect(buildResultRows([ITEMS[0]])).toEqual([
      ['Código', 'Descripción', 'Segmento'],
      ['4002001007', 'Soporte lateral de planchuela', '4'],
    ])
  })

  it('builds the review sheet', () => {
    const rows = buildReviewRows([{
      productId: 1, productCode: '4A', productName: 'P', materialId: 2, materialCode: '1B', materialName: 'M',
      expectedQuantity: 6, actualQuantity: 5,
    }])
    expect(rows[0]).toHaveLength(6)
    expect(rows[1]).toEqual(['4A', 'P', '1B', 'M', 6, 5])
  })
})
