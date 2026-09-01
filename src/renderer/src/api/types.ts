export type InvoiceStatus = 'draft' | 'sent' | 'complete' | 'paid' | 'overdue' | 'voided'

export interface Customer {
  id: string
  name: string
  contactName?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  postalCode?: string
  countryCode?: string
  taxId?: string
  reference?: string
  createdAt: string
  customerNumber?: number
}

export interface Product {
  id: string
  name: string
  description?: string
  unitPrice: number
  sku?: string
  unit?: string
  category?: string
  taxDefinitionId?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface InvoiceItemTax {
  id: string
  invoiceItemId: string
  taxDefinitionId?: string
  percent: number
  taxableAmount: number
  amount: number
  included: boolean
  sequence?: number
  note?: string
}

export interface InvoiceItem {
  id: string
  invoiceId: string
  productId?: string
  description: string
  quantity: number
  unit?: string
  unitPrice: number
  lineTotal: number
  notes?: string
  sortOrder: number
  taxes?: InvoiceItemTax[]
}

export interface InvoiceAttachment {
  id: string
  invoiceId: string
  filename: string
  filePath: string
  fileSize: number
  mimeType: string
  createdAt: string
}

export interface InvoiceTax {
  id: string
  invoiceId: string
  taxDefinitionId?: string
  percent: number
  taxableAmount: number
  taxAmount: number
}

export interface StatusHistoryEntry {
  id: string
  invoiceId: string
  status: string
  changedAt: string
  paymentMethod?: string
  note?: string
}

export interface Invoice {
  id: string
  invoiceNumber: string
  customerId: string
  issueDate: string
  dueDate?: string
  currency: string
  status: InvoiceStatus
  subtotal: number
  discountAmount: number
  discountPercentage: number
  taxRate: number
  taxAmount: number
  total: number
  pricesIncludeTax?: boolean
  roundingMode?: string
  paymentTerms?: string
  notes?: string
  locale?: string
  shareToken: string
  createdAt: string
  updatedAt: string
  /** Vom Backend zusätzlich gelieferte Felder (Liste/Detail) */
  customer?: { name: string }
  issue_date?: string
  due_date?: string
  paidWith?: string
}

export interface InvoiceWithDetails extends Invoice {
  customer: Customer
  items: InvoiceItem[]
  attachments?: InvoiceAttachment[]
  taxes?: InvoiceTax[]
  statusHistory?: StatusHistoryEntry[]
}

export interface CreateInvoiceItemInput {
  productId?: string
  description: string
  quantity: number
  unit?: string
  unitPrice: number
  notes?: string
  taxes?: Array<{
    percent: number
    taxDefinitionId?: string
    code?: string
    included?: boolean
    note?: string
  }>
}

export interface CreateInvoiceRequest {
  customerId: string
  invoiceNumber?: string
  issueDate?: string
  dueDate?: string
  currency?: string
  status?: InvoiceStatus
  discountAmount?: number
  discountPercentage?: number
  taxRate?: number
  taxDefinitionId?: string | null
  pricesIncludeTax?: boolean
  roundingMode?: 'line' | 'total'
  paymentTerms?: string
  notes?: string
  items: CreateInvoiceItemInput[]
}

export interface UpdateInvoiceRequest extends Partial<CreateInvoiceRequest> {
  id: string
  paymentMethod?: string
}

export interface CreateCustomerRequest {
  name: string
  contactName?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  postalCode?: string
  countryCode?: string
  taxId?: string
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> {
  id: string
}

export interface CreateProductRequest {
  name: string
  description?: string
  unitPrice: number
  sku?: string
  unit?: string
  category?: string
  taxDefinitionId?: string
}

export interface UpdateProductRequest extends Partial<CreateProductRequest> {
  id: string
}

export interface TaxDefinition {
  id: string
  code?: string
  name?: string
  percent: number
  categoryCode?: string
  countryCode?: string
  vendorSpecificId?: string
  defaultIncluded?: boolean
  metadata?: string
}

export interface SettingsMap {
  companyName?: string
  companyAddress?: string
  companyCity?: string
  companyPostalCode?: string
  companyEmail?: string
  companyPhone?: string
  companyTaxId?: string
  companyCountryCode?: string
  currency?: string
  taxLabel?: string
  logo?: string
  paymentMethods?: string
  bankAccount?: string
  paymentTerms?: string
  defaultNotes?: string
  locale?: string
  dateFormat?: string
  numberFormat?: string
  templateId?: string
  highlight?: string
  defaultTaxRate?: string
  defaultPricesIncludeTax?: string
  defaultRoundingMode?: string
  [key: string]: string | undefined
}

export interface LoginResponse {
  token: string
  expiresIn: number
  twoFactorRequired?: boolean
  twoFactorToken?: string
}

export interface ApiErrorShape {
  error?: string
  message?: string
  details?: string
}