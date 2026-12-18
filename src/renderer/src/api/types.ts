export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'complete'
  | 'paid'
  | 'overdue'
  | 'voided'
  | 'accepted'
  | 'declined'
  | 'expired'

export type DocumentType = 'invoice' | 'credit_note' | 'quote'

export interface Customer {
  id: string
  name: string
  contactName?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  postalCode?: string
  region?: string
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
  hsCode?: string | null
  countryOfOrigin?: string | null
  lengthMm?: number | null
  widthMm?: number | null
  heightMm?: number | null
  weightG?: number | null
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

export interface InvoiceReference {
  id: string
  invoiceNumber: string
  issueDate: string
  status: InvoiceStatus
  total: number
}

export interface PaypalInfo {
  status: string
  payerUrl?: string
  paypalNumber?: string
  lastError?: string
  updatedAt?: string
}

/** Minimal item summary returned in list responses when `?includeItems=1` is set. */
export interface InvoiceListItemSummary {
  productId?: string
  name?: string
  quantity?: number
  lineTotal?: number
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
  documentType?: DocumentType
  creditedInvoiceId?: string
  quoteId?: string
  shareToken: string
  createdAt: string
  updatedAt: string
  /** Vom Backend zusätzlich gelieferte Felder (Liste/Detail) */
  customer?: { name: string; countryCode?: string }
  issue_date?: string
  due_date?: string
  paidWith?: string
  paypal?: PaypalInfo
  items?: InvoiceListItemSummary[]
}

export interface InvoiceWithDetails extends Invoice {
  customer: Customer
  items: InvoiceItem[]
  attachments?: InvoiceAttachment[]
  taxes?: InvoiceTax[]
  statusHistory?: StatusHistoryEntry[]
  creditedInvoice?: InvoiceReference
  creditNotes?: InvoiceReference[]
  quote?: InvoiceReference
  invoices?: InvoiceReference[]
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
  locale?: string | null
  paymentTerms?: string
  notes?: string
  items: CreateInvoiceItemInput[]
}

export interface UpdateInvoiceRequest extends Partial<CreateInvoiceRequest> {
  id: string
  paymentMethod?: string
}

export interface PublishResult {
  shareToken: string
  shareUrl: string
}

export interface UnpublishResult {
  shareToken: string
}

export interface CreateCustomerRequest {
  name: string
  contactName?: string
  email?: string
  phone?: string
  address?: string
  city?: string
  postalCode?: string
  region?: string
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
  hsCode?: string | null
  countryOfOrigin?: string | null
  lengthMm?: number | null
  widthMm?: number | null
  heightMm?: number | null
  weightG?: number | null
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

export interface CreateTaxDefinitionRequest {
  code?: string
  name?: string
  percent: number
  categoryCode?: string
  countryCode?: string
  vendorSpecificId?: string
  defaultIncluded?: boolean
  metadata?: string
}

export interface UpdateTaxDefinitionRequest extends Partial<CreateTaxDefinitionRequest> {
  id: string
}

export interface ProductCategory {
  id: string
  code: string
  name: string
  sortOrder: number
  isBuiltin: boolean
  createdAt: string
}

export interface ProductUnit {
  id: string
  code: string
  name: string
  sortOrder: number
  isBuiltin: boolean
  createdAt: string
}

export interface ProductOptionInput {
  code: string
  name: string
}

export interface ProductUsage {
  usedInInvoices?: boolean
}

export interface ProductOptionUsage {
  used: boolean
  count: number
}

export interface Template {
  id: string
  name: string
  html: string
  isDefault: boolean
  templateType: 'local' | 'remote' | 'builtin'
  createdAt: string
  updatable?: boolean
}

export interface CreateTemplateRequest {
  name: string
  html: string
  isDefault?: boolean
}

export interface UpdateTemplateRequest {
  name?: string
  html?: string
  isDefault?: boolean
}

export interface XmlProfile {
  id: string
  name: string
  mediaType: string
  fileExtension: string
  experimental: boolean
  builtIn: boolean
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
  invoiceFallbackLocale?: string
  dateFormat?: string
  numberFormat?: string
  postalCityFormat?: string
  templateId?: string
  highlight?: string
  defaultTaxRate?: string
  defaultTaxMode?: string
  defaultPricesIncludeTax?: string
  defaultRoundingMode?: string
  allowProtectedInvoiceChanges?: string
  paymentDueDays?: string
  invoiceNumberingEnabled?: string
  invoiceNumberPattern?: string
  invoiceNumberStart?: string
  creditNoteNumbering?: string
  creditNoteNumberPattern?: string
  quoteNumberPattern?: string
  quoteValidityDays?: string
  girocodeEnabled?: string
  bankAccountHolder?: string
  bankIban?: string
  bankBic?: string
  paypalInvoiceEnabled?: string
  paypalClientId?: string
  paypalSecret?: string
  paypalSecretClear?: string | boolean
  paypalMode?: string
  paypalWebhookId?: string
  xmlProfileId?: string
  embedXmlInPdf?: string
  embedXmlInHtml?: string
  // Read-only derived fields returned by the server
  demoMode?: string
  paypalSecretSet?: string
  paypalConfigured?: string
  paypalConfigSource?: string
  paypalActiveMode?: string
  paypalWebhookConfigured?: string
  [key: string]: string | boolean | undefined
}

export interface PaypalTestResult {
  ok: boolean
  mode?: string
  error?: string
  invoicing?: boolean
}

export interface LoginResponse {
  token: string
  expiresIn: number
  twoFactorRequired?: boolean
  twoFactorToken?: string
}

export type Resource =
  | 'invoices'
  | 'quotes'
  | 'customers'
  | 'products'
  | 'templates'
  | 'settings'
  | 'tax_definitions'
  | 'users'

export type Action =
  | 'read'
  | 'create'
  | 'update'
  | 'delete'
  | 'publish'
  | 'void'
  | 'export'
  | 'install'

export interface Permission {
  resource: Resource
  action: Action
}

export interface User {
  id: string
  username: string
  email?: string
  displayName?: string
  isAdmin: boolean
  isActive: boolean
  twoFactorEnabled: boolean
  createdAt: string
  updatedAt: string
  permissions?: Permission[]
}

export interface UserWithPermissions extends User {
  permissions: Permission[]
}

export interface PermissionsSchema {
  resources: Resource[]
  resourceActions: Record<Resource, Action[]>
}

export interface UserMe extends User {
  permissions: Permission[]
  availableResources?: Record<Resource, Action[]>
}

export interface CreateUserRequest {
  username: string
  password: string
  email?: string
  displayName?: string
  isAdmin?: boolean
  isActive?: boolean
  permissions?: Permission[]
}

export interface UpdateUserRequest {
  username?: string
  email?: string
  displayName?: string
  password?: string
  isAdmin?: boolean
  isActive?: boolean
  permissions?: Permission[]
}

export interface TwoFactorSetupResponse {
  otpAuthUrl: string
  expiresIn: number
}

export interface TwoFactorVerifyResponse {
  twoFactorEnabled: boolean
  recoveryCodes: string[]
}

export interface SendEmailRequest {
  to: string[]
  subject: string
  message?: string
}

export interface SendEmailResponse {
  sent: boolean
  recipients: number
}

export interface ApiErrorShape {
  error?: string
  message?: string
  details?: string
}
