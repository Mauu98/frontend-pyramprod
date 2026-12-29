import type { SearchOrder } from '@/lib/item-search'

/** Buscador screen state kept for the browser tab, so coming back from an item's sheet restores the search. */
export interface BuscadorSession {
  text: string
  conditions: string[]
  order: SearchOrder
  selectedId: number | null
  location: string
}

const KEY = 'pyramprod:buscador'

export function readBuscadorSession(): BuscadorSession | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<BuscadorSession>
    const conditions = Array.isArray(value.conditions) ? value.conditions.filter((c): c is string => typeof c === 'string') : []
    return {
      text: typeof value.text === 'string' ? value.text : '',
      conditions,
      order: value.order === 'name' ? 'name' : 'code',
      selectedId: typeof value.selectedId === 'number' && Number.isInteger(value.selectedId) ? value.selectedId : null,
      location: typeof value.location === 'string' ? value.location : '',
    }
  } catch {
    return null
  }
}

export function writeBuscadorSession(session: BuscadorSession): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Storage full or blocked: the screen still works, it just won't restore.
  }
}
