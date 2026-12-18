import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Building2,
  FileText,
  Mail,
  Pencil,
  Phone,
  Trash2
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { CustomerFormDialog } from '@/components/customer-form-dialog'
import {
  apiErrorMessage,
  deleteCustomer,
  fetchCustomer,
  fetchCustomerInvoices,
  fetchQuotes
} from '@/api'
import type { Customer, Invoice } from '@/api/types'
import { useCan } from '@/store/authStore'
import { useAsync } from '@/lib/hooks'
import { formatDate, formatMoney, normalizeCurrencyCode } from '@/lib/format'
import { countryOptionLabel } from '@/lib/countries'
import { documentDueDate, documentIssueDate, isQuote, signedTotal } from '@/lib/documents'
import { useTranslation } from '@/lib/i18n'
import { PluginSlot, useHasPluginSlot } from '@/plugins'

export function CustomerDetailPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t, language } = useTranslation()
  const can = useCan()
  const canRead = can('customers', 'read')
  const canUpdate = can('customers', 'update')
  const canDelete = can('customers', 'delete')
  const canCreateInvoice = can('invoices', 'create')
  const canCreateQuote = can('quotes', 'create')
  const hasPluginSections = useHasPluginSlot('customerDetailSections')

  const customerState = useAsync<Customer>(
    () =>
      canRead
        ? fetchCustomer(id!).catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve(null as unknown as Customer),
    [id, canRead]
  )
  const invoicesState = useAsync<Invoice[]>(
    () =>
      canRead
        ? fetchCustomerInvoices(id!).catch(() => [] as Invoice[])
        : Promise.resolve([] as Invoice[]),
    [id, canRead]
  )
  const quotesState = useAsync<Invoice[]>(
    () =>
      canRead
        ? fetchQuotes()
            .then((list) => list.filter((q) => q.customerId === id))
            .catch(() => [] as Invoice[])
        : Promise.resolve([] as Invoice[]),
    [id, canRead]
  )

  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const documents = useMemo(
    () => [...(invoicesState.data ?? []), ...(quotesState.data ?? [])],
    [invoicesState.data, quotesState.data]
  )

  const currencyTotals = useMemo(() => {
    const map = new Map<string, number>()
    for (const doc of documents) {
      const code = normalizeCurrencyCode(doc.currency)
      map.set(code, (map.get(code) ?? 0) + signedTotal(doc))
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [documents])

  if (!canRead) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/customers')}>
          <ArrowLeft className="h-4 w-4" /> {t.web.detail.back}
        </Button>
        <EmptyState title={t.web.customersExtra.noPermission} />
      </div>
    )
  }

  if (customerState.loading) return <PageLoading />
  if (customerState.error || !customerState.data)
    return <ErrorState message={customerState.error ?? t.web.users.notFound} />

  const customer = customerState.data
  const openInvoices = documents.filter(
    (doc) => !isQuote(doc) && (doc.status === 'sent' || doc.status === 'overdue')
  )

  const doDelete = async (): Promise<void> => {
    setDeleting(true)
    try {
      await deleteCustomer(customer.id)
      toast.success(t.web.customersExtra.deleted)
      navigate('/customers')
    } catch (err) {
      toast.error(apiErrorMessage(err))
      setDeleteOpen(false)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/customers')}>
        <ArrowLeft className="h-4 w-4" /> {t.web.detail.back}
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{customer.name}</h1>
          <p className="text-sm text-muted-foreground">
            {customer.customerNumber
              ? `${t.web.customersExtra.customerNumber} ${customer.customerNumber} · `
              : ''}
            {t.web.customersExtra.since} {formatDate(customer.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreateInvoice && (
            <Button variant="outline" asChild>
              <Link to={`/invoices/new?customer=${customer.id}`}>
                {t.web.customersExtra.createInvoice}
              </Link>
            </Button>
          )}
          {canCreateQuote && (
            <Button variant="outline" asChild>
              <Link to={`/quotes/new?customer=${customer.id}`}>
                {t.web.customersExtra.createQuote}
              </Link>
            </Button>
          )}
          {canUpdate && (
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" /> {t.common.edit}
            </Button>
          )}
          {canDelete && (
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4" /> {t.common.delete}
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">{t.web.customersExtra.contact}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {customer.contactName && <p className="font-medium">{customer.contactName}</p>}
            <p className="whitespace-pre-line text-muted-foreground">
              {customer.address}
              {customer.postalCode || customer.city
                ? `\n${[customer.postalCode, customer.city].filter(Boolean).join(' ')}`
                : ''}
              {customer.region ? `\n${customer.region}` : ''}
              {customer.countryCode ? `\n${countryOptionLabel(customer.countryCode, language)}` : ''}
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
                {customer.taxId}
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">{t.web.customersExtra.invoices}</CardTitle>
          </CardHeader>
          <CardContent>
            {documents.length === 0 ? (
              <EmptyState title={t.web.customersExtra.noInvoices} />
            ) : (
              <div className="divide-y">
                {[...documents]
                  .sort(
                    (a, b) =>
                      new Date(documentIssueDate(b) ?? b.createdAt).getTime() -
                      new Date(documentIssueDate(a) ?? a.createdAt).getTime()
                  )
                  .map((doc) => (
                    <Link
                      key={doc.id}
                      to={isQuote(doc) ? `/quotes/${doc.id}` : `/invoices/${doc.id}`}
                      className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {doc.invoiceNumber || '—'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(documentIssueDate(doc))} · {formatDate(documentDueDate(doc))}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm font-medium">
                          {formatMoney(signedTotal(doc), doc.currency)}
                        </span>
                        <StatusBadge status={doc.status} dueDate={doc.dueDate} />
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
              {t.web.customersExtra.openInvoices}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{openInvoices.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t.web.customersExtra.totalInvoices}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{documents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium text-muted-foreground">
              {t.web.customersExtra.totalVolume}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            {currencyTotals.length === 0 ? (
              <p className="text-2xl font-bold">—</p>
            ) : (
              currencyTotals.map(([code, total]) => (
                <p key={code} className="text-lg font-bold">
                  {formatMoney(total, code)}
                </p>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {hasPluginSections && (
        <div className="space-y-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            {t.web.customersExtra.pluginSections}
            <Badge variant="outline" className="font-normal">
              Plugin
            </Badge>
          </h2>
          <PluginSlot
            name="customerDetailSections"
            props={{
              customer,
              invoices: documents,
              refresh: () => {
                invoicesState.reload()
                quotesState.reload()
              }
            }}
          />
        </div>
      )}

      <CustomerFormDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        customer={customer}
        onSaved={() => {
          toast.success(t.customerForm.saveSuccess)
          setEditOpen(false)
          customerState.reload()
        }}
      />
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.customerDetail.deleteConfirmTitle}
        description={t.customerDetail.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  )
}
