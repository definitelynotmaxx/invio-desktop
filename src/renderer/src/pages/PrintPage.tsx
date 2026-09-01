import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Printer, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { fetchInvoice, fetchSettings, apiErrorMessage } from '@/api'
import type { InvoiceWithDetails, SettingsMap } from '@/api/types'
import { formatMoney, formatDate } from '@/lib/format'

export function PrintPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [invoice, setInvoice] = useState<InvoiceWithDetails | null>(null)
  const [company, setCompany] = useState<SettingsMap | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    Promise.all([fetchInvoice(id), fetchSettings().catch(() => null)])
      .then(([inv, settings]) => {
        if (cancelled) return
        setInvoice(inv)
        setCompany(settings)
        setTimeout(() => window.print(), 400)
      })
      .catch((err) => {
        if (!cancelled) setError(apiErrorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  useEffect(() => {
    const onAfterPrint = (): void => navigate('/invoices', { replace: true })
    window.addEventListener('afterprint', onAfterPrint)
    return () => window.removeEventListener('afterprint', onAfterPrint)
  }, [navigate])

  if (error) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6">
        <p className="text-sm text-destructive">{error}</p>
        <Button onClick={() => navigate('/invoices')}>
          <ArrowLeft className="h-4 w-4" /> Zurück zu den Rechnungen
        </Button>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-muted/40 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl space-y-4 print:max-w-none">
        <div className="flex items-center justify-between print:hidden">
          <Button variant="outline" onClick={() => navigate('/invoices')}>
            <ArrowLeft className="h-4 w-4" /> Zurück
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Drucken
          </Button>
        </div>

        <div className="rounded-lg border bg-white p-8 text-slate-900 shadow-sm print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-lg font-semibold">{company?.companyName || 'Ihr Unternehmen'}</p>
              <p className="whitespace-pre-line text-sm text-slate-600">
                {company?.companyAddress}
                {company?.companyCity || company?.companyPostalCode
                  ? `\n${[company.companyPostalCode, company.companyCity].filter(Boolean).join(' ')}`
                  : ''}
              </p>
              {company?.companyEmail && (
                <p className="text-sm text-slate-600">{company.companyEmail}</p>
              )}
              {company?.companyPhone && (
                <p className="text-sm text-slate-600">{company.companyPhone}</p>
              )}
              {company?.companyTaxId && (
                <p className="text-sm text-slate-600">USt-ID: {company.companyTaxId}</p>
              )}
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold">Rechnung</p>
              <p className="text-sm text-slate-600">{invoice.invoiceNumber || '—'}</p>
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-6">
            <div>
              <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                Rechnung an
              </p>
              <p className="text-sm font-medium">{invoice.customer?.name || '—'}</p>
              {invoice.customer?.address && (
                <p className="whitespace-pre-line text-sm text-slate-600">
                  {invoice.customer.address}
                </p>
              )}
              {invoice.customer?.city && (
                <p className="text-sm text-slate-600">
                  {[invoice.customer.postalCode, invoice.customer.city].filter(Boolean).join(' ')}
                </p>
              )}
              {invoice.customer?.taxId && (
                <p className="text-sm text-slate-600">UID: {invoice.customer.taxId}</p>
              )}
            </div>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between gap-6">
                <span className="text-slate-500">Rechnungsdatum</span>
                <span>{formatDate(invoice.issueDate)}</span>
              </div>
              <div className="flex justify-between gap-6">
                <span className="text-slate-500">Fällig am</span>
                <span>{formatDate(invoice.dueDate)}</span>
              </div>
              {invoice.paymentTerms && (
                <div className="flex justify-between gap-6">
                  <span className="text-slate-500">Zahlungsbedingungen</span>
                  <span className="text-right">{invoice.paymentTerms}</span>
                </div>
              )}
            </div>
          </div>

          <table className="mt-8 w-full text-sm">
            <thead>
              <tr className="border-b border-slate-300 text-left text-slate-500">
                <th className="pb-2 font-medium">Beschreibung</th>
                <th className="pb-2 text-right font-medium">Menge</th>
                <th className="pb-2 text-right font-medium">Einheit</th>
                <th className="pb-2 text-right font-medium">Einzelpreis</th>
                <th className="pb-2 text-right font-medium">MwSt.</th>
                <th className="pb-2 text-right font-medium">Gesamt</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((it) => (
                <tr key={it.id} className="border-b border-slate-200">
                  <td className="py-2">{it.description}</td>
                  <td className="py-2 text-right">{it.quantity}</td>
                  <td className="py-2 text-right">{it.unit ?? ''}</td>
                  <td className="py-2 text-right">{formatMoney(it.unitPrice)}</td>
                  <td className="py-2 text-right">
                    {it.taxes && it.taxes.length > 0
                      ? `${it.taxes.map((t) => t.percent).join(' + ')} %`
                      : ''}
                  </td>
                  <td className="py-2 text-right font-medium">
                    {formatMoney(it.quantity * it.unitPrice)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ml-auto mt-4 w-64 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Zwischensumme</span>
              <span>{formatMoney(invoice.subtotal)}</span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Rabatt</span>
                <span>-{formatMoney(invoice.discountAmount)}</span>
              </div>
            )}
            {invoice.taxAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-500">Umsatzsteuer</span>
                <span>{formatMoney(invoice.taxAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-300 pt-1 text-base font-semibold">
              <span>Gesamt</span>
              <span>{formatMoney(invoice.total)}</span>
            </div>
          </div>

          {invoice.notes && (
            <div className="mt-6">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Notizen</p>
              <p className="whitespace-pre-line text-sm">{invoice.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}