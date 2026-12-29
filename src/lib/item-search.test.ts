import { describe, expect, it } from 'vitest'
import {
  buildReviewRows, countLabel, isPurchaseSegment, isRecipeSegment, MAX_CONDITIONS, nextConditions, segmentOf,
} from './item-search'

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

  it('never keeps more conditions than the server accepts, dropping the oldest', () => {
    const full = Array.from({ length: MAX_CONDITIONS }, (_, i) => `c${i}`)
    const next = nextConditions(full, 'c9', 'zzz')
    expect(next).toHaveLength(MAX_CONDITIONS)
    expect(next[0]).toBe('c1')
    expect(next[MAX_CONDITIONS - 1]).toBe('zzz')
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
  it('shows the server total, singular for one', () => {
    expect(countLabel(10, 1)).toBe('10 artículos')
    expect(countLabel(1, 1)).toBe('1 artículo')
  })

  it('shows the accumulated-filter notice only past one condition', () => {
    expect(countLabel(10, 3)).toBe('10 artículos · filtro acumulado (3 búsquedas)')
  })

  it('mentions the location', () => {
    expect(countLabel(3, 1, ' G5 ')).toBe('3 artículos · ubicación: G5')
  })
})

describe('review rows', () => {
  it('builds the review sheet', () => {
    const rows = buildReviewRows([{
      productId: 1, productCode: '4A', productName: 'P', materialId: 2, materialCode: '1B', materialName: 'M',
      expectedQuantity: 6, actualQuantity: 5,
    }])
    expect(rows[0]).toHaveLength(6)
    expect(rows[1]).toEqual(['4A', 'P', '1B', 'M', 6, 5])
  })
})
