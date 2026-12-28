import { describe, expect, it } from 'vitest'
import { GENERATED_MAX, isGeneratedCode, levelOptions, parsePosition } from './warehouse-layout'
import type { WarehouseLayoutValue } from '@/services/catalog.service'

const value = (code: string, name: string | null, sortOrder: number, level: WarehouseLayoutValue['level'] = 'SECTION'): WarehouseLayoutValue =>
  ({ id: sortOrder, level, code, name, sortOrder })

describe('levelOptions', () => {
  it('offers S1..S100 with nothing loaded', () => {
    const options = levelOptions('SECTION', [])
    expect(options).toHaveLength(100)
    expect(options[0]).toEqual({ code: 'S1', label: 'S1' })
    expect(options[99]).toEqual({ code: 'S100', label: 'S100' })
  })

  it('decorates named codes and appends named codes above 100', () => {
    const options = levelOptions('SECTION', [
      value('S2', 'Pintura', 2),
      value('S150', 'Depósito 2', 150),
      value('Z3', 'Ignored', 3, 'SECTOR'),
    ])
    expect(options[1]).toEqual({ code: 'S2', label: 'S2 · Pintura' })
    expect(options).toHaveLength(101)
    expect(options[100]).toEqual({ code: 'S150', label: 'S150 · Depósito 2' })
  })

  it('offers 1000 numbers for shelf, row and column', () => {
    expect(levelOptions('SHELF', [])).toHaveLength(1000)
    expect(levelOptions('COLUMN', [])[999].code).toBe('C1000')
  })

  it('uses the prefix of each level', () => {
    expect(levelOptions('COLUMN', [])[6].code).toBe('C7')
  })
})

describe('parsePosition', () => {
  const ok = (text: string) => {
    const parsed = parsePosition(text, [])
    return parsed.ok ? parsed.position : `ERROR ${parsed.error}`
  }

  it('normalizes case, separators and order', () => {
    expect(ok('S1-Z2-E5-F3-C7')).toBe('S1-Z2-E5-F3-C7')
    expect(ok('s1 z2 e5 f3 c7')).toBe('S1-Z2-E5-F3-C7')
    expect(ok('S1Z2E5F3C7')).toBe('S1-Z2-E5-F3-C7')
    expect(ok(' c7, f3 / e5 . z2 - s1 ')).toBe('S1-Z2-E5-F3-C7')
    expect(ok('s 1 z 100 e1 f1 c1')).toBe('S1-Z100-E1-F1-C1')
  })

  it('rejects incomplete, repeated, out of range and foreign input', () => {
    expect(ok('')).toMatch(/^ERROR Escribí/)
    expect(ok('S1-Z2')).toMatch(/^ERROR Falta: Estantería \(E\), Fila \(F\), Columna \(C\)/)
    expect(ok('S1-S2-Z1-E1-F1-C1')).toMatch(/^ERROR Sección \(S\) está escrita dos veces/)
    expect(ok('S101-Z1-E1-F1-C1')).toMatch(/^ERROR S101 no existe: Sección va de S1 a S100/)
    expect(ok('S1-Z101-E1-F1-C1')).toMatch(/^ERROR Z101 no existe/)
    expect(ok('S1-Z1-E1001-F1-C1')).toMatch(/^ERROR E1001 no existe: Estantería va de E1 a E1000/)
    expect(ok('S1-Z1-E1-F1001-C1')).toMatch(/^ERROR F1001 no existe/)
    expect(ok('S1-Z1-E1-F1-C1001')).toMatch(/^ERROR C1001 no existe/)
    expect(ok('S0-Z1-E1-F1-C1')).toMatch(/^ERROR S0 no existe/)
    expect(ok('S01-Z1-E1-F1-C1')).toMatch(/^ERROR S01 no existe/)
    expect(ok('X1-S1-Z1-E1-F1-C1')).toMatch(/^ERROR "X1" no es un nivel/)
    expect(ok('S1-Z1-E1-F1-C1 deposito')).toMatch(/^ERROR Usá solo/)
  })

  it('accepts any in-range number without it being loaded', () => {
    expect(ok('S77 Z88 E999 F500 C321')).toBe('S77-Z88-E999-F500-C321')
    expect(ok('s100-z100-e1000-f1000-c1000')).toBe('S100-Z100-E1000-F1000-C1000')
  })

  it('accepts a named code above 100', () => {
    const parsed = parsePosition('S150-Z1-E1-F1-C1', [value('S150', 'Depósito 2', 150)])
    expect(parsed).toMatchObject({ ok: true, position: 'S150-Z1-E1-F1-C1' })
  })
})

describe('parsePosition stray words', () => {
  it('does not read the tail of a word as a level', () => {
    const parsed = parsePosition('seccion 1 z1 e1 f1 c1', [])
    expect(parsed).toMatchObject({ ok: false, error: expect.stringMatching(/^Usá solo/) })
  })
})

describe('isGeneratedCode and GENERATED_MAX', () => {
  it('has per-level maxima', () => {
    expect(GENERATED_MAX).toEqual({ SECTION: 100, SECTOR: 100, SHELF: 1000, ROW: 1000, COLUMN: 1000 })
  })

  it('checks prefix, leading zero and range', () => {
    expect(isGeneratedCode('SHELF', 'E1000')).toBe(true)
    expect(isGeneratedCode('SHELF', 'E1001')).toBe(false)
    expect(isGeneratedCode('SECTION', 'S101')).toBe(false)
    expect(isGeneratedCode('SECTION', 'S01')).toBe(false)
    expect(isGeneratedCode('SECTION', 'E1')).toBe(false)
  })
})
