import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { DocumentRowActions } from '@/components/document-row-actions'
import { apiErrorMessage, fetchInvoices, fetchQuotes, fetchSettings } from '@/api'
import type { Invoice, InvoiceStatus, SettingsMap } from '@/api/types'
import { useCan } from '@/store/authStore'
import { useAsync, useDebouncedValue } from '@/lib/hooks'
import { formatDate, formatMoney } from '@/lib/format'
import {
  documentDueDate,
  documentIssueDate,
  documentTypeOf,
  signedTotal
} from '@/lib/documents'
import { useTranslation } from '@/lib/i18n'
import { PluginSlot, useHasPluginSlot } from '@/plugins'

type DocumentKind = 'invoice' | 'quote'
type TypeTab = 'all' | 'invoice' | 'credit_note'
type StatusFilter = 'all' | InvoiceStatus
type SortKey = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc' | 'due-date' | 'updated'

const INVOICE_STATUSES: InvoiceStatus[] = ['draft', 'sent', 'overdue', 'paid', 'complete', 'voided']
const QUOTE_STATUSES: InvoiceStatus[] = ['draft', 'sent', 'accepted', 'declined', 'expired', 'overdue']

/** Shared list view for invoices/credit notes and quotes. */
export function DocumentListPage({ kind }: { kind: DocumentKind }): React.JSX.Element {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const can = useCan()
  const resource = kind === 'quote' ? 'quotes' : 'invoices'
  const basePath = kind === 'quote' ? '/quotes' : '/invoices'
  const readAllowed = can(resource, 'read')
  const createAllowed = can(resource, 'create')
  const hasToolbar = useHasPluginSlot('invoiceListToolbar')

  const {
    data: docs,
    loading,
    error,
    reload
  } = useAsync<Invoice[]>(
    () =>
      (kind === 'quote' ? fetchQuotes() : fetchInvoices()).catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    [kind]
  )
  const settingsState = useAsync<SettingsMap>(
    () => fetchSettings().catch(() => ({})),
    []
  )
  const allowProtected = settingsState.data?.allowProtectedInvoiceChanges === 'true'

  const [tab, setTab] = useState<TypeTab>('all')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)

  const statusOptions: InvoiceStatus[] =
    kind === 'quote' ? QUOTE_STATUSES : INVOICE_STATUSES

  useEffect(() => {
    if (status !== 'all' && !statusOptions.includes(status)) setStatus('all')
  }, [status, statusOptions])

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    const list = (docs ?? []).filter((doc) => {
      if (kind === 'invoice') {
        const type = documentTypeOf(doc)
        if (tab === 'invoice' && type !== 'invoice') return false
        if (tab === 'credit_note' && type !== 'credit_note') return false
      }
      if (status !== 'all' && doc.status !== status) return false
      if (q) {
        const number = (doc.invoiceNumber ?? '').toLowerCase()
        const customer = (doc.customer?.name ?? '').toLowerCase()
        const country = (doc.customer?.countryCode ?? '').toLowerCase()
        if (!number.includes(q) && !customer.includes(q) && !country.includes(q)) return false
      }
      return true
    })
    return [...list].sort((a, b) => {
      const amountA = signedTotal(a)
      const amountB = signedTotal(b)
      switch (sortKey) {
        case 'oldest':
          return new Date(documentIssueDate(a) ?? a.createdAt).getTime() - new Date(documentIssueDate(b) ?? b.createdAt).getTime()
        case 'amount-desc':
          return amountB - amountA
        case 'amount-asc':
          return amountA - amountB
        case 'due-date': {
          const da = documentDueDate(a) ?? '9999-12-31'
          const db = documentDueDate(b) ?? '9999-12-31'
          return da.localeCompare(db)
        }
        case 'updated':
          return new Date(b.updatedAt ?? 0).getTime() - new Date(a.updatedAt ?? 0).getTime()
        case 'newest':
        default:
          return new Date(documentIssueDate(b) ?? b.createdAt).getTime() - new Date(documentIssueDate(a) ?? a.createdAt).getTime()
      }
    })
  }, [docs, kind, tab, status, sortKey, debouncedSearch])

  const showPaidWith = filtered.some((doc) => Boolean(doc.paidWith))
  const showType = kind === 'invoice'

  const statusLabels: Record<InvoiceStatus, string> = {
    draft: t.web.status.draft,
    sent: t.web.status.sent,
    complete: t.web.status.complete,
    paid: t.web.status.paid,
    overdue: t.web.status.overdue,
    voided: t.web.status.voided,
    accepted: t.web.status.accepted,
    declined: t.web.status.declined,
    expired: t.web.status.expired
  }

  const title = kind === 'quote' ? t.web.docType.quote_plural : t.web.docType.invoice_plural
  const emptyTitle =
    kind === 'quote' ? t.web.list.noResults : t.web.list.emptyTitle
  const emptyDescription =
    kind === 'quote' ? t.web.list.noResultsDescription : t.web.list.emptyDescription
  const hasAny = (docs?.length ?? 0) > 0

  if (!readAllowed) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <Card className="border">
          <EmptyState title={t.web.errors.noPermission} description={t.web.errors.noPermission} />
        </Card>
      </div>
    )
  }

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {t.web.list.count}
          </p>
        </div>
        {createAllowed && (
          <Button onClick={() => navigate(`${basePath}/new`)}>
            <Plus className="h-4 w-4" />
            {kind === 'quote' ? t.web.list.newQuote : t.web.list.newInvoice}
          </Button>
        )}
      </div>

      {kind === 'invoice' && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as TypeTab)}>
          <TabsList>
            <TabsTrigger value="all">{t.web.list.allTypes}</TabsTrigger>
            <TabsTrigger value="invoice">{t.web.list.invoicesTab}</TabsTrigger>
            <TabsTrigger value="credit_note">{t.web.list.creditNotesTab}</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.web.list.searchPlaceholder}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.web.list.allStatuses}</SelectItem>
              {statusOptions.map((s) => (
                <SelectItem key={s} value={s}>
                  {statusLabels[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder={t.web.list.sort} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t.web.list.newest}</SelectItem>
              <SelectItem value="oldest">{t.web.list.oldest}</SelectItem>
              <SelectItem value="amount-desc">{t.web.list.amountDesc}</SelectItem>
              <SelectItem value="amount-asc">{t.web.list.amountAsc}</SelectItem>
              <SelectItem value="due-date">{t.web.list.dueDate}</SelectItem>
              <SelectItem value="updated">{t.web.list.updatedDesc}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {hasToolbar && filtered.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {t.web.list.pluginToolbar}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <PluginSlot name="invoiceListToolbar" props={{ invoices: filtered, refresh: reload }} />
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <Card className="border">
          <EmptyState
            title={hasAny ? t.web.list.noResults : emptyTitle}
            description={hasAny ? t.web.list.noResultsDescription : emptyDescription}
          />
        </Card>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.web.list.number}</TableHead>
                {showType && <TableHead>{t.web.list.type}</TableHead>}
                <TableHead>{t.web.list.customer}</TableHead>
                <TableHead>{t.web.list.date}</TableHead>
                <TableHead>{kind === 'quote' ? t.web.detail.validUntil : t.web.list.dueDateShort}</TableHead>
                <TableHead>{t.web.list.status}</TableHead>
                <TableHead className="text-right">{t.web.list.amount}</TableHead>
                {showPaidWith && <TableHead>{t.web.list.paidWith}</TableHead>}
                <TableHead>{t.web.list.updated}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((doc) => {
                const docType = documentTypeOf(doc)
                const creditNote = docType === 'credit_note'
                return (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">
                      <Link to={`${basePath}/${doc.id}`} className="hover:underline">
                        {doc.invoiceNumber || '—'}
                      </Link>
                    </TableCell>
                    {showType && (
                      <TableCell>
                        <Badge variant={creditNote ? 'warning' : 'secondary'}>
                          {t.web.docType[docType]}
                        </Badge>
                      </TableCell>
                    )}
                    <TableCell>
                      {doc.customerId && can('customers', 'read') ? (
                        <Link to={`/customers/${doc.customerId}`} className="hover:underline">
                          {doc.customer?.name ?? '—'}
                        </Link>
                      ) : (
                        (doc.customer?.name ?? '—')
                      )}
                    </TableCell>
                    <TableCell>{formatDate(documentIssueDate(doc))}</TableCell>
                    <TableCell>{formatDate(documentDueDate(doc))}</TableCell>
                    <TableCell>
                      <StatusBadge status={doc.status} dueDate={documentDueDate(doc)} />
                    </TableCell>
                    <TableCell
                      className={
                        creditNote
                          ? 'text-right font-medium text-destructive'
                          : 'text-right font-medium'
                      }
                    >
                      {formatMoney(signedTotal(doc), doc.currency)}
                    </TableCell>
                    {showPaidWith && (
                      <TableCell className="text-muted-foreground">{doc.paidWith || '—'}</TableCell>
                    )}
                    <TableCell className="text-muted-foreground">
                      {formatDate(doc.updatedAt ?? doc.createdAt)}
                    </TableCell>
                    <TableCell>
                      <DocumentRowActions
                        doc={doc}
                        allowProtectedInvoiceChanges={allowProtected}
                        onChanged={reload}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
