import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { CustomerSearch } from '@/components/customer-search'
import { CustomerFormDialog } from '@/components/customer-form-dialog'
import { ProductSearch } from '@/components/product-search'
import {
  InvoicePreview,
  computePreviewTotals,
  type PreviewInvoice
} from '@/components/invoice-preview'
import { InvoicePreviewPanel } from '@/components/invoice-preview-panel'
import { MoneyInput } from '@/components/money-input'
import { Loading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import {
  apiErrorMessage,
  createInvoice,
  createQuote,
  fetchInvoice,
  fetchNextInvoiceNumber,
  fetchNextQuoteNumber,
  fetchSettings,
  fetchTaxDefinitions,
  fetchCustomer,
  updateInvoice
} from '@/api'
import type {
  CreateInvoiceRequest,
  Customer,
  DocumentType,
  InvoiceWithDetails,
  Product,
  SettingsMap,
  TaxDefinition
} from '@/api/types'
import { useAsync } from '@/lib/hooks'
import {
  addDaysInputValue,
  daysBetween,
  formatMoney,
  normalizeCurrencyCode,
  resolvePaymentTerms,
  toDateInputValue,
  todayInputValue
} from '@/lib/format'
import { documentDueDate, documentIssueDate, documentTypeOf } from '@/lib/documents'
import { useCan } from '@/store/authStore'
import { useTranslation } from '@/lib/i18n'
import { PluginSlot, emitPluginEvent, useHasPluginSlot } from '@/plugins'

const COMMON_TAX_RATES = [0, 5, 7, 10, 13, 16, 19, 20, 21, 22, 25, 27]
const DEFAULT_LOCALE = '__default__'

interface LineItemDraft {
  id: string
  productId?: string
  description: string
  quantity: number
  unit?: string
  unitPrice: number
  taxPercent: number | null
  taxDefinitionId?: string
}

let itemCounter = 0
function newItem(): LineItemDraft {
  itemCounter += 1
  return {
    id: `item-${Date.now()}-${itemCounter}`,
    description: '',
    quantity: 1,
    unit: '',
    unitPrice: 0,
    taxPercent: null
  }
}

export function InvoiceForm({
  mode,
  invoiceId,
  documentType = 'invoice',
  initialCustomerId,
  onDone,
  onCancel
}: {
  mode: 'create' | 'edit'
  invoiceId?: string
  documentType?: 'invoice' | 'quote'
  initialCustomerId?: string
  onDone: (invoice: InvoiceWithDetails) => void
  onCancel: () => void
}): React.JSX.Element {
  const isEdit = mode === 'edit'
  const { t, language } = useTranslation()
  const can = useCan()

  const settingsState = useAsync<SettingsMap>(
    () => fetchSettings().catch(() => ({})),
    []
  )
  const taxDefsState = useAsync<TaxDefinition[]>(
    () => fetchTaxDefinitions().catch(() => []),
    []
  )
  const nextNumberState = useAsync<string>(
    () => {
      if (isEdit) return Promise.resolve('')
      const request = documentType === 'quote' ? fetchNextQuoteNumber() : fetchNextInvoiceNumber()
      return request.catch(() => '')
    },
    [isEdit, documentType]
  )
  const invoiceState = useAsync<InvoiceWithDetails | null>(
    () => {
      if (!isEdit || !invoiceId) return Promise.resolve(null)
      return fetchInvoice(invoiceId).catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      })
    },
    [isEdit, invoiceId]
  )

  const settings = settingsState.data ?? {}
  const taxDefs = taxDefsState.data ?? []

  const [loadedInvoice, setLoadedInvoice] = useState<InvoiceWithDetails | null>(null)
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [issueDate, setIssueDate] = useState(todayInputValue())
  const [dueDate, setDueDate] = useState(addDaysInputValue(30))
  const [validUntil, setValidUntil] = useState(addDaysInputValue(30))
  const [paymentDueDays, setPaymentDueDays] = useState('30')
  const [quoteValidityDays, setQuoteValidityDays] = useState('30')
  const [currency, setCurrency] = useState('EUR')
  const [localeValue, setLocaleValue] = useState(DEFAULT_LOCALE)
  const [roundingMode, setRoundingMode] = useState<'line' | 'total'>('line')
  const [paymentTerms, setPaymentTerms] = useState('')
  const [notes, setNotes] = useState('')
  const [discountAmount, setDiscountAmount] = useState(0)
  const [discountPercentage, setDiscountPercentage] = useState(0)
  const [pricesIncludeTax, setPricesIncludeTax] = useState(false)
  const [taxRate, setTaxRate] = useState(0)
  const [items, setItems] = useState<LineItemDraft[]>([newItem()])
  const [previewOpen, setPreviewOpen] = useState(false)
  const [createCustomerOpen, setCreateCustomerOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const defaultsApplied = useRef(false)

  const effectiveDocType: DocumentType = isEdit
    ? loadedInvoice
      ? documentTypeOf(loadedInvoice)
      : documentType
    : documentType
  const isQuoteDoc = effectiveDocType === 'quote'
  const isCreditNoteDoc = effectiveDocType === 'credit_note'
  const hasFormSections = useHasPluginSlot('invoiceFormSections')
  const resource = isQuoteDoc ? 'quotes' : 'invoices'
  const allowed = isEdit ? can(resource, 'update') : can(resource, 'create')

  useEffect(() => {
    if (!initialCustomerId || customer || isEdit) return
    let cancelled = false
    fetchCustomer(initialCustomerId)
      .then((c) => {
        if (!cancelled) setCustomer(c)
      })
      .catch(() => {
        /* Kunde kann manuell gewählt werden */
      })
    return () => {
      cancelled = true
    }
  }, [initialCustomerId, customer, isEdit])

  // Apply server defaults once when creating a new document.
  useEffect(() => {
    if (isEdit || defaultsApplied.current || settingsState.loading) return
    defaultsApplied.current = true
    const s = settings
    const parsedTax = Number(String(s.defaultTaxRate ?? '').replace(',', '.'))
    if (Number.isFinite(parsedTax) && String(s.defaultTaxRate ?? '') !== '') setTaxRate(parsedTax)
    if (s.defaultPricesIncludeTax === 'true') setPricesIncludeTax(true)
    if (s.defaultRoundingMode === 'total') setRoundingMode('total')
    if (s.paymentTerms) setPaymentTerms(s.paymentTerms)
    if (s.defaultNotes) setNotes(s.defaultNotes)
    if (s.currency) setCurrency(normalizeCurrencyCode(s.currency))
    if (s.locale === 'de' || s.locale === 'en') setLocaleValue(s.locale)
    const dueDays = Number(s.paymentDueDays)
    if (Number.isFinite(dueDays) && dueDays > 0) {
      setPaymentDueDays(String(dueDays))
      if (!isQuoteDoc) setDueDate(addDaysInputValue(dueDays, todayInputValue()))
    } else {
      setPaymentDueDays('30')
      if (!isQuoteDoc) setDueDate(addDaysInputValue(30, todayInputValue()))
    }
    const validityDays = Number(s.quoteValidityDays)
    const quoteDays = Number.isFinite(validityDays) && validityDays > 0 ? validityDays : 30
    setQuoteValidityDays(String(quoteDays))
    setValidUntil(addDaysInputValue(quoteDays, todayInputValue()))
  }, [isEdit, settingsState.loading, settings, isQuoteDoc])

  // Populate the form when an existing document is loaded.
  useEffect(() => {
    const inv = invoiceState.data
    if (!isEdit || !inv) return
    defaultsApplied.current = true
    setLoadedInvoice(inv)
    setCustomer(inv.customer ?? null)
    setInvoiceNumber(inv.invoiceNumber ?? '')
    const issue = toDateInputValue(documentIssueDate(inv)) || todayInputValue()
    const due = toDateInputValue(documentDueDate(inv))
    setIssueDate(issue)
    setDueDate(due || issue)
    setValidUntil(due || issue)
    const diff = daysBetween(issue, due || issue)
    if (diff !== null && diff >= 0) {
      setPaymentDueDays(String(diff))
      setQuoteValidityDays(String(diff))
    }
    setCurrency(inv.currency || 'EUR')
    setLocaleValue(inv.locale === 'de' || inv.locale === 'en' ? inv.locale : DEFAULT_LOCALE)
    setRoundingMode(inv.roundingMode === 'total' ? 'total' : 'line')
    setPaymentTerms(inv.paymentTerms ?? '')
    setNotes(inv.notes ?? '')
    setDiscountAmount(inv.discountAmount ?? 0)
    setDiscountPercentage(inv.discountPercentage ?? 0)
    setPricesIncludeTax(inv.pricesIncludeTax ?? false)
    setTaxRate(inv.taxRate ?? 0)
    setItems(
      inv.items.length > 0
        ? inv.items.map((it) => {
            const tax = it.taxes && it.taxes.length > 0 ? it.taxes[0] : null
            return {
              id: it.id,
              productId: it.productId,
              description: it.description,
              quantity: it.quantity,
              unit: it.unit ?? '',
              unitPrice: it.unitPrice,
              taxPercent: tax ? tax.percent : null,
              taxDefinitionId: tax?.taxDefinitionId
            }
          })
        : [newItem()]
    )
  }, [isEdit, invoiceState.data])

  const rateValues = useMemo(() => {
    const set = new Set<number>(COMMON_TAX_RATES)
    for (const def of taxDefs) {
      if (Number.isFinite(def.percent)) set.add(def.percent)
    }
    const fromSettings = Number(String(settings.defaultTaxRate ?? '').replace(',', '.'))
    if (Number.isFinite(fromSettings) && String(settings.defaultTaxRate ?? '') !== '') {
      set.add(fromSettings)
    }
    for (const it of items) {
      if (it.taxPercent !== null && Number.isFinite(it.taxPercent)) set.add(it.taxPercent)
    }
    if (Number.isFinite(taxRate)) set.add(taxRate)
    return [...set].sort((a, b) => a - b)
  }, [taxDefs, settings.defaultTaxRate, items, taxRate])

  const updateItem = (id: string, patch: Partial<LineItemDraft>): void => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  const addProduct = (product: Product): void => {
    const def = product.taxDefinitionId
      ? taxDefs.find((d) => d.id === product.taxDefinitionId)
      : undefined
    itemCounter += 1
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${itemCounter}`,
        productId: product.id,
        description: product.name,
        quantity: 1,
        unit: product.unit ?? '',
        unitPrice: product.unitPrice,
        taxPercent: def ? def.percent : null,
        taxDefinitionId: def?.id
      }
    ])
  }

  const taxSelectValue = (it: LineItemDraft): string => {
    if (it.taxDefinitionId && taxDefs.some((d) => d.id === it.taxDefinitionId)) {
      return `def:${it.taxDefinitionId}`
    }
    if (it.taxPercent !== null) return `rate:${it.taxPercent}`
    return DEFAULT_LOCALE
  }

  const onTaxSelect = (it: LineItemDraft, value: string): void => {
    if (value === DEFAULT_LOCALE) {
      updateItem(it.id, { taxPercent: null, taxDefinitionId: undefined })
      return
    }
    if (value.startsWith('def:')) {
      const defId = value.slice(4)
      const def = taxDefs.find((d) => d.id === defId)
      if (def) updateItem(it.id, { taxPercent: def.percent, taxDefinitionId: def.id })
      return
    }
    if (value.startsWith('rate:')) {
      const percent = Number(value.slice(5))
      updateItem(it.id, { taxPercent: Number.isFinite(percent) ? percent : null, taxDefinitionId: undefined })
    }
  }

  const effectiveDueDate = isQuoteDoc ? validUntil : dueDate
  const parsedDueDays = Number(paymentDueDays)
  const parsedValidityDays = Number(quoteValidityDays)

  const changeIssueDate = (value: string): void => {
    setIssueDate(value)
    if (!value) return
    if (isQuoteDoc) {
      const days = Number.isFinite(parsedValidityDays) && parsedValidityDays >= 0 ? parsedValidityDays : 30
      setValidUntil(addDaysInputValue(days, value))
    } else {
      const days = Number.isFinite(parsedDueDays) && parsedDueDays >= 0 ? parsedDueDays : 30
      setDueDate(addDaysInputValue(days, value))
    }
  }

  const changeTermDays = (raw: string): void => {
    if (isQuoteDoc) {
      setQuoteValidityDays(raw)
      const days = Number(raw)
      if (issueDate && Number.isFinite(days) && days >= 0) setValidUntil(addDaysInputValue(days, issueDate))
    } else {
      setPaymentDueDays(raw)
      const days = Number(raw)
      if (issueDate && Number.isFinite(days) && days >= 0) setDueDate(addDaysInputValue(days, issueDate))
    }
  }

  const resolvedTerms = useMemo(() => {
    if (!paymentTerms.trim()) return ''
    return resolvePaymentTerms(paymentTerms, {
      issueDate,
      dueDate: effectiveDueDate,
      language,
      dateFormat: settings.dateFormat
    })
  }, [paymentTerms, issueDate, effectiveDueDate, language, settings.dateFormat])

  const preview: PreviewInvoice = useMemo(
    () => ({
      invoiceNumber: invoiceNumber.trim() || nextNumberState.data || undefined,
      issueDate,
      dueDate: effectiveDueDate,
      currency: normalizeCurrencyCode(currency || settings.currency),
      customer,
      items: items.map((it) => ({
        description: it.description,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        taxes: it.taxPercent !== null ? [{ percent: it.taxPercent }] : undefined
      })),
      discountAmount,
      discountPercentage,
      taxRate,
      pricesIncludeTax,
      paymentTerms: resolvedTerms || paymentTerms,
      notes,
      company: settings
    }),
    [
      invoiceNumber,
      nextNumberState.data,
      issueDate,
      effectiveDueDate,
      currency,
      settings,
      customer,
      items,
      discountAmount,
      discountPercentage,
      taxRate,
      pricesIncludeTax,
      resolvedTerms,
      paymentTerms,
      notes
    ]
  )

  const previewCurrency = normalizeCurrencyCode(currency || settings.currency)
  const totals = computePreviewTotals(preview)

  const validate = (): string | null => {
    if (!customer) return t.web.form.customerRequired
    if (items.length === 0) return t.web.form.atLeastOneItem
    if (items.some((it) => !it.description.trim())) return t.web.form.itemDescriptionRequired
    if (items.some((it) => !(it.quantity > 0))) return t.web.form.quantityPositive
    return null
  }

  const save = async (): Promise<void> => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      toast.error(validationError)
      return
    }
    setSaving(true)
    setError(null)
    const numberOverride = invoiceNumber.trim()
    const payload: CreateInvoiceRequest = {
      customerId: customer!.id,
      ...(numberOverride ? { invoiceNumber: numberOverride } : {}),
      issueDate,
      dueDate: effectiveDueDate || undefined,
      currency: normalizeCurrencyCode(currency || settings.currency),
      ...(isEdit ? {} : { status: 'draft' }),
      discountAmount,
      discountPercentage,
      taxRate,
      pricesIncludeTax,
      roundingMode,
      locale: localeValue === DEFAULT_LOCALE ? null : localeValue,
      paymentTerms: paymentTerms.trim() ? paymentTerms : undefined,
      notes: notes.trim() ? notes : undefined,
      items: items.map((it) => ({
        productId: it.productId,
        description: it.description.trim(),
        quantity: it.quantity,
        unit: it.unit?.trim() ? it.unit.trim() : undefined,
        unitPrice: it.unitPrice,
        taxes:
          it.taxPercent !== null
            ? [
                {
                  percent: it.taxPercent,
                  ...(it.taxDefinitionId ? { taxDefinitionId: it.taxDefinitionId } : {})
                }
              ]
            : undefined
      }))
    }
    try {
      const saved =
        isEdit && invoiceId
          ? await updateInvoice({ id: invoiceId, ...payload })
          : isQuoteDoc
            ? await createQuote(payload)
            : await createInvoice(payload)
      const successMessage = isQuoteDoc
        ? t.web.form.savedQuote
        : isCreditNoteDoc
          ? t.web.form.savedCreditNote
          : t.web.form.savedInvoice
      toast.success(successMessage)
      emitPluginEvent(isEdit ? 'onInvoiceUpdated' : 'onInvoiceCreated', { invoice: saved })
      onDone(saved)
    } catch (err) {
      const message = apiErrorMessage(err)
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  if (!allowed) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">{t.nav.invoices}</h1>
        <Card className="border">
          <EmptyState title={t.web.errors.noPermission} />
        </Card>
      </div>
    )
  }

  if (isEdit && invoiceState.loading) {
    return <Loading label={t.common.loading} className="py-20" />
  }
  if (isEdit && invoiceState.error) {
    return <ErrorState message={invoiceState.error} onRetry={invoiceState.reload} />
  }

  const title = isQuoteDoc
    ? isEdit
      ? t.web.form.editQuoteTitle
      : t.web.form.newQuoteTitle
    : isCreditNoteDoc
      ? t.web.form.editCreditNoteTitle
      : isEdit
        ? t.web.form.editInvoiceTitle
        : t.web.form.newInvoiceTitle

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onCancel} aria-label={t.common.back}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold">{title}</h1>
            <p className="text-sm text-muted-foreground">{t.web.form.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            className="xl:hidden"
            onClick={() => setPreviewOpen(true)}
            disabled={saving}
          >
            <Eye className="h-4 w-4" />
            {t.web.form.preview}
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4" />
            {saving ? t.web.form.saving : t.web.form.saveDocument}
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_340px_480px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.web.form.customer}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Label className="mb-2 block">{t.web.form.customer}</Label>
                  <CustomerSearch customer={customer} onChange={setCustomer} />
                </div>
                <Button variant="outline" onClick={() => setCreateCustomerOpen(true)}>
                  <Plus className="h-4 w-4" />
                  {t.web.form.newCustomer}
                </Button>
              </div>
              {customer && (
                <div className="rounded-md bg-muted/50 p-3 text-sm">
                  <p className="font-medium">{customer.name}</p>
                  {customer.email && <p className="text-muted-foreground">{customer.email}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.web.form.items}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-end">
                <ProductSearch onSelect={addProduct} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="min-w-[200px] pb-2 font-medium">{t.web.form.itemDescription}</th>
                      <th className="w-20 pb-2 text-right font-medium">{t.web.form.quantity}</th>
                      <th className="w-20 pb-2 font-medium">{t.web.form.unit}</th>
                      <th className="w-28 pb-2 text-right font-medium">{t.web.form.unitPrice}</th>
                      <th className="w-36 pb-2 font-medium">{t.web.form.taxRate}</th>
                      <th className="w-28 pb-2 text-right font-medium">{t.web.detail.total}</th>
                      <th className="w-10 pb-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id} className="border-b">
                        <td className="py-2 pr-2">
                          <Input
                            value={it.description}
                            onChange={(e) => updateItem(it.id, { description: e.target.value })}
                            placeholder={t.web.form.itemDescription}
                            className="h-8"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            type="number"
                            min={0}
                            step="any"
                            value={it.quantity}
                            onChange={(e) =>
                              updateItem(it.id, { quantity: Number(e.target.value) })
                            }
                            className="h-8 text-right"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Input
                            value={it.unit ?? ''}
                            onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                            className="h-8"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <MoneyInput
                            value={it.unitPrice}
                            onChange={(v) => updateItem(it.id, { unitPrice: v })}
                            className="h-8 text-right"
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <Select
                            value={taxSelectValue(it)}
                            onValueChange={(v) => onTaxSelect(it, v)}
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value={DEFAULT_LOCALE}>{t.web.form.defaultTax}</SelectItem>
                              {taxDefs.map((def) => (
                                <SelectItem key={`def:${def.id}`} value={`def:${def.id}`}>
                                  {def.name ?? def.code ?? `${def.percent} %`} ({def.percent} %)
                                </SelectItem>
                              ))}
                              {rateValues.map((rate) => (
                                <SelectItem key={`rate:${rate}`} value={`rate:${rate}`}>
                                  {rate} %
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-2 pr-2 text-right font-medium">
                          {formatMoney(it.quantity * it.unitPrice, previewCurrency)}
                        </td>
                        <td className="py-2 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                            aria-label={t.web.form.removeItem}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setItems((prev) => [...prev, newItem()])}
              >
                <Plus className="h-4 w-4" />
                {t.web.form.addItem}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.web.form.documentDetails}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <div className="grid gap-2">
                  <Label htmlFor="document-number">{t.web.form.invoiceNumber}</Label>
                  <Input
                    id="document-number"
                    value={invoiceNumber}
                    onChange={(e) => setInvoiceNumber(e.target.value)}
                    placeholder={
                      isEdit
                        ? undefined
                        : nextNumberState.loading
                          ? t.web.form.loadingNumber
                          : nextNumberState.data || undefined
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    {t.web.form.nextNumber}: {nextNumberState.loading ? t.web.form.loadingNumber : nextNumberState.data || '—'}
                    {' · '}
                    {t.web.form.invoiceNumberOverrideHint}
                  </p>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="document-currency">{t.web.form.currency}</Label>
                  <Input
                    id="document-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                    maxLength={3}
                    placeholder="EUR"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <div className="grid gap-2">
                  <Label htmlFor="issue-date">{t.web.form.issueDate}</Label>
                  <Input
                    id="issue-date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => changeIssueDate(e.target.value)}
                  />
                </div>
                {isQuoteDoc ? (
                  <div className="grid gap-2">
                    <Label htmlFor="valid-until">{t.web.form.validUntil}</Label>
                    <Input
                      id="valid-until"
                      type="date"
                      value={validUntil}
                      onChange={(e) => {
                        setValidUntil(e.target.value)
                        const diff = daysBetween(issueDate, e.target.value)
                        if (diff !== null && diff >= 0) setQuoteValidityDays(String(diff))
                      }}
                    />
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Label htmlFor="due-date">{t.web.form.dueDate}</Label>
                    <Input
                      id="due-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => {
                        setDueDate(e.target.value)
                        const diff = daysBetween(issueDate, e.target.value)
                        if (diff !== null && diff >= 0) setPaymentDueDays(String(diff))
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-1">
                <div className="grid gap-2">
                  <Label htmlFor="term-days">
                    {isQuoteDoc ? t.web.form.quoteValidityDays : t.web.form.paymentTermsDays}
                  </Label>
                  <Input
                    id="term-days"
                    type="number"
                    min={0}
                    value={isQuoteDoc ? quoteValidityDays : paymentDueDays}
                    onChange={(e) => changeTermDays(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="document-locale">{t.web.form.locale}</Label>
                  <Select value={localeValue} onValueChange={setLocaleValue}>
                    <SelectTrigger id="document-locale">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={DEFAULT_LOCALE}>{t.web.form.localeDefault}</SelectItem>
                      <SelectItem value="de">Deutsch</SelectItem>
                      <SelectItem value="en">English</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="document-rounding">{t.web.form.roundingMode}</Label>
                  <Select
                    value={roundingMode}
                    onValueChange={(v) => setRoundingMode(v === 'total' ? 'total' : 'line')}
                  >
                    <SelectTrigger id="document-rounding">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="line">{t.web.form.roundingLine}</SelectItem>
                      <SelectItem value="total">{t.web.form.roundingTotal}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="payment-terms">{t.web.form.paymentTerms}</Label>
                <Input
                  id="payment-terms"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder={t.web.form.paymentTermsPlaceholder}
                />
                {resolvedTerms && resolvedTerms !== paymentTerms && (
                  <p className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
                    {resolvedTerms}
                  </p>
                )}
              </div>
              <div className="grid gap-2">
                <Label htmlFor="invoice-notes">{t.web.form.notes}</Label>
                <Textarea
                  id="invoice-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.web.form.notesPlaceholder}
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>

          {hasFormSections && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t.web.form.pluginSections}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <PluginSlot
                  name="invoiceFormSections"
                  props={{ documentType: effectiveDocType, invoice: loadedInvoice }}
                />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.web.form.totals}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="discount-amount">{t.web.form.discountAmount}</Label>
                  <MoneyInput
                    id="discount-amount"
                    value={discountAmount}
                    onChange={setDiscountAmount}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="discount-percent">{t.web.form.discountPercent}</Label>
                  <MoneyInput
                    id="discount-percent"
                    value={discountPercentage}
                    onChange={setDiscountPercentage}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="tax-rate">{t.web.form.defaultTaxRate}</Label>
                <Select
                  value={String(taxRate)}
                  onValueChange={(v) => {
                    const n = Number(v)
                    if (Number.isFinite(n)) setTaxRate(n)
                  }}
                >
                  <SelectTrigger id="tax-rate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {rateValues.map((rate) => (
                      <SelectItem key={rate} value={String(rate)}>
                        {rate} %
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={pricesIncludeTax}
                  onCheckedChange={(v) => setPricesIncludeTax(!!v)}
                />
                {t.web.form.pricesIncludeTax}
              </label>

              <Separator />

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t.web.form.subtotal}</span>
                  <span>{formatMoney(totals.subtotal, previewCurrency)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t.web.form.discount}</span>
                    <span>-{formatMoney(totals.discountAmount, previewCurrency)}</span>
                  </div>
                )}
                {totals.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t.web.form.tax}</span>
                    <span>{formatMoney(totals.taxAmount, previewCurrency)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>{t.web.form.total}</span>
                  <span>{formatMoney(totals.total, previewCurrency)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {taxDefs.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t.web.form.taxDefinitions}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {taxDefs
                    .map((def) => `${def.name ?? def.code ?? t.web.form.taxRate} (${def.percent} %)`)
                    .join(', ')}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Inline-Live-Vorschau, nur ab Breakpoint xl. Unterhalb bleibt Button + Modal. */}
        <div className="hidden xl:block">
          <div className="sticky top-6">
            <InvoicePreviewPanel invoice={preview} />
          </div>
        </div>
      </div>

      <CustomerFormDialog
        open={createCustomerOpen}
        onOpenChange={setCreateCustomerOpen}
        onSaved={(c) => setCustomer(c)}
      />

      <InvoicePreview open={previewOpen} onOpenChange={setPreviewOpen} invoice={preview} />
    </div>
  )
}
