import type { AxiosInstance } from 'axios'
import type { ComponentType, ReactNode } from 'react'
import type {
  Action,
  Customer,
  DocumentType,
  Invoice,
  InvoiceWithDetails,
  Resource
} from '@/api/types'

export interface PluginManifest {
  id: string
  name: string
  version: string
  description?: string
  author?: string
  minAppVersion?: string
  apiVersion?: number
  permissions?: string[]
}

export interface PluginStorage {
  get<T = unknown>(key: string): Promise<T | null>
  set<T = unknown>(key: string, value: T): Promise<void>
  delete(key: string): Promise<void>
  list(): Promise<string[]>
}

export interface PluginConfig {
  get<T = Record<string, unknown>>(): T
  set(patch: Record<string, unknown>): void
}

export interface PluginNotify {
  success(message: string): void
  error(message: string): void
  info(message: string): void
  loading(message: string): string | number
  dismiss(id?: string | number): void
}

export interface PluginLog {
  info(...args: unknown[]): void
  warn(...args: unknown[]): void
  error(...args: unknown[]): void
}

export interface PluginNavigation {
  navigate(path: string): void
  openExternal(url: string): Promise<void>
}

export interface PluginUi {
  Button: ComponentType<Record<string, unknown>>
  Card: ComponentType<Record<string, unknown>>
  CardHeader: ComponentType<Record<string, unknown>>
  CardTitle: ComponentType<Record<string, unknown>>
  CardDescription: ComponentType<Record<string, unknown>>
  CardContent: ComponentType<Record<string, unknown>>
  Input: ComponentType<Record<string, unknown>>
  Label: ComponentType<Record<string, unknown>>
  Textarea: ComponentType<Record<string, unknown>>
  Badge: ComponentType<Record<string, unknown>>
  Separator: ComponentType<Record<string, unknown>>
  Checkbox: ComponentType<Record<string, unknown>>
  Select: ComponentType<Record<string, unknown>>
  SelectTrigger: ComponentType<Record<string, unknown>>
  SelectContent: ComponentType<Record<string, unknown>>
  SelectItem: ComponentType<Record<string, unknown>>
  SelectValue: ComponentType<Record<string, unknown>>
  Tabs: ComponentType<Record<string, unknown>>
  TabsList: ComponentType<Record<string, unknown>>
  TabsTrigger: ComponentType<Record<string, unknown>>
  TabsContent: ComponentType<Record<string, unknown>>
  Table: ComponentType<Record<string, unknown>>
  TableHeader: ComponentType<Record<string, unknown>>
  TableBody: ComponentType<Record<string, unknown>>
  TableRow: ComponentType<Record<string, unknown>>
  TableHead: ComponentType<Record<string, unknown>>
  TableCell: ComponentType<Record<string, unknown>>
  ScrollArea: ComponentType<Record<string, unknown>>
  cn: (...classes: Array<string | false | null | undefined>) => string
}

export interface PluginContext {
  readonly pluginId: string
  readonly manifest: PluginManifest
  readonly serverUrl: string
  readonly api: AxiosInstance
  readonly storage: PluginStorage
  readonly config: PluginConfig
  readonly notify: PluginNotify
  readonly log: PluginLog
  readonly navigation: PluginNavigation
  readonly ui: PluginUi
}

export type PluginComponent<P = Record<string, unknown>> = ComponentType<P & { ctx: PluginContext }>

/** Component rendered for a plugin route: receives the plugin context as its only prop. */
export type PluginPageComponent = ComponentType<{ ctx: PluginContext }>

export interface DashboardWidgetProps {
  ctx: PluginContext
}

export interface InvoiceDetailSectionProps {
  ctx: PluginContext
  invoice: InvoiceWithDetails
}

export interface InvoiceDetailActionProps {
  ctx: PluginContext
  invoice: InvoiceWithDetails
  refresh: () => void
}

export interface InvoiceListToolbarProps {
  ctx: PluginContext
  invoices: Invoice[]
  refresh: () => void
}

export interface InvoiceListActionProps {
  ctx: PluginContext
  invoice: Invoice
  refresh: () => void
}

export interface InvoiceFormSectionProps {
  ctx: PluginContext
  documentType: DocumentType
  invoice: InvoiceWithDetails | null
}

export interface CustomerDetailSectionProps {
  ctx: PluginContext
  customer: Customer
  invoices: Invoice[]
  refresh: () => void
}

export interface SettingsSectionProps {
  ctx: PluginContext
}

export interface PluginSlots {
  dashboardWidgets?: Array<PluginComponent<DashboardWidgetProps>>
  invoiceDetailSections?: Array<PluginComponent<InvoiceDetailSectionProps>>
  invoiceDetailActions?: Array<PluginComponent<InvoiceDetailActionProps>>
  invoiceListToolbar?: Array<PluginComponent<InvoiceListToolbarProps>>
  invoiceListActions?: Array<PluginComponent<InvoiceListActionProps>>
  invoiceFormSections?: Array<PluginComponent<InvoiceFormSectionProps>>
  customerDetailSections?: Array<PluginComponent<CustomerDetailSectionProps>>
  settingsSections?: Array<PluginComponent<SettingsSectionProps>>
}

export interface PluginRoute {
  /** Must start with `/plugins/` so plugins cannot override core routes. */
  path: string
  component: PluginPageComponent
  /** When set, a sidebar entry is added. */
  sidebarLabel?: string
  /** Icon key from the supported sidebar icon set (defaults to puzzle icon). */
  sidebarIcon?: string
}

export interface PluginInvoiceEvent {
  invoice: InvoiceWithDetails
}

export interface PluginCustomerEvent {
  customer: Customer
}

export interface PluginHooks {
  onAppReady?: (ctx: PluginContext) => void | Promise<void>
  onInvoiceCreated?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onInvoiceUpdated?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onInvoicePublished?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onInvoicePaid?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onInvoiceVoided?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onInvoiceEmailed?: (payload: PluginInvoiceEvent, ctx: PluginContext) => void | Promise<void>
  onCustomerCreated?: (payload: PluginCustomerEvent, ctx: PluginContext) => void | Promise<void>
}

export interface PluginDefinition {
  activate?: (ctx: PluginContext) => void | Promise<void>
  deactivate?: () => void | Promise<void>
  routes?: PluginRoute[]
  slots?: PluginSlots
  hooks?: PluginHooks
}

export type PluginEventName = keyof PluginHooks

export interface PluginRecord {
  id: string
  folder: string
  manifest: PluginManifest | null
  definition: PluginDefinition | null
  /** Validation or load error; a record with an error is listed but never loaded. */
  error: string | null
}

export interface PluginSlotPropsMap {
  dashboardWidgets: DashboardWidgetProps
  invoiceDetailSections: InvoiceDetailSectionProps
  invoiceDetailActions: InvoiceDetailActionProps
  invoiceListToolbar: InvoiceListToolbarProps
  invoiceListActions: InvoiceListActionProps
  invoiceFormSections: InvoiceFormSectionProps
  customerDetailSections: CustomerDetailSectionProps
  settingsSections: SettingsSectionProps
}

export type PluginPermissionString = `${Resource}:${Action}`

export type PluginReactNode = ReactNode
