import type { ItemDetail } from '@/types/api.types'

/** es-AR number formatting; null when there is no value. */
export function formatNumber(n: number | null | undefined, min: number, max: number) {
  if (n == null) return null
  return n.toLocaleString('es-AR', { minimumFractionDigits: min, maximumFractionDigits: max })
}

export function weightLabel(item: ItemDetail) {
  return item.weight != null ? `${formatNumber(item.weight, 2, 4)} Kg` : null
}

/**
 * "1 <purchase unit> = N <consumption unit>"; just "Factor N" when a unit is missing,
 * so the factor stays visible. Null only when there is no factor.
 */
export function unitRelationLabel(item: ItemDetail) {
  if (item.unitConversionFactor == null) return null
  const factor = formatNumber(item.unitConversionFactor, 0, 4)
  return item.unitPurchase && item.unitConsumption
    ? `1 ${item.unitPurchase} = ${factor} ${item.unitConsumption}`
    : `Factor ${factor}`
}
