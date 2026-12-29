export interface LoginRequest {
  companyCode: string
  username: string
  password: string
}

export interface LoginResponse {
  token: string
  userId: number
  companyId: number
  role: string
  expiresIn: number
}

export interface Segment {
  id: number
  code: string
  name: string
  abbreviation: string | null
  description: string | null
}

export interface Family {
  id: number
  code: string
  name: string
  abbreviation: string | null
  description: string | null
  segmentId: number
}

/** Controls which dimension fields are active and the weight formula. */
export type WeightMethod = 'Mm.' | 'Mm2.' | 'Mm3.' | 'Kg./Und' | 'Und/Kg.'

/** @deprecated Use WeightMethod */
export type DimensionUnit = WeightMethod

export interface ItemClass {
  id: number
  familyId: number
  segmentCode: string
  code: string
  name: string
  abbreviation: string | null
  description: string | null
  material: string | null
  specificWeight: number | null
  nominalDimension: number | null
  weightMethod: WeightMethod | null
  manualWeight: boolean | null
  materialName: string | null
  operatorName: string | null
}

export interface ItemSummary {
  id: number
  fullCode: string
  fullName: string
  unitOfMeasure: string | null
  stockAvailable: number
  stockMin: number
}

export interface ItemDetail {
  id: number
  typeId: number
  segmentCode: string
  fullCode: string
  fullName: string
  abbreviation: string | null
  description: string | null
  sortOrder: number
  // material
  material: string | null
  materialDevelopment: number | null
  unitConsumption: string | null
  unitPurchase: string | null
  dim2: number | null
  dim3: number | null
  /** Fourth dimension — only used by Mm3. classes (Largo, Ancho, Alto). */
  dim4?: number | null
  /** Whether the weight is appended to the generated full name. */
  showWeightInName?: boolean | null
  // stock
  stockAvailable: number
  stockReserved: number
  stockTotal: number
  stockFuture: number
  shortageSales: number
  shortageStock: number
  /** Shortage for sales launched but not yet covered by an order. */
  shortageSalesPending: number
  /** Shortage for stock launched but not yet covered by an order. */
  shortageStockPending: number
  manageShortageSales: boolean
  manageShortageStock: boolean
  stockMin: number
  stockMax: number
  // warehouse
  /** Assigned warehouse positions in display order (S-Z-E-F-C). */
  locations: string[]
  // pricing
  salePrice: number
  costPrice: number
  currency: string
  daysLeadTime: number
  salePriceDate: string | null
  costPriceDate: string | null
  exchangeRate: number | null
  // physical
  weight: number | null
  productionMemo: string | null
  observations: string | null
  unitConversionFactor: number
  unitIssueItem: number | null
  piecesFraction: number | null
  invoiceSaleMargin: number | null
  invoiceStockMargin: number | null
  operationComplement: string | null
  functionName: string | null
  weightMethod: WeightMethod | null
  /** Taxonomy segment code of the item's class (not the item's own 3-digit segmentCode). */
  classSegmentCode: string
  /** Denormalized from the item's class — present only when the class uses manual weight entry. */
  manualWeight: boolean | null
}

// ─── Stock module ─────────────────────────────────────────────────────────────

export interface StockLevel {
  itemId: number
  itemCode: string
  itemName: string
  available: number
  future: number
  reservedSales: number
  shortageSales: number
  reservedStock: number
  shortageStock: number
  max: number
  min: number
  pendingShortageSales: number
  pendingShortageStock: number
  manageShortageSales: boolean
  manageShortageStock: boolean
}

export type StockVariable =
  | 'AVAILABLE'
  | 'FUTURE'
  | 'RESERVED_SALES'
  | 'SHORTAGE_SALES'
  | 'RESERVED_STOCK'
  | 'SHORTAGE_STOCK'
  | 'MAX'
  | 'MIN'
  | 'MANAGE_SHORTAGE_SALES'
  | 'MANAGE_SHORTAGE_STOCK'
  | 'PENDING_SHORTAGE_SALES'
  | 'PENDING_SHORTAGE_STOCK'

export type StockMovementType =
  | 'ENTRY_INVENTORY'
  | 'ENTRY_MANUFACTURING_ORDER'
  | 'ENTRY_REMIT_FROM_THIRD'
  | 'ENTRY_DELIVERY_NOTE_FROM_THIRD'
  | 'ENTRY_UNPLANNED_STOCK'
  | 'ENTRY_UNEXPECTED_APPEARANCE'
  | 'ENTRY_INVENTORY_ERROR'
  | 'ENTRY_LOANED_STOCK'
  | 'ENTRY_CONSIGNMENT_STOCK'
  | 'ENTRY_SAFETY_ADJUSTMENT'
  | 'EXIT_REMIT_TO_THIRD'
  | 'EXIT_DELIVERY_NOTE_TO_THIRD'
  | 'EXIT_SALES_ORDER_BACKUP'
  | 'EXIT_STOCK_ORDER_BACKUP'
  | 'EXIT_PLANNED_OT_FAILURE'
  | 'EXIT_UNEXPECTED_DISAPPEARANCE'
  | 'EXIT_QUALITY_REJECTION'
  | 'EXIT_INVENTORY_ERROR'
  | 'EXIT_LOANED_STOCK'
  | 'EXIT_CONSIGNMENT_STOCK'
  | 'EXIT_SAFETY_ADJUSTMENT'
  | 'ENTRY_SHORTAGE_LAUNCH'
  | 'EXIT_SHORTAGE_SETTLEMENT'

export type StockExitDestination = 'SALES' | 'STOCK'

export interface StockMovementRequest {
  itemId: number
  entry: boolean
  stockVariable: StockVariable
  amount: number
  movementType: StockMovementType
  applyRules: boolean
  relatedDocument?: string
  memo?: string
  movementDate: string
  actorName?: string
  unitOfMeasure?: string
  exitDestination?: StockExitDestination
}

export interface StockMovementBatchLine {
  itemId: number
  amount: number
  unitOfMeasure?: string
}

export interface StockMovementBatchRequest {
  entry: boolean
  stockVariable: StockVariable
  movementType: StockMovementType
  relatedDocument?: string
  memo?: string
  movementDate: string
  actorName?: string
  applyRules: boolean
  exitDestination?: StockExitDestination
  lines: StockMovementBatchLine[]
}

export interface StockMovementResponse {
  id: number
  itemId: number
  itemCode: string
  entry: boolean
  stockVariable: string
  stockVariableLabel: string
  amount: number
  movementType: string
  movementTypeCode: number
  relatedDocument: string | null
  memo: string | null
  movementDate: string
  username: string
  actorName: string | null
  ruleDescription: string | null
  unitOfMeasure: string | null
  appliedRules: boolean
  createdAt: string
}

export interface StockPage {
  content: StockMovementResponse[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

export interface ApiError {
  status: number
  error: string
  code?: string
  message: string
  timestamp: string
}

// ─── Production module ────────────────────────────────────────────────────────

export type ProductionOrderStatus = 'PRE_LAUNCH' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
export type LineType = 'MATERIAL' | 'PRODUCTION'
export type LineStatus = 'PENDING' | 'RESERVED' | 'IN_PRODUCTION' | 'COMPLETED'
export type SimulationClassification = 'RESERVE' | 'BUY' | 'FABRICATE'

export interface ProductionOrderRequest {
  name: string
  items: Array<{ itemId: number; quantity: number }>
  launchType?: string
  notes?: string
  quoteId?: number
}

export interface ProductionOrderResponse {
  id: number
  orderNumber: number
  name: string
  entryDate: string
  launchDate: string | null
  launchType: string | null
  launchedBy: string | null
  notes: string | null
  status: ProductionOrderStatus
  quoteId: number | null
}

export interface SimulationLine {
  componentId: number
  code: string
  name: string
  unit: string | null
  requiredQty: number
  availableQty: number
  classification: SimulationClassification
  depth: number
}

export interface SimulationResult {
  orderId: number
  orderNumber: number
  lines: SimulationLine[]
  reserveCount: number
  buyCount: number
  fabricateCount: number
}

export interface ProductionOrderLineResponse {
  id: number
  orderId: number
  lineType: LineType
  lineStatus: LineStatus
  operationId: number | null
  operationCode: string | null
  operationName: string | null
  materialId: number | null
  materialCode: string | null
  materialName: string | null
  productId: number | null
  productCode: string | null
  productName: string | null
  requiredQty: number
  inProcessQty: number
  finishedQty: number
  extraQty: number
  unit1: string | null
  unit2: string | null
  unit3: string | null
  unit4: string | null
  currentLot: string | null
  destinationLot: string | null
  partDescription: string | null
  launchName: string | null
}

export interface PageResponse<T> {
  content: T[]
  totalElements: number
  totalPages: number
  number: number
  size: number
}

// ─── Purchasing module ────────────────────────────────────────────────────────

export type QuoteStatus = 'ACTIVE' | 'SUPERSEDED'

export interface Supplier {
  id: number
  code: string
  name: string
  address: string | null
  city: string | null
  taxCategory: string | null
  cuit: string | null
  phone1: string | null
  phone2: string | null
  email: string | null
  createdAt: string | null
  updatedAt: string | null
  createdBy: string | null
  updatedBy: string | null
}

export interface SupplierQuote {
  id: number
  supplierId: number
  supplierCode: string
  supplierName: string
  itemId: number
  itemCode: string
  itemName: string
  quoteDate: string
  price: number
  currency: string
  exchangeRate: number | null
  measureId: number | null
  measureCode: string | null
  bonus: number | null
  paymentConditions: string | null
  quotedQuantity: number
  status: QuoteStatus
  createdAt: string | null
  updatedAt: string | null
  createdBy: string | null
  updatedBy: string | null
}

export interface SupplierItemCode {
  id: number
  supplierId: number
  supplierCode: string
  supplierName: string | null
  supplierCompany: string | null
  itemId: number
  itemCode: string
  itemName: string
  createdAt: string | null
  updatedAt: string | null
  createdBy: string | null
  updatedBy: string | null
}

export interface PriceComparisonLine {
  supplierId: number
  supplierCode: string
  supplierName: string
  itemId: number
  quoteDate: string
  price: number
  currency: string
  exchangeRate: number | null
  effectivePrice: number
  bonus: number | null
  paymentConditions: string | null
  quotedQuantity: number
  measureId: number | null
}

export interface SupplierRequest {
  code: string
  name: string
  address?: string
  city?: string
  taxCategory?: string
  cuit?: string
  phone1?: string
  phone2?: string
  email?: string
}

export interface SupplierQuoteRequest {
  supplierId: number
  itemId: number
  quoteDate: string
  price: number
  currency: string
  exchangeRate?: number
  measureId?: number
  bonus?: number
  paymentConditions?: string
  quotedQuantity?: number
}

export interface SupplierItemCodeRequest {
  supplierId: number
  supplierCode: string
  supplierName?: string
  supplierCompany?: string
  itemId: number
}

// ─── Sales module ─────────────────────────────────────────────────────────────

export type TaxRateType = 'IVA' | 'PERCEPTION'
export type SalesQuoteStatus = 'DRAFT' | 'CONFIRMED' | 'CANCELLED'

export interface TaxRate {
  id: number
  type: TaxRateType
  rate: number
  label: string
  active: boolean
  displayOrder: number
}

export interface Customer {
  id: number
  code: string
  name: string
  address: string | null
  cuit: string | null
  taxCategory: string | null
  bonus: number | null
  cashflow: number | null
  surcharge: number | null
  priceCoefficient: number | null
  paymentDaysCashflow: number | null
  paymentDaysNoCashflow: number | null
  phone1: string | null
  phone2: string | null
  email: string | null
  createdAt: string | null
  updatedAt: string | null
  createdBy: string | null
  updatedBy: string | null
}

export interface CustomerRequest {
  code: string
  name: string
  address?: string
  cuit?: string
  taxCategory?: string
  bonus?: number
  cashflow?: number
  surcharge?: number
  priceCoefficient?: number
  paymentDaysCashflow?: number
  paymentDaysNoCashflow?: number
  phone1?: string
  phone2?: string
  email?: string
}

export interface SalesQuoteLineRequest {
  itemId: number
  quantity: number
  unitPrice: number
  measureId?: number
  exchangeRate?: number
}

export interface SalesQuoteRequest {
  customerId: number
  quoteDate: string
  validityDays?: number
  currency: string
  ivaRate: number
  perceptionRate?: number
  comments?: string
  lines: SalesQuoteLineRequest[]
}

export interface SalesQuoteLine {
  itemId: number
  itemCode: string
  itemName: string
  quantity: number
  unitPrice: number
  measureId: number | null
  measureName: string | null
  exchangeRate: number
  lineTotal: number
}

export interface SalesQuote {
  id: number
  quoteNumber: number
  customerId: number
  customerName: string
  quoteDate: string
  validityDays: number | null
  currency: string
  ivaRate: number
  perceptionRate: number | null
  comments: string | null
  status: SalesQuoteStatus
  lines: SalesQuoteLine[]
  subtotal: number
  ivaAmount: number
  perceptionAmount: number
  total: number
}

// ─── Purchasing Phase 2 ───────────────────────────────────────────────────────

export type PurchaseOrderStatus = 'DRAFT' | 'ISSUED' | 'SENT' | 'RECEIVED' | 'CANCELLED'
export type DeliveryNoteStatus = 'OPEN' | 'CLOSED'
export type InvoiceType = 'INVOICE' | 'CREDIT_NOTE' | 'DEBIT_NOTE'

export interface PurchaseOrderLineRequest {
  itemId: number
  supplierQuoteId?: number
  orderedQuantity: number
  unitPrice: number
  currency: string
  measure?: string
}

export interface PurchaseOrderRequest {
  supplierId: number
  orderDate: string
  expectedDeliveryDate?: string
  currency?: string
  statusNotes?: string
  lines: PurchaseOrderLineRequest[]
}

export interface PurchaseOrderLineResponse {
  id: number
  itemId: number
  itemCode: string
  itemName: string
  supplierQuoteId: number | null
  orderedQuantity: number
  unitPrice: number
  currency: string
  measure: string | null
}

export interface PurchaseOrderResponse {
  id: number
  orderNumber: number
  supplierId: number
  supplierCode: string
  supplierName: string
  orderDate: string
  expectedDeliveryDate: string | null
  status: PurchaseOrderStatus
  statusNotes: string | null
  currency: string | null
  lines: PurchaseOrderLineResponse[]
  createdAt: string | null
  createdBy: string | null
}

export interface DeliveryNoteLineRequest {
  itemId: number
  statedQuantity: number
  verifiedQuantity: number
}

export interface DeliveryNoteRequest {
  noteNumber: string
  noteDate: string
  supplierId: number
  purchaseOrderId?: number
}

export interface DeliveryNoteLineResponse {
  id: number
  itemId: number
  itemCode: string
  itemName: string
  statedQuantity: number
  verifiedQuantity: number
  stockMovementId: number | null
}

export interface DeliveryNoteResponse {
  id: number
  noteNumber: string
  noteDate: string
  supplierId: number
  supplierCode: string
  supplierName: string
  purchaseOrderId: number | null
  status: DeliveryNoteStatus
  lines: DeliveryNoteLineResponse[]
  createdAt: string | null
  createdBy: string | null
}

export interface InvoiceLineRequest {
  itemId: number
  quantity: number
  unitPrice: number
  vatRate: number
}

export interface InvoiceRequest {
  supplierId: number
  invoiceDate: string
  invoiceType: InvoiceType
  vatAmount21?: number
  vatAmount10?: number
  vatAmount27?: number
  perceptions?: number
  withholdings?: number
  internalTaxes?: number
}

export interface InvoiceLineResponse {
  id: number
  itemId: number
  itemCode: string
  itemName: string
  quantity: number
  unitPrice: number
  vatRate: number
  vatAmount: number
  lineTotal: number
}

export interface SupplierInvoiceResponse {
  id: number
  supplierId: number
  supplierCode: string
  supplierName: string
  invoiceDate: string
  invoiceType: InvoiceType
  vatAmount21: number
  vatAmount10: number
  vatAmount27: number
  perceptions: number
  withholdings: number
  internalTaxes: number
  posted: boolean
  lines: InvoiceLineResponse[]
  createdAt: string | null
  createdBy: string | null
}

// ─── Sales Phase 2 ────────────────────────────────────────────────────────────

export type SalesOrderStatus = 'PENDING_STOCK' | 'PARTIALLY_RESERVED' | 'FULLY_RESERVED' | 'CANCELLED'

export interface SalesOrderLineResponse {
  id: number
  itemId: number
  itemCode: string
  itemName: string
  quantityOrdered: number
  quantityReserved: number
  quantityPending: number
  unitPrice: number
  exchangeRate: number
  lineTotal: number
}

export interface SalesOrderResponse {
  id: number
  orderNumber: number
  customerId: number
  customerName: string
  orderDate: string
  currency: string
  ivaRate: number
  status: SalesOrderStatus
  invoiceStatus: string
  lines: SalesOrderLineResponse[]
  subtotal: number
  ivaAmount: number
  total: number
  createdAt: string | null
  createdBy: string | null
}

export interface ReservationStatusResponse {
  orderId: number
  orderNumber: number
  totalLines: number
  fullyReservedLines: number
  coveragePercent: number
  lines: SalesOrderLineResponse[]
}

export interface SalesOrderStockCrossReferenceLine {
  itemId: number
  amount: number
  unitOfMeasure?: string
}

export interface SalesOrderStockCrossReferenceRequest {
  movementType: StockMovementType
  targetVariable: StockVariable
  memo?: string
  lines: SalesOrderStockCrossReferenceLine[]
}

export interface SalesOrderStockTransferRequest {
  targetOrderIds: number[]
}

export interface StockTransferCandidateResponse {
  orderId: number
  orderNumber: number
  gap: number
}

export type ItemDocumentType = 'PDF' | 'DOCX' | 'XLSX' | 'DWG' | 'SLDPRT' | 'SLDASM' | 'SLDDRW'

/** State of one document slot of an item. */
export interface ItemDocument {
  type: ItemDocumentType
  present: boolean
  size: number | null
  uploadedAt: string | null
  /** Name the file was uploaded with; null for files uploaded before names were recorded. */
  originalName: string | null
}

/** Item fields tracked by the change history. */
export type ItemChangeField =
  | 'code' | 'fullName' | 'abbreviation' | 'description' | 'dim2' | 'dim3'
  | 'unitPurchase' | 'unitConsumption' | 'currency' | 'exchangeRate' | 'salePrice' | 'saleDate'
  | 'purchasePrice' | 'costDate' | 'observations' | 'productionMemo'
  | 'weight' | 'unitConversionFactor' | 'stockMin' | 'stockMax' | 'daysLeadTime'
  | 'locations'

export type ItemChangeValue = string | number | null

/** One changed field of a history entry. */
export interface ItemFieldChange {
  field: ItemChangeField
  before: ItemChangeValue
  after: ItemChangeValue
}

/** One entry of the item change history: the values the item had up to that moment. */
export interface ItemChange {
  id: number
  changedAt: string
  changedBy: string | null
  commercialTracked: boolean
  propertiesTracked: boolean
  exchangeRateTracked: boolean
  values: Record<ItemChangeField, ItemChangeValue>
  changes: ItemFieldChange[]
}

/** One page of the item change history, newest first. */
export interface ItemChangePage {
  content: ItemChange[]
  page: number
  size: number
  totalElements: number
  hasMore: boolean
}

/** Persisted title block ("rótulo") values of an item; every value is null when none were saved. */
export interface ItemTitleBlock {
  issueDate: string | null
  drafter: string | null
  supervisor: string | null
  standard: string | null
  surfaceTreatment: string | null
  quantity: string | null
  replaces: string | null
  replacedBy: string | null
  changeLetterA: string | null
  changeLetterB: string | null
  changeLetterC: string | null
  legendLine1: string | null
  legendLine2: string | null
  legendX: number | null
  legendY: number | null
  changeDateA: string | null
  changeDateB: string | null
  changeDateC: string | null
  changeAuthorA: string | null
  changeAuthorB: string | null
  changeAuthorC: string | null
}

export type PdfOrientation = 'PORTRAIT' | 'LANDSCAPE'

/** Saved image placement of an item's PDF for one orientation (millimetres from the page's top-left). */
export interface ItemPdfLayout {
  orientation: PdfOrientation
  centerX: number
  centerY: number
  scalePercent: number
}

export interface ItemPdfRequest {
  orientation: PdfOrientation
  withTitleBlock: boolean
  showChangeLetters: boolean
  centerX: number
  centerY: number
  scalePercent: number
  /** Dialog values, saved or not; never persisted by the PDF call. */
  titleBlock: ItemTitleBlock
}

export type DesktopJobKind = 'WRITE_TITLE_BLOCK' | 'CONNECTION_TEST' | 'OPEN_DOCUMENT' | 'MIGRATE_FILES'
export type DesktopJobStatus = 'PENDING' | 'CLAIMED' | 'DONE' | 'EXPIRED'
export type DesktopResultCode =
  | 'OK'
  | 'AUTOCAD_NOT_INSTALLED'
  | 'DRAWING_FILE_NOT_FOUND'
  | 'DRAWING_NOT_OPEN'
  | 'DRAWING_MUST_BE_CLOSED'
  | 'CLOSE_AUTOCAD_FIRST'
  | 'DRAWINGS_FOLDER_NOT_SET'
  | 'DOCUMENT_NOT_FOUND'
  | 'NO_PROGRAM_FOR_FILE'
  | 'FILES_ROOT_NOT_SET'
  | 'ORIGIN_NOT_FOUND'
  | 'DESTINATION_NOT_SET'
  | 'NO_FILES_FOUND'
  | 'MIGRATION_ERRORS'
  | 'CANCELLED'
  | 'HELPER_OUTDATED'
  | 'FAILED'

export interface DesktopJobRequest {
  kind: DesktopJobKind
  itemId?: number
  /** Required for OPEN_DOCUMENT; PDFs are opened by the browser, never by the helper. */
  documentType?: ItemDocumentType
  /** Required for MIGRATE_FILES. */
  migration?: FileMigrationRequest
}

export type FileMigrationOperation = 'EXPORT' | 'RENAME'
export type FileMigrationType =
  | 'JPG' | 'BMP' | 'PNG' | 'XLS' | 'CSV' | 'DOC' | 'PDF' | 'DWG' | 'DXF' | 'SLDPRT' | 'SLDASM' | 'SLDDRW'

export interface FileMigrationEntry {
  /** File name without extension. */
  code: string
  /** New name without extension; only for RENAME. */
  newName?: string
}

export interface FileMigrationRequest {
  operation: FileMigrationOperation
  fileType: FileMigrationType
  /** Lets the user pick another origin folder on the PC instead of the company folder's arch_* subfolder. */
  chooseOrigin?: boolean
  entries: FileMigrationEntry[]
}

export interface CompanySettings {
  /** Root folder of the company's shared files; null when not configured. */
  filesRoot: string | null
}

export interface DesktopJobCreated {
  jobId: number
  link: string
  expiresAt: string
}

export interface DesktopJob {
  jobId: number
  kind: DesktopJobKind
  status: DesktopJobStatus
  resultCode: DesktopResultCode | null
  message: string | null
  detectedProducts: string[]
  agentVersion: string | null
  finishedAt: string | null
  /** Outcome counters of a MIGRATE_FILES job. */
  filesDone?: number | null
  filesNotFound?: number | null
  filesFailed?: number | null
}

export interface DesktopInfo {
  latestVersion: string
  downloadUrl: string | null
  supportedVersions: string[]
}
