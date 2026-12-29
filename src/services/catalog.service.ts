import { apiClient } from '@/lib/api-client'
import { fileNameFromDisposition, unwrapBlobError } from '@/lib/file-download'
import type { Segment, Family, ItemClass, ItemDetail, ItemSummary, ItemDocument, ItemDocumentType, ItemChange, ItemChangePage, ItemTitleBlock, ItemPdfLayout, ItemPdfRequest } from '@/types/api.types'

export interface ItemsFilter {
  search?: string
  segmentId?: number
  familyId?: number
  typeId?: number
  active?: boolean
  page?: number
  size?: number
}

export interface Measure {
  id: number
  code: string
  name: string
  symbol: string | null
}

/** Company unit equivalency: 1 fromUnit = factor toUnit. */
export interface MeasureEquivalency {
  id: number
  fromUnit: string
  toUnit: string
  factor: number
}

export type WarehouseLevel = 'SECTION' | 'SECTOR' | 'SHELF' | 'ROW' | 'COLUMN'

export interface WarehouseLayoutValue {
  id: number
  level: WarehouseLevel
  code: string
  name: string | null
  sortOrder: number
}

export interface ItemCommercialPayload {
  salePrice: number
  salePriceDate: string | null
  costPrice: number
  costPriceDate: string | null
  currency: string
  exchangeRate: number | null
  daysLeadTime: number
}

export interface ItemLocationsPayload {
  /** The full ordered list; replaces whatever the item had before. */
  positions: string[]
}

export const catalogService = {
  getItems: (filter: ItemsFilter = {}) =>
    apiClient.get<{ content: ItemSummary[]; totalElements: number; totalPages: number; number: number }>('/items', { params: { size: 20, ...filter } }).then(r => r.data),

  getItem: (id: number) =>
    apiClient.get<ItemDetail>(`/items/${id}`).then(r => r.data),

  createItem: (data: Partial<ItemDetail>) =>
    apiClient.post<ItemDetail>('/items', data).then(r => r.data),

  updateItem: (id: number, data: Partial<ItemDetail>) =>
    apiClient.put<ItemDetail>(`/items/${id}`, data).then(r => r.data),

  deleteItem: (id: number) =>
    apiClient.delete(`/items/${id}`),

  getSegments: () =>
    apiClient.get<Segment[]>('/segments').then(r => r.data),

  getFamiliesBySegment: (segmentId: number) =>
    apiClient.get<Family[]>(`/segments/${segmentId}/families`).then(r => r.data),

  getItemClasses: (familyId: number) =>
    apiClient.get<ItemClass[]>(`/families/${familyId}/item-classes`).then(r => r.data),

  getMeasures: () =>
    apiClient.get<Measure[]>('/measures').then(r => r.data),

  getEquivalencies: () =>
    apiClient.get<MeasureEquivalency[]>('/measures/equivalencies').then(r => r.data),

  batchImportFamilies: (segmentId: number, text: string) =>
    apiClient.post<Family[]>(`/families/segments/${segmentId}/batch-text`, { text }).then(r => r.data),

  batchImportItemClasses: (familyId: number, text: string) =>
    apiClient.post<ItemClass[]>(`/item-classes/families/${familyId}/batch-text`, { text }).then(r => r.data),

  copyItemClassesToFamily: (sourceFamilyId: number, targetFamilyId: number) =>
    apiClient.post<ItemClass[]>('/item-classes/copy-to-family', { sourceFamilyId, targetFamilyId }).then(r => r.data),

  batchImportItems: (typeId: number, text: string) =>
    apiClient.post<ItemDetail[]>(`/item-classes/${typeId}/items/batch-text`, { text }).then(r => r.data),

  /** Locations already used by any item of the company, so a typed one can be picked again. */
  getUsedLocations: () =>
    apiClient.get<string[]>('/items/find/locations').then(r => r.data),

  updateItemLocations: (id: number, locations: ItemLocationsPayload) =>
    apiClient.patch<ItemDetail>(`/items/${id}/locations`, locations).then(r => r.data),

  updateItemCommercial: (id: number, body: ItemCommercialPayload) =>
    apiClient.patch<ItemDetail>(`/items/${id}/commercial`, body).then(r => r.data),

  getItemChangesPage: (id: number, page: number, size: number) =>
    apiClient.get<ItemChangePage>(`/items/${id}/changes`, { params: { page, size } }).then(r => r.data),

  /** The whole history as a plain list, for the Excel export. */
  getAllItemChanges: (id: number) =>
    apiClient.get<ItemChange[]>(`/items/${id}/changes/all`).then(r => r.data),

  getItemDocuments: (id: number) =>
    apiClient.get<ItemDocument[]>(`/items/${id}/documents`).then(r => r.data),

  uploadItemDocument: (id: number, type: ItemDocumentType, file: File) => {
    const body = new FormData()
    body.append('file', file)
    return apiClient.put<ItemDocument>(`/items/${id}/documents/${type}`, body).then(r => r.data)
  },

  downloadItemDocument: (id: number, type: ItemDocumentType) =>
    apiClient
      .get<Blob>(`/items/${id}/documents/${type}`, { responseType: 'blob' })
      .then(r => ({ blob: r.data, fileName: fileNameFromDisposition(r.headers['content-disposition']) }))
      .catch(unwrapBlobError),

  deleteItemDocument: (id: number, type: ItemDocumentType) =>
    apiClient.delete(`/items/${id}/documents/${type}`),

  getItemTitleBlock: (id: number) =>
    apiClient.get<ItemTitleBlock>(`/items/${id}/title-block`).then(r => r.data),

  saveItemTitleBlock: (id: number, body: ItemTitleBlock) =>
    apiClient.put<ItemTitleBlock>(`/items/${id}/title-block`, body).then(r => r.data),

  getItemPdfLayouts: (id: number) =>
    apiClient.get<ItemPdfLayout[]>(`/items/${id}/pdf-layouts`).then(r => r.data),

  /** Generates the drawing PDF; a download saves the layout, a preview (inline) saves nothing. */
  createItemPdf: (id: number, body: ItemPdfRequest, options: { preview?: boolean; signal?: AbortSignal } = {}) =>
    apiClient
      .post<Blob>(`/items/${id}/pdf`, body, {
        responseType: 'blob',
        params: options.preview ? { preview: true } : undefined,
        signal: options.signal,
      })
      .then(r => ({ blob: r.data, fileName: fileNameFromDisposition(r.headers['content-disposition']) }))
      .catch(unwrapBlobError),
}

export const warehouseLayoutService = {
  getValues: () =>
    apiClient.get<WarehouseLayoutValue[]>('/warehouse-layout').then(r => r.data),

  createValue: (data: { level: WarehouseLevel; code: string; name: string | null }) =>
    apiClient.post<WarehouseLayoutValue>('/warehouse-layout', data).then(r => r.data),

  updateValue: (id: number, data: { name: string | null; sortOrder?: number }) =>
    apiClient.put<WarehouseLayoutValue>(`/warehouse-layout/${id}`, data).then(r => r.data),

  deleteValue: (id: number) =>
    apiClient.delete(`/warehouse-layout/${id}`),
}
