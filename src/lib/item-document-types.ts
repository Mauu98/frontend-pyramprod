import type { ItemDocumentType } from '@/types/api.types'

export interface TypeInfo {
  type: ItemDocumentType
  ext: string
  kind: string
  /** Desktop program that opens the file; PDFs are opened by the browser instead. */
  program?: string
}

export const OFFICE_TYPES: TypeInfo[] = [
  { type: 'PDF', ext: 'pdf', kind: 'PDF' },
  { type: 'DOCX', ext: 'docx', kind: 'Word', program: 'Word' },
  { type: 'XLSX', ext: 'xlsx', kind: 'Excel', program: 'Excel' },
]

export const CAD_TYPES: TypeInfo[] = [
  { type: 'DWG', ext: 'dwg', kind: 'AutoCAD', program: 'AutoCAD' },
  { type: 'SLDPRT', ext: 'sldprt', kind: 'SolidWorks pieza', program: 'SolidWorks' },
  { type: 'SLDASM', ext: 'sldasm', kind: 'SolidWorks ensamble', program: 'SolidWorks' },
  { type: 'SLDDRW', ext: 'slddrw', kind: 'SolidWorks plano', program: 'SolidWorks' },
]
