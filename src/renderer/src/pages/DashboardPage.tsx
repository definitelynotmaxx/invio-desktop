import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  FileText,
  Landmark,
  TrendingUp,
  Wallet
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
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
import { fetchCustomers, fetchInvoices, fetchQuotes, apiErrorMessage } from '@/api'
import type { Invoice } from '@/api/types'
import { useAsync } from '@/lib/hooks'
import { formatMoney, normalizeCurrencyCode } from '@/lib/format'
import {
  availableYears,
  computeSalesStats,
  isSale,
  monthLabel,
  weekdayName
} from '@/lib/dashboardStats'
import { countryFlag, countryName } from '@/lib/countries'
import { documentTypeOf, isCreditNote, signedTotal } from '@/lib/documents'
import { useTranslation } from '@/lib/i18n'
import { PluginSlot, useHasPluginSlot } from '@/plugins'

function KpiCard({
  title,
  icon,
  value,
  sub,
  accent
}: {
  title: string
  icon: React.ReactNode
  value: string
  sub: string
  accent?: 'warning' | 'danger' | 'success'
}): React.JSX.Element {
  const accentClass =
    accent === 'warning'
      ? 'text-amber-600 dark:text-amber-400'
      : accent === 'danger'
        ? 'text-red-600 dark:text-red-400'
        : accent === 'success'
          ? 'text-emerald-600 dark:text-emerald-400'
          : ''
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className={accentClass}>{icon}</span>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        <p className="text-xs text-muted-foreground">{sub}</p>
      </CardContent>
    </Card>
  )
}

function StatList({
  title,
  rows,
  emptyLabel
}: {
  title: string
  rows: Array<{ key: string; label: string; value: string; count?: number }>
  emptyLabel: string
}): React.JSX.Element {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">{emptyLabel}</p>
        ) : (
          <div className="divide-y">
            {rows.map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="flex shrink-0 items-center gap-2">
                  {row.count !== undefined && (
                    <Badge variant="outline" className="font-normal">
                      {row.count}
                    </Badge>
                  )}
                  <span className="font-medium">{row.value}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

export function DashboardPage(): React.JSX.Element {
  const { t, language } = useTranslation()
  const locale = language === 'en' ? 'en-US' : 'de-DE'
  const hasWidgets = useHasPluginSlot('dashboardWidgets')

  const invoicesState = useAsync<Invoice[]>(
    () =>
      fetchInvoices(true).catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )
  const quotesState = useAsync<Invoice[]>(() => fetchQuotes(true).catch(() => []), [])
  const customersState = useAsync(() => fetchCustomers().catch(() => []), [])

  const invoices = invoicesState.data ?? []
  const quotes = quotesState.data ?? []
  const customerCount = customersState.data?.length ?? 0

  const currencies = useMemo(() => {
    const set = new Set<string>()
    for (const doc of invoices) set.add(normalizeCurrencyCode(doc.currency))
    return [...set].sort()
  }, [invoices])

  const [currency, setCurrency] = useState('all')
  const [year, setYear] = useState<number | 'all'>('all')
  const currencyTouched = useRef(false)
  const yearTouched = useRef(false)

  useEffect(() => {
    if (!currencyTouched.current && currency === 'all' && currencies.length > 0) {
      setCurrency(currencies[0])
    }
  }, [currencies, currency])

  const filtered = useMemo(() => {
    if (currency === 'all') return invoices
    return invoices.filter((doc) => normalizeCurrencyCode(doc.currency) === currency)
  }, [invoices, currency])

  const years = useMemo(() => availableYears(filtered), [filtered])

  useEffect(() => {
    if (yearTouched.current) return
    const currentYear = new Date().getFullYear()
    if (years.includes(currentYear)) setYear(currentYear)
  }, [years])

  const stats = useMemo(
    () => computeSalesStats(filtered, year === 'all' ? null : year),
    [filtered, year]
  )

  if (invoicesState.loading) return <PageLoading />
  if (invoicesState.error)
    return <ErrorState message={invoicesState.error} onRetry={invoicesState.reload} />

  const currencyLabel = currency === 'all' ? t.web.dashboardExtra.allCurrencies : currency
  const amount = (value: number): string =>
    currency === 'all' ? '—' : formatMoney(value, currency)

  const billed = filtered.filter(isSale).reduce((sum, doc) => sum + signedTotal(doc), 0)
  const outstanding = filtered
    .filter((doc) => doc.status === 'sent' || doc.status === 'overdue')
    .reduce((sum, doc) => sum + signedTotal(doc), 0)
  const paid = filtered
    .filter((doc) => doc.status === 'paid' || doc.status === 'complete')
    .reduce((sum, doc) => sum + signedTotal(doc), 0)

  const statusCount = (statuses: string[]): number =>
    filtered.filter((doc) => statuses.includes(doc.status)).length

  const maxMonth = Math.max(1, ...stats.monthly.map((m) => Math.max(0, m.total)))

  const recent = [...filtered]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.nav.dashboard}</h1>
          <p className="text-sm text-muted-foreground">{t.dashboard.overview}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">{t.web.dashboardExtra.year}</span>
            <Select
              value={year === 'all' ? 'all' : String(year)}
              onValueChange={(v) => {
                yearTouched.current = true
                setYear(v === 'all' ? 'all' : Number(v))
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.web.dashboardExtra.allYears}</SelectItem>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1">
            <span className="text-xs text-muted-foreground">{t.web.dashboardExtra.currency}</span>
            <Select
              value={currency}
              onValueChange={(v) => {
                currencyTouched.current = true
                setCurrency(v)
              }}
            >
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.web.dashboardExtra.allCurrencies}</SelectItem>
                {currencies.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        {t.web.dashboardExtra.perCurrencyHint} · {currencyLabel}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          title={t.web.dashboardExtra.billed}
          icon={<Landmark className="h-4 w-4" />}
          value={amount(billed)}
          sub={`${filtered.filter(isSale).length} ${t.web.dashboardExtra.documents}`}
        />
        <KpiCard
          title={t.web.dashboardExtra.outstanding}
          icon={<Clock className="h-4 w-4" />}
          value={amount(outstanding)}
          sub={`${statusCount(['sent', 'overdue'])} ${t.web.dashboardExtra.documents}`}
          accent="warning"
        />
        <KpiCard
          title={t.web.dashboardExtra.paid}
          icon={<Wallet className="h-4 w-4" />}
          value={amount(paid)}
          sub={`${statusCount(['paid', 'complete'])} ${t.web.dashboardExtra.documents}`}
          accent="success"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title={t.web.dashboardExtra.invoices}
          icon={<FileText className="h-4 w-4" />}
          value={`${filtered.filter((d) => documentTypeOf(d) === 'invoice').length}`}
          sub={`${t.web.dashboardExtra.draft}: ${statusCount(['draft'])}`}
        />
        <KpiCard
          title={t.web.dashboardExtra.quotes}
          icon={<FileText className="h-4 w-4" />}
          value={`${quotes.length}`}
          sub={`${t.web.dashboardExtra.accepted}: ${quotes.filter((q) => q.status === 'accepted').length}`}
        />
        <KpiCard
          title={t.web.dashboardExtra.creditNotes}
          icon={<FileText className="h-4 w-4" />}
          value={`${filtered.filter(isCreditNote).length}`}
          sub={`${t.web.dashboardExtra.voided}: ${statusCount(['voided'])}`}
        />
        <KpiCard
          title={t.web.dashboardExtra.customers}
          icon={<TrendingUp className="h-4 w-4" />}
          value={`${customerCount}`}
          sub={t.web.dashboardExtra.documents}
        />
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t.web.dashboardExtra.salesByMonth}</CardTitle>
        </CardHeader>
        <CardContent>
          {stats.monthly.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {t.web.dashboardExtra.chartEmpty}
            </p>
          ) : (
            <div className="flex h-56 items-end gap-1.5">
              {stats.monthly.map((m) => {
                const positive = Math.max(0, m.total)
                const height = Math.round((positive / maxMonth) * 100)
                return (
                  <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                    <div className="flex h-44 w-full items-end">
                      <div
                        className="w-full rounded-t bg-primary/70 transition-all hover:bg-primary"
                        style={{ height: `${height}%` }}
                        title={`${monthLabel(m.month, locale)}: ${formatMoney(m.total, currency === 'all' ? 'EUR' : currency)}`}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {monthLabel(m.month, locale)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <StatList
          title={t.web.dashboardExtra.salesByCountry}
          emptyLabel={t.web.dashboardExtra.noSales}
          rows={[
            ...stats.countries.map((c) => ({
              key: c.code,
              label: `${countryFlag(c.code)} ${countryName(c.code, locale)}`.trim(),
              value: formatMoney(c.total, currency === 'all' ? 'EUR' : currency),
              count: c.count
            })),
            ...(stats.unknownCountry.count > 0
              ? [
                  {
                    key: '__unknown__',
                    label: t.web.dashboardExtra.unknownCountry,
                    value: formatMoney(
                      stats.unknownCountry.total,
                      currency === 'all' ? 'EUR' : currency
                    ),
                    count: stats.unknownCountry.count
                  }
                ]
              : [])
          ]}
        />
        <StatList
          title={t.web.dashboardExtra.salesByWeekday}
          emptyLabel={t.web.dashboardExtra.noSales}
          rows={stats.weekdays.map((w) => ({
            key: String(w.day),
            label: weekdayName(w.day, locale),
            value: formatMoney(w.total, currency === 'all' ? 'EUR' : currency),
            count: w.count
          }))}
        />
        <StatList
          title={t.web.dashboardExtra.topCustomers}
          emptyLabel={t.web.dashboardExtra.noSales}
          rows={stats.customers.slice(0, 8).map((c) => ({
            key: c.id || c.name,
            label: c.name || '—',
            value: formatMoney(c.total, currency === 'all' ? 'EUR' : currency),
            count: c.count
          }))}
        />
        <StatList
          title={t.web.dashboardExtra.topProducts}
          emptyLabel={t.web.dashboardExtra.noSales}
          rows={stats.products.slice(0, 8).map((p) => ({
            key: p.id || p.name,
            label: p.name || '—',
            value: formatMoney(p.total, currency === 'all' ? 'EUR' : currency),
            count: Math.round(p.quantity)
          }))}
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">{t.dashboard.recentInvoices}</CardTitle>
          <Link
            to="/invoices"
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            {t.dashboard.viewAllInvoices} <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <EmptyState title={t.dashboard.noInvoices} />
          ) : (
            <div className="divide-y">
              {recent.map((doc) => (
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
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-medium">
                      {formatMoney(doc.total, doc.currency)}
                    </span>
                    <StatusBadge status={doc.status} dueDate={doc.dueDate} />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {hasWidgets && <PluginSlot name="dashboardWidgets" props={{}} />}
    </div>
  )
}
