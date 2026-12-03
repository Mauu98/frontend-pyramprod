/**
 * Legacy item currencies and their ISO 4217 counterpart used to look up exchange rates.
 * A future external rate source (e.g. BCRA) plugs in behind ExchangeRateProvider on the backend,
 * so this mapping stays the only place that knows how legacy names translate to ISO codes.
 */
export const LEGACY_CURRENCIES = ['ARS', 'USD', 'EUR', 'REAL', 'YEN', 'YUAN', 'OTRA'] as const

export type LegacyCurrency = (typeof LEGACY_CURRENCIES)[number]

/** ISO code for each legacy currency; null when no rate can ever be looked up (OTRA). */
const ISO_BY_LEGACY: Record<LegacyCurrency, string | null> = {
  ARS: 'ARS',
  USD: 'USD',
  EUR: 'EUR',
  REAL: 'BRL',
  YEN: 'JPY',
  YUAN: 'CNY',
  OTRA: null,
}

/** Returns the ISO code for a legacy currency name, or null when it has none. */
export function toIsoCurrency(legacy: string): string | null {
  return ISO_BY_LEGACY[legacy as LegacyCurrency] ?? null
}
