import { useEffect, useRef, useState } from 'react'
import { translateApiError } from '@/lib/api-error'
import {
  INITIAL_PREVIEW_STATE, PREVIEW_DEBOUNCE_MS, PdfPreviewController, type PreviewState,
} from '@/lib/pdf-preview-controller'
import { catalogService } from '@/services/catalog.service'
import type { ItemPdfRequest } from '@/types/api.types'

export interface ItemPdfPreview {
  /** Object URL of the last rendered PDF, or null before the first one. */
  url: string | null
  /** True only when `url` was rendered from exactly the current options. */
  isCurrent: boolean
  /** True while a request is in flight. */
  isUpdating: boolean
  error: string | null
}

/** Renders the real PDF for the current options once they stop changing (see PdfPreviewController). */
export function useItemPdfPreview(itemId: number, request: ItemPdfRequest): ItemPdfPreview {
  const key = JSON.stringify(request)
  // The state remembers its item, so after an item change the old (already revoked) URL is never exposed.
  const [owned, setOwned] = useState<{ itemId: number; state: PreviewState }>({ itemId, state: INITIAL_PREVIEW_STATE })
  const state = owned.itemId === itemId ? owned.state : INITIAL_PREVIEW_STATE
  const controllerRef = useRef<PdfPreviewController<ItemPdfRequest> | null>(null)

  useEffect(() => {
    const created = new PdfPreviewController<ItemPdfRequest>(
      (body, signal) => catalogService.createItemPdf(itemId, body, { preview: true, signal }).then(r => r.blob),
      next => setOwned({ itemId, state: next }),
      PREVIEW_DEBOUNCE_MS,
    )
    controllerRef.current = created
    return () => { created.dispose(); controllerRef.current = null }
  }, [itemId])

  useEffect(() => {
    controllerRef.current?.update(JSON.parse(key) as ItemPdfRequest, key)
  }, [itemId, key])

  return {
    url: state.url,
    isCurrent: state.url !== null && state.renderedKey === key,
    isUpdating: state.updating,
    error: state.error ? translateApiError(state.error) : null,
  }
}
