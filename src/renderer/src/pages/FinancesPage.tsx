import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Landmark, Percent, TrendingUp } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { apiErrorMessage, fetchInvoices } from '@/api'
import type { Invoice } from '@/api/types'
import { useCan } from '@/store/authStore'
import { useAsync } from '@/lib/hooks'
import { formatMoney, isSameMonth, normalizeCurrencyCode } from '@/lib/format'
import { documentIssueDate, isCreditNote, signedTotal } from '@/lib/documents'
import { isSale } from '@/lib/dashboardStats'
import { useTranslation } from '@/lib/i18n'

function KpiCard({
  title,
  icon,
  value,
  sub
}: {
  title: string
  icon: React.ReactNode
  value: string
  sub: string
}): React.JSX.Element {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}

export function FinancesPage(): React.JSX.Element {
  const { t } = useTranslation()
  const can = useCan()
  const canRead = can('invoices', 'read')

  const { data, loading, error, reload } = useAsync<Invoice[]>(
    () =>
      canRead
        ? fetchInvoices().catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve([]),
    [canRead]
  )

  const invoices = data ?? []

  const currencies = useMemo(() => {
    const set = new Set<string>()
    for (const doc of invoices) set.add(normalizeCurrencyCode(doc.currency))
    return [...set].sort()
  }, [invoices])

  const [currency, setCurrency] = useState('all')
  const touched = useRef(false)

  useEffect(() => {
    if (!touched.current && currency === 'all' && currencies.length > 0) {
      setCurrency(currencies[0])
    }
  }, [currencies, currency])

  if (!canRead) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">{t.finances.title}</h1>
          <p className="text-sm text-muted-foreground">{t.finances.subtitle}</p>
        </div>
        <EmptyState title={t.web.financesExtra.noPermission} />
      </div>
    )
  }

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  const filtered =
    currency === 'all'
      ? invoices
      : invoices.filter((doc) => normalizeCurrencyCode(doc.currency) === currency)

  const issued = filtered.filter(isSale)
  const billed = issued.reduce((sum, doc) => sum + signedTotal(doc), 0)
  const taxTotal = issued.reduce((sum, doc) => sum + (doc.taxAmount || 0), 0)
  const net = billed - taxTotal

  const paidDocs = filtered
    .filter((doc) => doc.status === 'paid' || doc.status === 'complete')
    .sort(
      (a, b) =>
        new Date(documentIssueDate(b) ?? b.createdAt).getTime() -
        new Date(documentIssueDate(a) ?? a.createdAt).getTime()
    )

  const now = new Date()
  const monthlyRevenue = paidDocs
    .filter((doc) => {
      const date = documentIssueDate(doc)
      return date ? isSameMonth(new Date(date), now) : false
    })
    .reduce((sum, doc) => sum + signedTotal(doc), 0)

  const amount = (value: number): string =>
    currency === 'all' ? '—' : formatMoney(value, currency)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.finances.title}</h1>
          <p className="text-sm text-muted-foreground">{t.finances.subtitle}</p>
        </div>
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">{t.web.financesExtra.currency}</span>
          <Select
            value={currency}
            onValueChange={(v) => {
              touched.current = true
              setCurrency(v)
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t.web.financesExtra.allCurrencies}</SelectItem>
              {currencies.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={t.finances.totalBilled}
          icon={<Landmark className="h-4 w-4" />}
          value={amount(billed)}
          sub={`${issued.length} ${t.web.dashboardExtra.documents}`}
        />
        <KpiCard
          title={t.web.financesExtra.taxTotal}
          icon={<Percent className="h-4 w-4" />}
          value={amount(taxTotal)}
          sub={t.web.financesExtra.tax}
        />
        <KpiCard
          title={t.web.financesExtra.netRevenue}
          icon={<TrendingUp className="h-4 w-4" />}
          value={amount(net)}
          sub={t.web.financesExtra.grossRevenue}
        />
        <KpiCard
          title={t.finances.monthlyRevenue}
          icon={<TrendingUp className="h-4 w-4" />}
          value={amount(monthlyRevenue)}
          sub={t.web.financesExtra.period}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t.web.financesExtra.paidDocuments}</CardTitle>
        </CardHeader>
        <CardContent>
          {paidDocs.length === 0 ? (
            <EmptyState title={t.web.dashboardExtra.noData} />
          ) : (
            <div className="divide-y">
              {paidDocs.slice(0, 20).map((doc) => (
                <Link
                  key={doc.id}
                  to={`/invoices/${doc.id}`}
                  className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {doc.invoiceNumber || '—'} · {doc.customer?.name ?? '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isCreditNote(doc)
                          ? t.web.docType.credit_note
                          : t.web.docType.invoice}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-medium">
                        {formatMoney(signedTotal(doc), doc.currency)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {t.web.financesExtra.tax}: {formatMoney(doc.taxAmount || 0, doc.currency)}
                      </p>
                    </div>
                    <StatusBadge status={doc.status} dueDate={doc.dueDate} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
