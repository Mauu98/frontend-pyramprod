import { createRouter, createRoute, createRootRoute, redirect } from '@tanstack/react-router'
import { AppLayout } from '@/layouts/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { BuscadorPage } from '@/pages/catalog/BuscadorPage'
import { CodificacionPage } from '@/pages/catalog/CodificacionPage'
import { ItemFichaPage, type ItemSheetOrigin } from '@/pages/catalog/ItemFichaPage'
import { MedidasPage } from '@/pages/catalog/MedidasPage'
import { FormulasPage } from '@/pages/catalog/FormulasPage'
import { LayoutPlantaPage } from '@/pages/catalog/LayoutPlantaPage'
import { StockPage } from '@/pages/stock/StockPage'
import { ProductionPage } from '@/pages/production/ProductionPage'
import { PurchasingPage } from '@/pages/purchasing/PurchasingPage'
import { SalesPage } from '@/pages/sales/SalesPage'
import { useAuthStore } from '@/stores/auth.store'

const rootRoute = createRootRoute()

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
})

const appRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/app',
  component: AppLayout,
  beforeLoad: () => {
    if (!useAuthStore.getState().isAuthenticated()) {
      throw redirect({ to: '/login' })
    }
  },
})

const catalogRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/catalog',
  component: CodificacionPage,
})

const buscadorRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/buscador',
  component: BuscadorPage,
})

const measuresRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/measures',
  component: MedidasPage,
})

const layoutRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/layout',
  component: LayoutPlantaPage,
})

const formulasRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/formulas',
  validateSearch: (search: Record<string, unknown>): { itemId?: number } => {
    const id = Number(search.itemId)
    return Number.isInteger(id) && id > 0 ? { itemId: id } : {}
  },
  component: FormulasPage,
})

const itemDetailRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/catalog/items/$itemId',
  // Where the sheet was opened from, so its back arrow returns there instead of always to Codificación.
  validateSearch: (search: Record<string, unknown>): { from?: ItemSheetOrigin } =>
    search.from === 'buscador' || search.from === 'formulas' ? { from: search.from } : {},
  component: () => {
    const { itemId } = itemDetailRoute.useParams()
    const { from } = itemDetailRoute.useSearch()
    return <ItemFichaPage itemId={Number(itemId)} from={from} />
  },
})

const stockRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/stock',
  component: StockPage,
})

const productionRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/production',
  component: ProductionPage,
})

const purchasingRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/purchasing',
  validateSearch: (search: Record<string, unknown>): { itemId?: number } => {
    const id = Number(search.itemId)
    return Number.isInteger(id) && id > 0 ? { itemId: id } : {}
  },
  component: PurchasingPage,
})

const salesRoute = createRoute({
  getParentRoute: () => appRoute,
  path: '/sales',
  component: SalesPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  beforeLoad: () => {
    throw redirect({ to: useAuthStore.getState().isAuthenticated() ? '/app/catalog' : '/login' })
  },
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  appRoute.addChildren([catalogRoute, buscadorRoute, itemDetailRoute, measuresRoute, layoutRoute, formulasRoute, stockRoute, productionRoute, purchasingRoute, salesRoute]),
])

export const router = createRouter({ routeTree })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
