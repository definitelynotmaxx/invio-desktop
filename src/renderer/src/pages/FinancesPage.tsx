import { Link } from 'react-router-dom'
import { Landmark, TrendingUp, Percent, FileText, ArrowRight } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { fetchInvoices } from '@/api'
import type { Invoice } from '@/api/types'
import { useAsync } from '@/lib/hooks'
import { formatMoney, formatDate, isSameMonth } from '@/lib/format'

const TAX_PERCENT = 19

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
  const { data: invoices, loading, error, reload } = useAsync<Invoice[]>(fetchInvoices, [])

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />
  if (!invoices) return <EmptyState title="Keine Daten" />

  const now = new Date()
  const earned = invoices.filter((i) => i.status === 'paid' || i.status === 'complete')
  const earnedThisMonth = earned.filter((i) => isSameMonth(new Date(i.issueDate), now))

  const totalRevenue = earned.reduce((sum, i) => sum + i.total, 0)
  const monthRevenue = earnedThisMonth.reduce((sum, i) => sum + i.total, 0)

  const recent = [...earned]
    .sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime())
    .slice(0, 10)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Finanzen</h1>
        <p className="text-sm text-muted-foreground">
          Ertrag aus bezahlten und abgeschlossenen Rechnungen – Steueranteil mit {TAX_PERCENT} %.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Ertrag gesamt"
          icon={<Landmark className="h-4 w-4" />}
          value={formatMoney(totalRevenue)}
          sub={`${earned.length} bezahlte Rechnungen`}
        />
        <KpiCard
          title="davon Steuern (19 %)"
          icon={<Percent className="h-4 w-4" />}
          value={formatMoney(totalRevenue * (TAX_PERCENT / 100))}
          sub="geschätzter Umsatzsteueranteil"
        />
        <KpiCard
          title="Ertrag diesen Monat"
          icon={<TrendingUp className="h-4 w-4" />}
          value={formatMoney(monthRevenue)}
          sub={`${earnedThisMonth.length} Rechnungen im ${now.toLocaleDateString('de-DE', { month: 'long' })}`}
        />
        <KpiCard
          title="davon Steuern (19 %)"
          icon={<Percent className="h-4 w-4" />}
          value={formatMoney(monthRevenue * (TAX_PERCENT / 100))}
          sub="geschätzter Umsatzsteueranteil"
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">Zuletzt bezahlte Rechnungen</CardTitle>
          <Link
            to="/invoices"
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            Alle Rechnungen <ArrowRight className="h-4 w-4" />
          </Link>
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <EmptyState
              title="Noch keine bezahlten Rechnungen"
              description="Sobald Rechnungen bezahlt oder abgeschlossen sind, erscheinen sie hier."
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
                        {formatDate(inv.issueDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <p className="text-sm font-medium">{formatMoney(inv.total)}</p>
                      <p className="text-xs text-muted-foreground">
                        davon Steuern: {formatMoney(inv.total * (TAX_PERCENT / 100))}
                      </p>
                    </div>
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