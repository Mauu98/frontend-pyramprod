import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { cn } from '@/lib/utils'
import { translateApiError } from '@/lib/api-error'
import { ErrorBanner } from '@/components/ui/form-field'
import { catalogService } from '@/services/catalog.service'
import { useCurrentExchangeRates } from '@/hooks/useCurrentExchangeRates'
import { LEGACY_CURRENCIES, toIsoCurrency } from '@/lib/exchange-currency'
import { formatNumber } from '@/lib/item-units'
import { RefreshRatesButton, formatRateStamp } from '@/components/exchange/RefreshRatesButton'
import type { ItemDetail } from '@/types/api.types'

interface Draft {
  salePrice: string
  salePriceDate: string | null
  costPrice: string
  costPriceDate: string | null
  currency: string
  exchangeRate: string
  daysLeadTime: string
}

type DateKey = 'salePriceDate' | 'costPriceDate'
type PriceKey = 'salePrice' | 'costPrice'
type FieldErrors = Partial<Record<'salePrice' | 'costPrice' | 'exchangeRate' | 'daysLeadTime', string>>

const SAVED_TOAST_MS = 3000
const LOCAL_CURRENCY = 'ARS'
const PRICE_PATTERN = /^\d{1,8}(\.\d{1,2})?$/
const RATE_PATTERN = /^\d{1,6}(\.\d{1,4})?$/
const DAYS_PATTERN = /^\d+$/
const MSG_NUMBER = 'Ingresá un número mayor o igual a 0.'
const MSG_DAYS = 'Ingresá una cantidad de días entera.'
const MSG_PRICE_SIZE = 'Máximo 8 enteros y 2 decimales.'
const MSG_RATE_SIZE = 'Máximo 6 enteros y 4 decimales.'

const BUTTON = 'rounded-lg border border-[#D3D8D0] bg-white px-3.5 py-1.5 text-[13px] font-semibold text-[#2F3833] hover:bg-[#EEF0EB] disabled:cursor-not-allowed disabled:opacity-45'
const LINK_BUTTON = 'px-0.5 py-1 text-[12px] font-semibold text-[#2C6B2F] hover:underline'
const INPUT = 'w-full max-w-[150px] rounded-lg border bg-white px-2.5 py-1.5 text-[14px] tabular-nums text-[#2F3833] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2C6B2F]'
const INPUT_OK = 'border-[#D3D8D0]'
const INPUT_BAD = 'border-[#B42318] bg-[#FEF3F2]'

function savedDraft(item: ItemDetail): Draft {
  return {
    salePrice: String(item.salePrice ?? 0),
    salePriceDate: item.salePriceDate,
    costPrice: String(item.costPrice ?? 0),
    costPriceDate: item.costPriceDate,
    currency: item.currency || LOCAL_CURRENCY,
    exchangeRate: item.exchangeRate != null ? String(item.exchangeRate) : '',
    daysLeadTime: String(item.daysLeadTime ?? 0),
  }
}

/**
 * Accepts a comma as decimal separator and returns a dot-separated string.
 * When a comma is present, dots are thousands separators ("1.250,50" -> "1250.50").
 */
function normalizeNumber(raw: string) {
  const value = raw.trim()
  return value.includes(',') ? value.replace(/\./g, '').replace(',', '.') : value
}

function sameNumber(a: string, b: string) {
  const left = normalizeNumber(a)
  const right = normalizeNumber(b)
  if (left === '' || right === '') return left === right
  return Number(left) === Number(right)
}

function validate(draft: Draft): FieldErrors {
  const errors: FieldErrors = {}
  const checkPrice = (key: PriceKey) => {
    const value = normalizeNumber(draft[key])
    if (value === '' || Number.isNaN(Number(value)) || Number(value) < 0) errors[key] = MSG_NUMBER
    else if (!PRICE_PATTERN.test(value)) errors[key] = MSG_PRICE_SIZE
  }
  checkPrice('salePrice')
  checkPrice('costPrice')
  const rate = normalizeNumber(draft.exchangeRate)
  if (rate !== '') {
    if (Number.isNaN(Number(rate)) || Number(rate) < 0) errors.exchangeRate = MSG_NUMBER
    else if (!RATE_PATTERN.test(rate)) errors.exchangeRate = MSG_RATE_SIZE
  }
  if (!DAYS_PATTERN.test(draft.daysLeadTime.trim())) errors.daysLeadTime = MSG_DAYS
  return errors
}

function sameDraft(a: Draft, b: Draft) {
  return sameNumber(a.salePrice, b.salePrice) && a.salePriceDate === b.salePriceDate
    && sameNumber(a.costPrice, b.costPrice) && a.costPriceDate === b.costPriceDate
    && a.currency === b.currency && sameNumber(a.exchangeRate, b.exchangeRate)
    && sameNumber(a.daysLeadTime, b.daysLeadTime)
}

/** Local calendar date as yyyy-mm-dd (never UTC, so late-evening saves keep today's date). */
function todayLocalIso() {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

function formatDate(iso: string | null) {
  return iso ? iso.split('-').reverse().join('/') : null
}

function CardShell({ children, footer, toast, className }: {
  className?: string
  children: React.ReactNode
  footer?: React.ReactNode
  toast?: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col rounded-xl border border-[#D3D8D0] bg-white', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-[#E4E8E2] px-6 py-4">
        <h3 className="text-[12px] font-semibold text-[#2F3833]">Datos comerciales</h3>
        {toast}
      </div>
      <div className="flex flex-1 flex-col px-6 pb-5 pt-2">{children}</div>
      {footer}
    </div>
  )
}

function SubTitle({ children }: { children: React.ReactNode }) {
  return <p className="mb-1 mt-4 text-[12px] font-semibold text-[#2F3833]">{children}</p>
}

function Row({ label, htmlFor, changed, action, below, children }: {
  label: string
  htmlFor?: string
  changed?: boolean
  action?: React.ReactNode
  below?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="grid min-h-[52px] grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-b border-[#E4E8E2] py-2 last:border-0 sm:grid-cols-[104px_minmax(0,1fr)_auto]">
      <label htmlFor={htmlFor} className={cn('col-span-2 text-[13px] sm:col-span-1', changed ? 'font-semibold text-amber-700' : 'text-[#646D67]')}>
        {label}
      </label>
      <div className="min-w-0">{children}</div>
      <div>{action}</div>
      {below && <div className="col-span-2 sm:col-start-2">{below}</div>}
    </div>
  )
}

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-[12px] text-[#B42318]">{message}</p> : null
}

/** Commercial card of the item sheet: prices, currency, exchange rate and lead time, saved together. */
export function ItemCommercialCard({ item, className }: { item: ItemDetail; className?: string }) {
  const qc = useQueryClient()
  const saved = savedDraft(item)
  // null means "no local edits": the draft is then the server copy, so it never goes stale.
  const [edited, setEdited] = useState<Draft | null>(null)
  const draft = edited ?? saved
  const [editingDate, setEditingDate] = useState<DateKey | null>(null)
  const [justSaved, setJustSaved] = useState(false)
  const { data: rates, isLoading: ratesLoading } = useCurrentExchangeRates()

  useEffect(() => {
    if (!justSaved) return
    const timer = setTimeout(() => setJustSaved(false), SAVED_TOAST_MS)
    return () => clearTimeout(timer)
  }, [justSaved])

  const save = useMutation({
    mutationFn: () => catalogService.updateItemCommercial(item.id, {
      salePrice: Number(normalizeNumber(draft.salePrice)),
      salePriceDate: draft.salePriceDate,
      costPrice: Number(normalizeNumber(draft.costPrice)),
      costPriceDate: draft.costPriceDate,
      currency: draft.currency,
      exchangeRate: draft.exchangeRate.trim() === '' ? null : Number(normalizeNumber(draft.exchangeRate)),
      daysLeadTime: Number(draft.daysLeadTime.trim()),
    }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['item-detail', item.id] })
      qc.invalidateQueries({ queryKey: ['item-changes', item.id] })
      setEdited(null)
      setEditingDate(null)
      setJustSaved(true)
    },
  })

  const errors = validate(draft)
  const invalid = Object.keys(errors).length > 0
  const dirty = !sameDraft(draft, saved)
  const today = todayLocalIso()

  const update = (patch: Partial<Draft>) => {
    setEdited({ ...draft, ...patch })
    setJustSaved(false)
  }

  const iso = toIsoCurrency(draft.currency)
  const rateRow = iso ? rates?.find(r => r.currencyCode === iso) : undefined
  const rawRate = draft.currency === LOCAL_CURRENCY ? 1 : rateRow?.rate
  // exchange_rates keeps 6 decimals but the item column keeps 4, so round before offering it.
  const dayRate = rawRate != null ? Math.round(Number(rawRate) * 10_000) / 10_000 : undefined
  const currencies = LEGACY_CURRENCIES.some(c => c === draft.currency)
    ? [...LEGACY_CURRENCIES] as string[]
    : [...LEGACY_CURRENCIES, draft.currency]

  let rateHint: ReactNode = null
  if (draft.currency === LOCAL_CURRENCY) rateHint = 'Moneda local: la cotización es 1.'
  else if (rateRow) rateHint = <>Cotización vigente: <span className="whitespace-nowrap">{formatRateStamp(rateRow)}</span>.</>
  else if (!ratesLoading) rateHint = `No hay cotización cargada para ${draft.currency}.`
  const rateAlreadyUsed = dayRate != null && sameNumber(draft.exchangeRate, String(dayRate))

  // Reference conversion to pesos: the rate typed on the item wins, else today's rate.
  const typedRate = Number(normalizeNumber(draft.exchangeRate))
  const hasTypedRate = draft.exchangeRate.trim() !== '' && Number.isFinite(typedRate) && typedRate > 0
  const referenceRate = hasTypedRate ? typedRate : dayRate
  const referenceSource = hasTypedRate ? 'tipo de cambio del artículo' : 'cotización vigente'
  const pesoReference = (key: PriceKey) => {
    if (draft.currency === LOCAL_CURRENCY || referenceRate == null || errors[key]) return null
    const price = Number(normalizeNumber(draft[key]))
    if (!Number.isFinite(price) || price <= 0) return null
    return (
      <p className="text-[12px] tabular-nums text-[#4B5550]">
        <span className="whitespace-nowrap">≈ {formatNumber(price * referenceRate, 2, 2)} ARS</span>, como referencia ({referenceSource})
      </p>
    )
  }

  const priceRow = (key: PriceKey, label: string) => (
    <Row label={label} htmlFor={key} changed={!sameNumber(draft[key], saved[key])}
      below={errors[key] ? <FieldError message={errors[key]} /> : pesoReference(key)}>
      <div className="flex items-center gap-1.5">
        <input id={key} inputMode="decimal" value={draft[key]}
          aria-invalid={errors[key] ? true : undefined}
          onChange={e => update({ [key]: e.target.value })}
          className={cn(INPUT, errors[key] ? INPUT_BAD : INPUT_OK)} />
        <span className="min-w-[34px] text-[13px] font-semibold text-[#4B5550]">{draft.currency}</span>
      </div>
    </Row>
  )

  const dateRow = (key: DateKey, label: string, priceKey: PriceKey) => {
    const editing = editingDate === key
    const suggest = !sameNumber(draft[priceKey], saved[priceKey]) && draft[key] !== today && !editing
    return (
      <Row label={label} htmlFor={editing ? key : undefined} changed={draft[key] !== saved[key]}
        action={editing
          ? <button type="button" onClick={() => setEditingDate(null)} className={BUTTON}>Listo</button>
          : <button type="button" onClick={() => setEditingDate(key)} className={BUTTON}>Cambiar</button>}
        below={suggest && (
          <p className="text-[12px] text-[#4B5550]">
            Cambiaste el precio.{' '}
            <button type="button" onClick={() => update({ [key]: today })} className={LINK_BUTTON}>Poner fecha de hoy</button>
          </p>
        )}>
        {editing ? (
          <input id={key} type="date" value={draft[key] ?? ''} aria-label={label} autoFocus
            onChange={e => update({ [key]: e.target.value || null })}
            className={cn(INPUT, INPUT_OK, 'max-w-[170px]')} />
        ) : (
          <span className={cn('text-[14px] tabular-nums', draft[key] ? 'font-medium text-[#2F3833]' : 'text-[#646D67]')}>
            {formatDate(draft[key]) ?? 'Sin fecha'}
          </span>
        )}
      </Row>
    )
  }

  const footer = dirty && (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-xl border-t border-[#E4E8E2] bg-[#FFFAEB] px-6 py-3">
      <span className="text-[13px] font-medium text-[#B54708]">Hay cambios sin guardar</span>
      <div className="flex gap-2">
        <button type="button" onClick={() => { setEdited(null); setEditingDate(null); save.reset() }} className={BUTTON}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => save.mutate()}
          disabled={save.isPending || invalid}
          className="rounded-lg bg-[#2C6B2F] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#24582A] disabled:opacity-50"
        >
          {save.isPending ? 'Guardando...' : 'Guardar datos comerciales'}
        </button>
      </div>
    </div>
  )

  return (
    <CardShell
      className={className}
      footer={footer}
      toast={justSaved && <span className="text-[13px] font-semibold text-[#2C6B2F]">Datos comerciales guardados</span>}
    >
      <div className="grid gap-x-8 xl:grid-cols-2">
        <div>
          <SubTitle>Precios</SubTitle>
          {priceRow('salePrice', '$ Venta')}
          {dateRow('salePriceDate', 'Fecha $ venta', 'salePrice')}
          {priceRow('costPrice', '$ Costo')}
          {dateRow('costPriceDate', 'Fecha $ costo', 'costPrice')}
        </div>
        <div>
          <SubTitle>Moneda y compra</SubTitle>
      <Row label="Moneda" htmlFor="currency" changed={draft.currency !== saved.currency}>
        <select id="currency" value={draft.currency} onChange={e => update({ currency: e.target.value })}
          className={cn(INPUT, INPUT_OK)}>
          {currencies.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </Row>
      <Row label="Tipo de cambio" htmlFor="exchangeRate" changed={!sameNumber(draft.exchangeRate, saved.exchangeRate)}
        below={errors.exchangeRate
          ? <FieldError message={errors.exchangeRate} />
          : rateHint && (
            <p className="text-[12px] text-[#4B5550]">
              {rateHint}{' '}
              {dayRate != null && !rateAlreadyUsed && (
                <button type="button" onClick={() => update({ exchangeRate: String(dayRate) })} className={LINK_BUTTON}>
                  Usar esta cotización
                </button>
              )}
              {draft.currency !== LOCAL_CURRENCY && <RefreshRatesButton />}
            </p>
          )}>
        <div className="flex items-center gap-1.5">
          <input id="exchangeRate" inputMode="decimal" value={draft.exchangeRate}
            aria-invalid={errors.exchangeRate ? true : undefined}
            onChange={e => update({ exchangeRate: e.target.value })}
            className={cn(INPUT, errors.exchangeRate ? INPUT_BAD : INPUT_OK)} />
          <span className="min-w-[34px] text-[13px] font-semibold text-[#4B5550]">{LOCAL_CURRENCY}</span>
        </div>
      </Row>
      <Row label="Días aprov." htmlFor="daysLeadTime" changed={!sameNumber(draft.daysLeadTime, saved.daysLeadTime)}
        below={<FieldError message={errors.daysLeadTime} />}>
        <div className="flex items-center gap-1.5">
          <input id="daysLeadTime" inputMode="numeric" value={draft.daysLeadTime}
            aria-invalid={errors.daysLeadTime ? true : undefined}
            onChange={e => update({ daysLeadTime: e.target.value })}
            className={cn(INPUT, errors.daysLeadTime ? INPUT_BAD : INPUT_OK)} />
          <span className="min-w-[34px] text-[13px] font-semibold text-[#4B5550]">días</span>
        </div>
      </Row>
        </div>
      </div>

      <p className="mt-auto flex flex-wrap gap-x-8 gap-y-1 pt-4 text-[13px] text-[#646D67]">
        <span>Margen factura <b className="ml-1.5 font-medium text-[#2F3833]">{item.invoiceSaleMargin != null ? `${formatNumber(item.invoiceSaleMargin, 2, 2)} %` : '—'}</b></span>
        <span>Margen stock <b className="ml-1.5 font-medium text-[#2F3833]">{item.invoiceStockMargin != null ? `${formatNumber(item.invoiceStockMargin, 2, 2)} %` : '—'}</b></span>
      </p>

      {save.isError && <div className="mt-3"><ErrorBanner message={translateApiError(save.error, 'fallback.saveCommercial')} /></div>}
    </CardShell>
  )
}
