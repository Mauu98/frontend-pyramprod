import { describe, expect, it } from 'vitest'
import { REPORT_OPTIONS, resolveReport } from './item-reports'

describe('resolveReport', () => {
  it('lists the fourteen reports', () => {
    expect(REPORT_OPTIONS).toHaveLength(14)
  })

  it('opens the quotations of purchase items whatever the report', () => {
    for (const segment of ['1', '2', '3', '6']) {
      expect(resolveReport('Recetas destino', `${segment}002001001`)).toEqual({ kind: 'open', target: 'quotations' })
    }
  })

  it('explains that a non-purchase item has no quotations', () => {
    const action = resolveReport('Cotizaciones', '4002001007')
    expect(action).toMatchObject({ kind: 'message', title: 'Cotizaciones' })
    expect(action.kind === 'message' && action.message).toContain('4002001007')
  })

  it('opens where-used and change history on non-purchase items', () => {
    expect(resolveReport('Recetas destino', '4002001007')).toEqual({ kind: 'open', target: 'destinos' })
    expect(resolveReport('Historial de cambios', '8001001001')).toEqual({ kind: 'open', target: 'changes' })
  })

  it('reports reports without a v2 module as unavailable', () => {
    expect(resolveReport('Notas de venta', '4002001007')).toMatchObject({ kind: 'message' })
  })
})
