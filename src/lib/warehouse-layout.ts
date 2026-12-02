import type { WarehouseLevel } from '@/services/catalog.service'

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
