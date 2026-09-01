import { Link } from 'react-router-dom'
import { Clock, AlertTriangle, TrendingUp, FileText, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { StatusBadge } from '@/components/status-badge'
import { EmptyState } from '@/components/empty-state'
import { fetchInvoices } from '@/api'
import type { Invoice } from '@/api/types'
import { useAsync } from '@/lib/hooks'
import { formatMoney, formatDate, isOverdue, isSameMonth } from '@/lib/format'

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

export function DashboardPage(): React.JSX.Element {
  const { data: invoices, loading, error, reload } = useAsync<Invoice[]>(fetchInvoices, [])

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!invoices) return <EmptyState title="Keine Daten" />

  const open = invoices.filter((i) => i.status === 'sent' && !isOverdue(i))
  const overdue = invoices.filter((i) => isOverdue(i) || i.status === 'overdue')
  const now = new Date()
  const revenueThisMonth = invoices
    .filter((i) => (i.status === 'paid' || i.status === 'complete') && isSameMonth(new Date(i.issueDate), now))
    .reduce((sum, i) => sum + i.total, 0)
  const openSum = open.reduce((sum, i) => sum + i.total, 0)
  const overdueSum = overdue.reduce((sum, i) => sum + i.total, 0)
  const currency = invoices[0]?.currency ?? 'EUR'
  const recent = [...invoices]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 5)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Übersicht über Ihre Rechnungen.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          title="Offene Rechnungen"
          icon={<Clock className="h-4 w-4" />}
          value={`${open.length}`}
          sub={formatMoney(openSum, currency)}
        />
        <KpiCard
          title="Überfällig"
          icon={<AlertTriangle className="h-4 w-4" />}
          value={`${overdue.length}`}
          sub={formatMoney(overdueSum, currency)}
          accent="danger"
        />
        <KpiCard
          title="Einnahmen diesen Monat"
          icon={<TrendingUp className="h-4 w-4" />}
          value={formatMoney(revenueThisMonth, currency)}
          sub={`bezahlt im ${now.toLocaleDateString('de-DE', { month: 'long' })} (Rechnungsdatum)`}
          accent="success"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Letzte Rechnungen</CardTitle>
          <Link
            to="/invoices"
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Alle anzeigen <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <EmptyState
              title="Noch keine Rechnungen"
              description="Erstellen Sie Ihre erste Rechnung unter „Rechnungen“."
            />
          ) : (
            <div className="divide-y">
              {recent.map((inv) => (
                <Link
                  key={inv.id}
                  to={`/invoices/${inv.id}/edit`}
                  className="flex items-center justify-between gap-4 py-3 transition-colors hover:bg-muted/50"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {inv.invoiceNumber || 'Ohne Nummer'} · {inv.customer?.name ?? '—'}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(inv.issue_date ?? inv.issueDate)}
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
  )
}