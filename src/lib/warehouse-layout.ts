import type { WarehouseLayoutValue, WarehouseLevel } from '@/services/catalog.service'

export interface LayoutLevelInfo {
  level: WarehouseLevel
  label: string
  prefix: string
}

/** The five independent levels, in the order they appear in a location string (S-Z-E-F-C). */
export const LAYOUT_LEVELS: LayoutLevelInfo[] = [
  { level: 'SECTION', label: 'Sección', prefix: 'S' },
  { level: 'SECTOR', label: 'Sector', prefix: 'Z' },
  { level: 'SHELF', label: 'Estantería', prefix: 'E' },
  { level: 'ROW', label: 'Fila', prefix: 'F' },
  { level: 'COLUMN', label: 'Columna', prefix: 'C' },
]

/** Numbers every level offers without loading anything (1..100), as the original combos did. */
export const GENERATED_MAX = 100

export interface LevelOption {
  code: string
  label: string
}

/**
 * Options of one level: the generated codes 1..100 plus any named code above 100.
 * A loaded name only decorates its code ("S1 · Pintura"); it is never required.
 */
export function levelOptions(level: WarehouseLevel, values: WarehouseLayoutValue[]): LevelOption[] {
  const info = LAYOUT_LEVELS.find(l => l.level === level)
  if (!info) throw new Error(`Unknown warehouse level ${level}`)
  const loaded = values.filter(v => v.level === level)
  const names = new Map(loaded.map(v => [v.code, v.name]))
  const label = (code: string) => {
    const name = names.get(code)
    return name ? `${code} · ${name}` : code
  }
  const generated = Array.from({ length: GENERATED_MAX }, (_, i) => `${info.prefix}${i + 1}`)
  const generatedSet = new Set(generated)
  const extra = loaded
    .filter(v => !generatedSet.has(v.code))
    .sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
    .map(v => v.code)
  return [...generated, ...extra].map(code => ({ code, label: label(code) }))
}

export type ParsedPosition =
  | { ok: true; codes: Record<WarehouseLevel, string>; position: string }
  | { ok: false; error: string }

// The lookbehind keeps a word such as "seccion 1" from being read as the token "n 1".
const TOKEN = /(?<![a-z])([a-z])\s*(\d+)/gi
const SEPARATORS = /^[\s\-.,/]*$/

/**
 * Reads a typed position such as "s1 z2 e5 f3 c7", "S1-Z2-E5-F3-C7" or "S1Z2E5F3C7" (any order) and
 * returns it in the stored form S#-Z#-E#-F#-C#. Every code must be one the combos offer.
 */
export function parsePosition(text: string, values: WarehouseLayoutValue[]): ParsedPosition {
  if (text.trim() === '') return { ok: false, error: 'Escribí una posición, por ejemplo S1-Z2-E5-F3-C7.' }
  const found = new Map<string, string>()
  let rest = text
  for (const match of text.matchAll(TOKEN)) {
    const prefix = match[1].toUpperCase()
    const info = LAYOUT_LEVELS.find(l => l.prefix === prefix)
    if (!info) return { ok: false, error: `"${match[0]}" no es un nivel válido: usá S, Z, E, F y C.` }
    if (found.has(prefix)) return { ok: false, error: `${info.label} (${prefix}) está escrita dos veces.` }
    found.set(prefix, `${prefix}${match[2]}`)
    rest = rest.replace(match[0], ' ')
  }
  if (!SEPARATORS.test(rest)) return { ok: false, error: 'Usá solo letras de nivel, números y guiones o espacios.' }
  const missing = LAYOUT_LEVELS.filter(l => !found.has(l.prefix))
  if (missing.length > 0) return { ok: false, error: `Falta: ${missing.map(l => `${l.label} (${l.prefix})`).join(', ')}.` }
  const codes = {} as Record<WarehouseLevel, string>
  for (const info of LAYOUT_LEVELS) {
    const code = found.get(info.prefix)!
    if (!levelOptions(info.level, values).some(o => o.code === code)) {
      return { ok: false, error: `${code} no existe: ${info.label} va de ${info.prefix}1 a ${info.prefix}${GENERATED_MAX}.` }
    }
    codes[info.level] = code
  }
  return { ok: true, codes, position: LAYOUT_LEVELS.map(l => codes[l.level]).join('-') }
}
