import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Mail, Phone, Building2, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { fetchCustomer, fetchCustomerInvoices } from '@/api'
import type { Customer, Invoice } from '@/api/types'
import { useAsync } from '@/lib/hooks'
import { formatMoney, formatDate } from '@/lib/format'

export function CustomerDetailPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const customerState = useAsync<Customer>(() => fetchCustomer(id!), [id])
  const invoicesState = useAsync<Invoice[]>(() => fetchCustomerInvoices(id!), [id])

  if (customerState.loading) return <PageLoading />
  if (customerState.error || !customerState.data)
    return <ErrorState message={customerState.error ?? 'Kunde nicht gefunden'} />

  const customer = customerState.data
  const invoices = invoicesState.data ?? []
  const totalBilled = invoices.reduce((sum, i) => sum + i.total, 0)
  const currency = invoices[0]?.currency ?? 'EUR'
  const openInvoices = invoices.filter((i) => i.status === 'sent')

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" className="gap-2" onClick={() => window.history.back()}>
        <ArrowLeft className="h-4 w-4" /> Zurück
      </Button>

      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{customer.name}</h1>
          <p className="text-sm text-muted-foreground">
            {customer.customerNumber ? `Kundennummer ${customer.customerNumber} · ` : ''}
            seit {formatDate(customer.createdAt)}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link to={`/invoices/new?customer=${customer.id}`}>Rechnung erstellen</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Kontaktdaten</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {customer.contactName && (
              <p className="font-medium">{customer.contactName}</p>
            )}
            <p className="whitespace-pre-line text-muted-foreground">
              {customer.address}
              {customer.city || customer.postalCode
                ? `\n${[customer.postalCode, customer.city].filter(Boolean).join(' ')}`
                : ''}
              {customer.countryCode ? `\n${customer.countryCode}` : ''}
            </p>
            {customer.email && (
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <a href={`mailto:${customer.email}`} className="hover:underline">
                  {customer.email}
                </a>
              </p>
            )}
            {customer.phone && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                {customer.phone}
              </p>
            )}
            {customer.taxId && (
              <p className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                UID: {customer.taxId}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Rechnungen</CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <EmptyState title="Keine Rechnungen" description="Für diesen Kunden existieren noch keine Rechnungen." />
            ) : (
              <div className="divide-y">
                {invoices
                  .slice()
                  .sort(
                    (a, b) =>
                      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
                  )
                  .map((inv) => (
                    <Link
                      key={inv.id}
                      to={`/invoices/${inv.id}/edit`}
                      className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {inv.invoiceNumber || 'Ohne Nummer'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(inv.issue_date ?? inv.issueDate)} · fällig am{' '}
                            {formatDate(inv.due_date ?? inv.dueDate)}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-medium">
                          {formatMoney(inv.total, inv.currency)}
                        </span>
                        <StatusBadge status={inv.status} dueDate={inv.dueDate} />
                      </div>
                    </Link>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Offene Rechnungen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{openInvoices.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Rechnungen gesamt
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{invoices.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Umsatz gesamt
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{formatMoney(totalBilled, currency)}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}