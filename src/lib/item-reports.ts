import { isPurchaseSegment } from '@/lib/item-search'

/** Where a report opens: the item's where-used recipes, its change history or its purchase quotations. */
export type ReportTarget = 'destinos' | 'changes' | 'quotations'

export interface ReportOption {
  label: string
  /** Screen that shows the report, or null while v2 has no module for it. */
  target: ReportTarget | null
}

export const UNAVAILABLE_SUFFIX = ' (no disponible todavía)'

export const DEFAULT_REPORT = 'Recetas destino'

/** The fourteen item reports, in display order. */
export const REPORT_OPTIONS: ReportOption[] = [
  { label: 'Recetas destino', target: 'destinos' },
  { label: 'Notas de venta', target: null },
  { label: 'Lanzamientos a producción', target: null },
  { label: 'Cotizaciones', target: 'quotations' },
  { label: 'Órdenes de compra', target: null },
  { label: 'Órdenes de trabajo', target: null },
  { label: 'Pendiente facturar', target: null },
  { label: 'Pendiente remitir', target: null },
  { label: 'Pendiente entregar', target: null },
  { label: 'Variables de stock', target: null },
  { label: 'Constantes de stock', target: null },
  { label: 'Historial de cambios', target: 'changes' },
  { label: 'Reportes de calidad', target: null },
  { label: 'Reportes de retrabajo', target: null },
]

export type ReportAction =
  | { kind: 'open'; target: ReportTarget }
  | { kind: 'message'; title: string; message: string }

/**
 * Decides what "Ver" does: purchase items (segments 1, 2, 3 and 6) always open their quotations,
 * the quotations report on any other item explains that it has none, and the rest open their own screen.
 */
export function resolveReport(label: string, code: string): ReportAction {
  if (isPurchaseSegment(code)) return { kind: 'open', target: 'quotations' }
  if (label === 'Cotizaciones') {
    return { kind: 'message', title: 'Cotizaciones', message: `${code} no es un artículo de compra y no tiene cotizaciones.` }
  }
  const option = REPORT_OPTIONS.find(o => o.label === label)
  if (!option?.target) {
    return { kind: 'message', title: label, message: 'Este informe todavía no está disponible.' }
  }
  return { kind: 'open', target: option.target }
}
