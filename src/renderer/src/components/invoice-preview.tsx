import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { formatMoney, formatDate } from '@/lib/format'
import type { Customer, SettingsMap } from '@/api/types'

export interface PreviewLine {
  description: string
  quantity: number
  unit?: string
  unitPrice: number
  taxes?: Array<{ percent: number; included?: boolean }>
}

export interface PreviewInvoice {
  invoiceNumber?: string
  issueDate?: string
  dueDate?: string
  currency: string
  customer?: Customer | null
  items: PreviewLine[]
  discountAmount: number
  discountPercentage: number
  taxRate: number
  pricesIncludeTax: boolean
  paymentTerms?: string
  notes?: string
  company?: SettingsMap
}

export interface PreviewTotals {
  subtotal: number
  discountAmount: number
  taxAmount: number
  total: number
}

export function computePreviewTotals(inv: PreviewInvoice): PreviewTotals {
  const subtotal = inv.items.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0)
  const discountAmount =
    inv.discountPercentage > 0 ? (subtotal * inv.discountPercentage) / 100 : inv.discountAmount
  const taxable = Math.max(0, subtotal - discountAmount)

  const hasPerLineTaxes = inv.items.some((it) => it.taxes && it.taxes.length > 0)

  let taxAmount = 0
  if (hasPerLineTaxes) {
    for (const it of inv.items) {
      const lineTotal = it.quantity * it.unitPrice
      const rate = it.taxes?.[0]?.percent ?? inv.taxRate
      if (inv.pricesIncludeTax || it.taxes?.[0]?.included) {
        taxAmount += lineTotal - lineTotal / (1 + rate / 100)
      } else {
        taxAmount += (lineTotal * rate) / 100
      }
    }
  } else if (inv.taxRate > 0) {
    if (inv.pricesIncludeTax) {
      taxAmount = taxable - taxable / (1 + inv.taxRate / 100)
    } else {
      taxAmount = (taxable * inv.taxRate) / 100
    }
  }

  const total = inv.pricesIncludeTax && !hasPerLineTaxes ? taxable : taxable + taxAmount
  return { subtotal, discountAmount, taxAmount, total }
}

export function InvoicePreview({
  open,
  onOpenChange,
  invoice
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoice: PreviewInvoice | null
}): React.JSX.Element {
  if (!invoice) return <></>
  const totals = computePreviewTotals(invoice)
  const company = invoice.company
  const currency = invoice.currency || company?.currency || 'EUR'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-3xl gap-0 p-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle>Vorschau</DialogTitle>
          <DialogDescription>So wird die Rechnung ausgestellt.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[70vh]">
          <div className="space-y-6 p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-lg font-semibold">{company?.companyName || 'Ihr Unternehmen'}</p>
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {company?.companyAddress}
                  {company?.companyCity || company?.companyPostalCode
                    ? `\n${[company.companyPostalCode, company.companyCity].filter(Boolean).join(' ')}`
                    : ''}
                </p>
                {company?.companyEmail && (
                  <p className="text-sm text-muted-foreground">{company.companyEmail}</p>
                )}
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold">Rechnung</p>
                <p className="text-sm text-muted-foreground">
                  {invoice.invoiceNumber || '—'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Rechnung an
                </p>
                <p className="text-sm font-medium">{invoice.customer?.name || '—'}</p>
                {invoice.customer?.address && (
                  <p className="whitespace-pre-line text-sm text-muted-foreground">
                    {invoice.customer.address}
                  </p>
                )}
                {invoice.customer?.city && (
                  <p className="text-sm text-muted-foreground">
                    {[invoice.customer.postalCode, invoice.customer.city].filter(Boolean).join(' ')}
                  </p>
                )}
                {invoice.customer?.taxId && (
                  <p className="text-sm text-muted-foreground">UID: {invoice.customer.taxId}</p>
                )}
              </div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between gap-6">
                  <span className="text-muted-foreground">Rechnungsdatum</span>
                  <span>{formatDate(invoice.issueDate)}</span>
                </div>
                <div className="flex justify-between gap-6">
                  <span className="text-muted-foreground">Fällig am</span>
                  <span>{formatDate(invoice.dueDate)}</span>
                </div>
              </div>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="pb-2 font-medium">Beschreibung</th>
                  <th className="pb-2 text-right font-medium">Menge</th>
                  <th className="pb-2 text-right font-medium">Einzelpreis</th>
                  <th className="pb-2 text-right font-medium">Gesamt</th>
                </tr>
              </thead>
              <tbody>
                {invoice.items.map((it, i) => (
                  <tr key={i} className="border-b">
                    <td className="py-2">
                      {it.description}
                      {it.taxes && it.taxes.length > 0 && (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {it.taxes.map((t) => `${t.percent} %`).join(' + ')}
                        </span>
                      )}
                    </td>
                    <td className="py-2 text-right">{it.quantity}</td>
                    <td className="py-2 text-right">{formatMoney(it.unitPrice, currency)}</td>
                    <td className="py-2 text-right font-medium">
                      {formatMoney(it.quantity * it.unitPrice, currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="ml-auto w-64 space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Zwischensumme</span>
                <span>{formatMoney(totals.subtotal, currency)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Rabatt</span>
                  <span>-{formatMoney(totals.discountAmount, currency)}</span>
                </div>
              )}
              {totals.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Umsatzsteuer</span>
                  <span>{formatMoney(totals.taxAmount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-1 text-base font-semibold">
                <span>Gesamt</span>
                <span>{formatMoney(totals.total, currency)}</span>
              </div>
            </div>

            {invoice.paymentTerms && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Zahlungsbedingungen
                </p>
                <p className="text-sm">{invoice.paymentTerms}</p>
              </div>
            )}
            {invoice.notes && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Notizen
                </p>
                <p className="whitespace-pre-line text-sm">{invoice.notes}</p>
              </div>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}