import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react'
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
import { InvoicePreview, computePreviewTotals, type PreviewInvoice } from '@/components/invoice-preview'
import { MoneyInput } from '@/components/money-input'
import { Loading } from '@/components/loading'
import { apiErrorMessage, createInvoice, updateInvoice, fetchInvoice, fetchSettings, fetchTaxDefinitions, fetchCustomer } from '@/api'
import type {
  CreateInvoiceRequest,
  Customer,
  Product,
  SettingsMap,
  TaxDefinition,
  InvoiceWithDetails
} from '@/api/types'
import { todayInputValue, addDaysInputValue, formatMoney, normalizeCurrencyCode } from '@/lib/format'
import { useAsync } from '@/lib/hooks'
import { toast } from 'sonner'

const COMMON_TAX_RATES = [0, 5, 7, 10, 13, 16, 19, 20, 21, 22, 25, 27]

interface LineItemDraft {
  id: string
  productId?: string
  description: string
  quantity: number
  unit?: string
  unitPrice: number
  taxPercent: number | null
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
  initialCustomerId,
  onDone,
  onCancel
}: {
  mode: 'create' | 'edit'
  invoiceId?: string
  initialCustomerId?: string
  onDone: (invoice: InvoiceWithDetails) => void
  onCancel: () => void
}): React.JSX.Element {
  const isEdit = mode === 'edit'

  const settingsState = useAsync<SettingsMap>(fetchSettings, [])
  const taxDefsState = useAsync<TaxDefinition[]>(fetchTaxDefinitions, [])

  const [customer, setCustomer] = useState<Customer | null>(null)
  const [issueDate, setIssueDate] = useState(todayInputValue())
  const [dueDate, setDueDate] = useState(addDaysInputValue(30))
  const [editCurrency, setEditCurrency] = useState<string | undefined>(undefined)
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
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!initialCustomerId || customer || isEdit) return
    let cancelled = false
    fetchCustomer(initialCustomerId)
      .then((c) => {
        if (!cancelled) setCustomer(c)
      })
      .catch(() => {
        /* ignorieren – Kunde kann manuell gewählt werden */
      })
    return () => {
      cancelled = true
    }
  }, [initialCustomerId, customer, isEdit])

  useEffect(() => {
    if (!settingsState.data || loaded) return
    const s = settingsState.data
    if (s.defaultTaxRate) {
      const n = Number(String(s.defaultTaxRate).replace(',', '.'))
      if (Number.isFinite(n)) setTaxRate(n)
    }
    if (s.defaultPricesIncludeTax) setPricesIncludeTax(s.defaultPricesIncludeTax === 'true')
    if (s.paymentTerms) setPaymentTerms(s.paymentTerms)
    if (s.defaultNotes) setNotes(s.defaultNotes)
    setLoaded(true)
  }, [settingsState.data, loaded])

  useEffect(() => {
    if (!isEdit || !invoiceId) return
    let cancelled = false
    fetchInvoice(invoiceId)
      .then((inv) => {
        if (cancelled) return
        setCustomer(inv.customer ?? null)
        setIssueDate((inv.issue_date ?? inv.issueDate ?? todayInputValue()).slice(0, 10))
        setDueDate((inv.due_date ?? inv.dueDate ?? '').slice(0, 10))
        setEditCurrency(inv.currency)
        setPaymentTerms(inv.paymentTerms ?? '')
        setNotes(inv.notes ?? '')
        setDiscountAmount(inv.discountAmount ?? 0)
        setDiscountPercentage(inv.discountPercentage ?? 0)
        setPricesIncludeTax(inv.pricesIncludeTax ?? false)
        setTaxRate(inv.taxRate ?? 0)
        setItems(
          inv.items.map((it) => ({
            id: it.id,
            productId: it.productId,
            description: it.description,
            quantity: it.quantity,
            unit: it.unit ?? '',
            unitPrice: it.unitPrice,
            taxPercent: it.taxes && it.taxes.length > 0 ? it.taxes[0].percent : null
          }))
        )
      })
      .catch((err) => setError(apiErrorMessage(err)))
      .finally(() => setLoaded(true))
    return () => {
      cancelled = true
    }
  }, [isEdit, invoiceId])

  const updateItem = (id: string, patch: Partial<LineItemDraft>): void => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  const addProduct = (product: Product): void => {
    setItems((prev) => [
      ...prev,
      {
        id: `item-${Date.now()}-${itemCounter++}`,
        productId: product.id,
        description: product.name,
        quantity: 1,
        unit: product.unit ?? '',
        unitPrice: product.unitPrice,
        taxPercent: null
      }
    ])
  }

  const preview: PreviewInvoice = useMemo(
    () => ({
      invoiceNumber: undefined,
      issueDate,
      dueDate,
      currency: settingsState.data?.currency ?? '',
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
      paymentTerms,
      notes,
      company: settingsState.data ?? undefined
    }),
    [customer, issueDate, dueDate, items, discountAmount, discountPercentage, taxRate, pricesIncludeTax, paymentTerms, notes, settingsState.data]
  )

  const totals = computePreviewTotals(preview)

  const validate = (): string | null => {
    if (!customer) return 'Bitte einen Kunden auswählen.'
    if (items.length === 0) return 'Mindestens eine Position erforderlich.'
    if (items.some((it) => !it.description.trim())) return 'Jede Position benötigt eine Beschreibung.'
    if (items.some((it) => it.quantity <= 0)) return 'Die Menge muss größer als 0 sein.'
    return null
  }

  const save = async (): Promise<void> => {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setSaving(true)
    setError(null)
    const payload: CreateInvoiceRequest = {
      customerId: customer!.id,
      issueDate,
      dueDate: dueDate || undefined,
      currency: normalizeCurrencyCode(
        isEdit ? (editCurrency ?? settingsState.data?.currency) : settingsState.data?.currency
      ),
      status: 'draft',
      discountAmount,
      discountPercentage,
      taxRate,
      pricesIncludeTax,
      roundingMode: 'line',
      paymentTerms: paymentTerms || undefined,
      notes: notes || undefined,
      items: items.map((it) => ({
        productId: it.productId,
        description: it.description.trim(),
        quantity: it.quantity,
        unit: it.unit || undefined,
        unitPrice: it.unitPrice,
        taxes: it.taxPercent !== null ? [{ percent: it.taxPercent }] : undefined
      }))
    }
    try {
      const saved = isEdit && invoiceId
        ? await updateInvoice({ id: invoiceId, ...payload })
        : await createInvoice(payload)
      toast.success(isEdit ? 'Rechnung aktualisiert.' : 'Rechnung erstellt.')
      onDone(saved)
    } catch (err) {
      setError(apiErrorMessage(err))
      toast.error(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const loadingInitial = (!isEdit && settingsState.loading) || (isEdit && !loaded)

  if (loadingInitial) {
    return <Loading label="Rechnung wird geladen…" className="py-20" />
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onCancel} aria-label="Zurück">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-semibold">
              {isEdit ? 'Rechnung bearbeiten' : 'Neue Rechnung'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {isEdit ? 'Rechnung ' + (invoiceId ?? '') : 'Erstellen Sie eine neue Rechnung'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setPreviewOpen(true)} disabled={saving}>
            <Eye className="h-4 w-4" />
            Vorschau
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4" />
            {isEdit ? 'Speichern' : 'Rechnung speichern'}
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Kunde</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Label className="mb-2 block">Kunde</Label>
                  <CustomerSearch customer={customer} onChange={setCustomer} />
                </div>
                <Button variant="outline" onClick={() => setCreateCustomerOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Neu
                </Button>
              </div>
              {customer && (
                <div className="rounded-md bg-muted/50 p-3 text-sm">
                  <p className="font-medium">{customer.name}</p>
                  {customer.email && <p className="text-muted-foreground">{customer.email}</p>}
                  {customer.taxId && <p className="text-muted-foreground">UID: {customer.taxId}</p>}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Positionen</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-end">
                <ProductSearch onSelect={addProduct} />
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="min-w-[220px] pb-2 font-medium">Beschreibung</th>
                      <th className="w-20 pb-2 text-right font-medium">Menge</th>
                      <th className="w-20 pb-2 font-medium">Einheit</th>
                      <th className="w-28 pb-2 text-right font-medium">Einzelpreis</th>
                      <th className="w-28 pb-2 font-medium">MwSt.</th>
                      <th className="w-28 pb-2 text-right font-medium">Gesamt</th>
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
                            placeholder="Beschreibung"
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
                            placeholder="Stk."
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
                            value={it.taxPercent === null ? 'inherit' : String(it.taxPercent)}
                            onValueChange={(v) =>
                              updateItem(it.id, {
                                taxPercent: v === 'inherit' ? null : Number(v)
                              })
                            }
                          >
                            <SelectTrigger className="h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="inherit">Standard</SelectItem>
                              {COMMON_TAX_RATES.map((rate) => (
                                <SelectItem key={rate} value={String(rate)}>
                                  {rate} %
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-2 pr-2 text-right font-medium">
                          {formatMoney(it.quantity * it.unitPrice)}
                        </td>
                        <td className="py-2 text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() =>
                              setItems((prev) => prev.filter((x) => x.id !== it.id))
                            }
                            aria-label="Position entfernen"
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
                Position hinzufügen
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Weitere Angaben</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="issue-date">Rechnungsdatum</Label>
                  <Input
                    id="issue-date"
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="due-date">Fälligkeitsdatum</Label>
                  <Input
                    id="due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="payment-terms">Zahlungsbedingungen</Label>
                <Input
                  id="payment-terms"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="z.B. Zahlbar innerhalb von 30 Tagen"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="invoice-notes">Notizen</Label>
                <Textarea
                  id="invoice-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Zusätzliche Hinweise für den Kunden…"
                  rows={3}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Beträge</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="discount-amount">Rabatt (Betrag)</Label>
                  <MoneyInput
                    id="discount-amount"
                    value={discountAmount}
                    onChange={setDiscountAmount}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="discount-percent">Rabatt (%)</Label>
                  <MoneyInput
                    id="discount-percent"
                    value={discountPercentage}
                    onChange={setDiscountPercentage}
                  />
                </div>
              </div>

              <div className="grid gap-2">
                <Label htmlFor="tax-rate">Standard-MwSt. (%)</Label>
                <Select value={String(taxRate)} onValueChange={(v) => setTaxRate(Number(v))}>
                  <SelectTrigger id="tax-rate">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COMMON_TAX_RATES.map((rate) => (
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
                Preise inklusive MwSt.
              </label>

              <Separator />

              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Zwischensumme</span>
                  <span>{formatMoney(totals.subtotal)}</span>
                </div>
                {totals.discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rabatt</span>
                    <span>-{formatMoney(totals.discountAmount)}</span>
                  </div>
                )}
                {totals.taxAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">MwSt.</span>
                    <span>{formatMoney(totals.taxAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>Gesamt</span>
                  <span>{formatMoney(totals.total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {taxDefsState.data && taxDefsState.data.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Steuersätze</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {taxDefsState.data.map((t) => `${t.name ?? t.code ?? 'Steuer'} (${t.percent} %)`).join(', ')}
                </p>
              </CardContent>
            </Card>
          )}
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
