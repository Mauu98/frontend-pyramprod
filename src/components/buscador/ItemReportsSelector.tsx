import { useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { HelpTip } from '@/components/ui/HelpTip'
import { DEFAULT_REPORT, REPORT_OPTIONS, UNAVAILABLE_SUFFIX, resolveReport, type ReportTarget } from '@/lib/item-reports'
import type { ItemSearchEntry } from '@/lib/item-search'

const REPORTS_HELP = 'Elegí el informe y tocá “Ver” para abrirlo filtrado por el artículo seleccionado. En los artículos de compra (segmentos 1, 2, 3 y 6) se abren sus cotizaciones.'

/** "Informes": picks one of the item reports and opens the v2 screen that shows it for the selected item. */
export function ItemReportsSelector({ item }: { item: ItemSearchEntry | null }) {
  const navigate = useNavigate()
  const [report, setReport] = useState(DEFAULT_REPORT)
  const [message, setMessage] = useState<{ title: string; text: string } | null>(null)

  const go = (target: ReportTarget, id: number) => {
    if (target === 'destinos') void navigate({ to: '/app/formulas', search: { itemId: id } })
    else if (target === 'quotations') void navigate({ to: '/app/purchasing', search: { itemId: id } })
    else void navigate({ to: '/app/catalog/items/$itemId', params: { itemId: String(id) }, search: { from: 'buscador' }, hash: 'historial' })
  }

  const view = () => {
    if (!item) { setMessage({ title: 'Informes', text: 'Elegí un artículo de la lista primero.' }); return }
    const action = resolveReport(report, item.fullCode)
    if (action.kind === 'open') go(action.target, item.id)
    else setMessage({ title: action.title, text: action.message })
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-0.5">
        <label htmlFor="buscador-reports" className="text-[12px] font-semibold text-[#4B5550]">Informes</label>
        <HelpTip text={REPORTS_HELP} label="Ayuda: informes" placement="above" />
      </div>
      <div className="flex gap-2">
        <select
          id="buscador-reports"
          value={report}
          onChange={e => setReport(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-lg border border-[#D3D8D0] bg-white px-2.5 text-[14px] text-[#141A15]"
        >
          {REPORT_OPTIONS.map(o => (
            <option key={o.label} value={o.label} disabled={o.target === null}>
              {o.label}{o.target === null ? UNAVAILABLE_SUFFIX : ''}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={view}
          className="h-10 rounded-lg border border-[#D3D8D0] bg-white px-4 text-[13px] font-semibold text-[#2F3833] transition hover:bg-[#F6F7F4]"
        >
          Ver
        </button>
      </div>
      <AlertDialog
        open={message !== null}
        variant="info"
        title={message?.title ?? ''}
        description={message?.text}
        acknowledgeLabel="Aceptar"
        onCancel={() => setMessage(null)}
      />
    </div>
  )
}
