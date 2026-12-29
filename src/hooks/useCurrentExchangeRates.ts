import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/lib/api-client'

export type ExchangeRateSource = 'MANUAL' | 'BCRA'

export interface CurrentExchangeRate {
  currencyCode: string
  rate: number
  validFrom: string
  /** Null for the synthetic ARS entry. */
  source: ExchangeRateSource | null
}

export interface ExchangeRateRefresh {
  publishedOn: string | null
  inserted: number
  updated: number
  rates: CurrentExchangeRate[]
}

export const CURRENT_EXCHANGE_RATES_KEY = ['exchange-rates', 'current']

/** Today's ARS-per-unit rate for every currency with one loaded (ARS itself is always 1). */
export function useCurrentExchangeRates() {
  return useQuery({
    queryKey: CURRENT_EXCHANGE_RATES_KEY,
    queryFn: () => apiClient.get<CurrentExchangeRate[]>('/exchange-rates/current').then(r => r.data),
  })
}

/** Asks the backend to pull the latest BCRA rates now and refreshes every exchange-rate query. */
export function useRefreshExchangeRates() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => apiClient.post<ExchangeRateRefresh>('/exchange-rates/refresh').then(r => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['exchange-rates'] }),
  })
}
