import { useQuery } from '@tanstack/react-query'
import { warehouseLayoutService } from '@/services/catalog.service'

export const WAREHOUSE_LAYOUT_KEY = ['warehouse-layout']

export function useWarehouseLayout() {
  return useQuery({ queryKey: WAREHOUSE_LAYOUT_KEY, queryFn: warehouseLayoutService.getValues })
}
