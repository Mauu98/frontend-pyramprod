import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'

export interface CurrentExchangeRate {
  currencyCode: string
  rate: number
  validFrom: string
}

export const CURRENT_EXCHANGE_RATES_KEY = ['exchange-rates', 'current']

/** Today's ARS-per-unit rate for every currency with one loaded (ARS itself is always 1). */
export function useCurrentExchangeRates() {
  return useQuery({
    queryKey: CURRENT_EXCHANGE_RATES_KEY,
    queryFn: () => apiClient.get<CurrentExchangeRate[]>('/exchange-rates/current').then(r => r.data),
  })
}
