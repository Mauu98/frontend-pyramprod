import { describe, expect, it } from 'vitest'
import {
  centeredPlacement, defaultPlacement, frameRect, imageRect, isPlacementValid, pageSize, rectsOverlap, titleBlockRect, unsavedFieldsMessage,
} from './item-pdf'

describe('item-pdf geometry', () => {
  it('has A4 page sizes per orientation', () => {
    expect(pageSize('PORTRAIT')).toEqual({ width: 210, height: 297 })
    expect(pageSize('LANDSCAPE')).toEqual({ width: 297, height: 210 })
  })

  it('defaults to scale 80 in portrait only when the title block is on', () => {
    expect(defaultPlacement('PORTRAIT', true)).toEqual({ centerX: 107, centerY: 143, scalePercent: 80 })
    expect(defaultPlacement('PORTRAIT', false).scalePercent).toBe(100)
    expect(defaultPlacement('LANDSCAPE', true)).toEqual({ centerX: 148, centerY: 105, scalePercent: 100 })
  })

  it('centres on the page keeping the scale', () => {
    expect(centeredPlacement('LANDSCAPE', 60)).toEqual({ centerX: 148.5, centerY: 105, scalePercent: 60 })
  })

  it('frames match the PDF frames in top-left coordinates', () => {
    expect(frameRect('PORTRAIT')).toEqual({ x: 10, y: 5, width: 195, height: 287 })
    expect(frameRect('LANDSCAPE')).toEqual({ x: 5, y: 10, width: 287, height: 195 })
  })

  it('computes the image rect from centre, scale and aspect', () => {
    const rect = imageRect('PORTRAIT', { centerX: 107, centerY: 143, scalePercent: 80 }, 2)
    expect(rect.width).toBeCloseTo(154.4)
    expect(rect.height).toBeCloseTo(77.2)
    expect(rect.x).toBeCloseTo(107 - 77.2)
    expect(rect.y).toBeCloseTo(143 - 38.6)
    expect(imageRect('LANDSCAPE', { centerX: 148, centerY: 105, scalePercent: 100 }, 1).width).toBe(287)
  })

  it('places the title block at the page bottom and shifts it in landscape', () => {
    expect(titleBlockRect('PORTRAIT', false)).toEqual({ x: 35, y: 297 - 5 - 68, width: 170, height: 68 })
    expect(titleBlockRect('LANDSCAPE', true)).toEqual({ x: 122, y: 210 - 5 - 91, width: 170, height: 91 })
  })

  it('detects overlap but not touching edges', () => {
    const block = titleBlockRect('PORTRAIT', false)
    expect(rectsOverlap({ x: 40, y: 200, width: 50, height: 40 }, block)).toBe(true)
    expect(rectsOverlap({ x: 40, y: 100, width: 50, height: 40 }, block)).toBe(false)
    expect(rectsOverlap({ x: 40, y: 164, width: 50, height: 60 }, { x: 40, y: 224, width: 10, height: 10 })).toBe(false)
  })

  it('validates placements with the server rules', () => {
    expect(isPlacementValid('PORTRAIT', { centerX: 210, centerY: 297, scalePercent: 300 })).toBe(true)
    expect(isPlacementValid('PORTRAIT', { centerX: 211, centerY: 10, scalePercent: 100 })).toBe(false)
    expect(isPlacementValid('LANDSCAPE', { centerX: 10, centerY: 211, scalePercent: 100 })).toBe(false)
    expect(isPlacementValid('LANDSCAPE', { centerX: 10, centerY: 10, scalePercent: 32 })).toBe(false)
  })

  it('words the unsaved fields notice in singular and plural', () => {
    expect(unsavedFieldsMessage([])).toBeNull()
    expect(unsavedFieldsMessage(['Norma'])).toBe('Incluye 1 campo sin grabar: Norma')
    expect(unsavedFieldsMessage(['Dibujante', 'Norma'])).toBe('Incluye 2 campos sin grabar: Dibujante, Norma')
  })
})
