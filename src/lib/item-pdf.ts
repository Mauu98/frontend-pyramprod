/**
 * Geometry of the item drawing PDF, in millimetres. The server renders the PDF with the same formulas
 * (ItemDrawingPdfLayout), so the on-screen preview and the file always agree.
 * The image centre is measured from the top-left corner of the page (y down).
 */

export type PdfOrientation = 'PORTRAIT' | 'LANDSCAPE'

export interface Rect { x: number; y: number; width: number; height: number }

export interface PdfPlacement { centerX: number; centerY: number; scalePercent: number }

export const SCALE_MIN = 33
export const SCALE_MAX = 300

const PAGE_SHORT_MM = 210
const PAGE_LONG_MM = 297
const IMAGE_WIDTH_PORTRAIT_MM = 193
const IMAGE_WIDTH_LANDSCAPE_MM = 287
const LANDSCAPE_BLOCK_SHIFT_MM = 87
const BLOCK_X_MM = 35
const BLOCK_WIDTH_MM = 170
const BLOCK_BOTTOM_MM = 5
const BLOCK_HEIGHT_MM = 68
const BLOCK_HEIGHT_WITH_LETTERS_MM = 91

export interface PageSize { width: number; height: number }

/** A4 page size for the orientation. */
export function pageSize(orientation: PdfOrientation): PageSize {
  return orientation === 'PORTRAIT'
    ? { width: PAGE_SHORT_MM, height: PAGE_LONG_MM }
    : { width: PAGE_LONG_MM, height: PAGE_SHORT_MM }
}

/** Placement used when the item has no saved layout for the orientation. */
export function defaultPlacement(orientation: PdfOrientation, withTitleBlock: boolean): PdfPlacement {
  if (orientation === 'LANDSCAPE') return { centerX: 148, centerY: 105, scalePercent: 100 }
  return { centerX: 107, centerY: 143, scalePercent: withTitleBlock ? 80 : 100 }
}

/** Placement with the image centred on the page, keeping the given scale. */
export function centeredPlacement(orientation: PdfOrientation, scalePercent: number): PdfPlacement {
  const { width, height } = pageSize(orientation)
  return { centerX: width / 2, centerY: height / 2, scalePercent }
}

/** Frame rectangle with a top-left origin. */
export function frameRect(orientation: PdfOrientation): Rect {
  return orientation === 'PORTRAIT'
    ? { x: 10, y: 5, width: 195, height: 287 }
    : { x: 5, y: 10, width: 287, height: 195 }
}

/** Image rectangle (top-left origin) for a placement and the image aspect ratio (width / height). */
export function imageRect(orientation: PdfOrientation, placement: PdfPlacement, aspect: number): Rect {
  const nominal = orientation === 'PORTRAIT' ? IMAGE_WIDTH_PORTRAIT_MM : IMAGE_WIDTH_LANDSCAPE_MM
  const width = (nominal * placement.scalePercent) / 100
  const height = width / aspect
  return { x: placement.centerX - width / 2, y: placement.centerY - height / 2, width, height }
}

/** Title block rectangle (top-left origin); it grows when the change letter rows are shown. */
export function titleBlockRect(orientation: PdfOrientation, showChangeLetters: boolean): Rect {
  const { height: pageHeight } = pageSize(orientation)
  const height = showChangeLetters ? BLOCK_HEIGHT_WITH_LETTERS_MM : BLOCK_HEIGHT_MM
  const shift = orientation === 'LANDSCAPE' ? LANDSCAPE_BLOCK_SHIFT_MM : 0
  return { x: BLOCK_X_MM + shift, y: pageHeight - BLOCK_BOTTOM_MM - height, width: BLOCK_WIDTH_MM, height }
}

/** True when the rectangles share area; touching edges do not count. */
export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
}

/** True when a placement is inside the page and the scale range, the same rules the server enforces. */
export function isPlacementValid(orientation: PdfOrientation, placement: PdfPlacement): boolean {
  const { width, height } = pageSize(orientation)
  return placement.centerX >= 0 && placement.centerX <= width
    && placement.centerY >= 0 && placement.centerY <= height
    && placement.scalePercent >= SCALE_MIN && placement.scalePercent <= SCALE_MAX
}

/** Notice for title block fields edited but not saved, e.g. "Incluye 2 campos sin grabar: Dibujante, Norma"; null when none. */
export function unsavedFieldsMessage(labels: string[]): string | null {
  if (labels.length === 0) return null
  const noun = labels.length === 1 ? 'campo' : 'campos'
  return `Incluye ${labels.length} ${noun} sin grabar: ${labels.join(', ')}`
}
