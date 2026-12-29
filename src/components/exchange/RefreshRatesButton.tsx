import { translateApiError } from '@/lib/api-error'
import { cn } from '@/lib/utils'
import { useToast } from '@/components/ui/use-toast'
import { useRefreshExchangeRates, type CurrentExchangeRate } from '@/hooks/useCurrentExchangeRates'
import { formatNumber } from '@/lib/item-units'

const SOURCE_LABEL = { BCRA: 'BCRA', MANUAL: 'Manual' } as const

/** Short day/month of an ISO date, e.g. 2026-12-28 -> 28/12. */
function shortDate(iso: string): string {
  const [, month, day] = iso.split('-')
  return `${day}/${month}`
}

/** "1 USD = 1.629,9718 ARS · BCRA 28/12": what one unit is worth in pesos, where it comes from and which day it was published. */
export function formatRateStamp(rate: CurrentExchangeRate): string {
  const source = rate.source ? `${SOURCE_LABEL[rate.source]} ` : ''
  return `1 ${rate.currencyCode} = ${formatNumber(rate.rate, 2, 6)} ARS · ${source}${shortDate(rate.validFrom)}`
}

const BUTTON = 'px-0.5 py-1 text-[12px] font-semibold text-[#2C6B2F] hover:underline disabled:cursor-wait disabled:opacity-60'

/** Link-style button that pulls the latest official rates and reports the result in a toast. */
export function RefreshRatesButton({ className }: { className?: string }) {
  const { toast } = useToast()
  const refresh = useRefreshExchangeRates()

  const run = () => refresh.mutate(undefined, {
    onSuccess: result => toast(result.inserted + result.updated > 0
      ? 'Cotizaciones actualizadas desde el Banco Central'
      : 'Las cotizaciones ya estaban al día'),
    onError: err => toast(translateApiError(err), { variant: 'error' }),
  })

  return (
    <button type="button" onClick={run} disabled={refresh.isPending} className={cn(BUTTON, className)}>
      {refresh.isPending ? 'Consultando…' : 'Refrescar cotización'}
    </button>
  )
}
