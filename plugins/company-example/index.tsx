/**
 * Company Example plugin — reference implementation for the Invio add-on API (apiVersion 1).
 *
 * It is intentionally self-contained and read-mostly: it never mutates server data, keeps its
 * own state in plugin storage/config, and degrades gracefully when the server is unreachable.
 *
 * Copy this folder, rename it to your plugin id, edit `plugin.json` and this file, then run
 * `npm run dev`. See docs/wiki/Plugins.md for the full walkthrough.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { definePlugin } from '@/plugins/define'
import type {
  DashboardWidgetProps,
  InvoiceDetailActionProps,
  InvoiceDetailSectionProps,
  InvoiceListActionProps,
  InvoiceListToolbarProps,
  PluginContext,
  SettingsSectionProps
} from '@/plugins/types'
import type { Invoice } from '@/api/types'
import { copyText, saveBufferWithDialog } from '@/lib/download'
import { formatDate, formatMoney } from '@/lib/format'

interface CompanyConfig {
  companyCode: string
}

interface InvoiceCustomFields {
  reviewed: boolean
  note: string
}

const DEFAULT_CONFIG: CompanyConfig = { companyCode: '' }
const DEFAULT_FIELDS: InvoiceCustomFields = { reviewed: false, note: '' }

function readConfig(ctx: PluginContext): CompanyConfig {
  const raw = ctx.config.get<Partial<CompanyConfig>>()
  return {
    companyCode: typeof raw.companyCode === 'string' ? raw.companyCode : DEFAULT_CONFIG.companyCode
  }
}

async function loadFields(ctx: PluginContext, invoiceId: string): Promise<InvoiceCustomFields> {
  try {
    const stored = await ctx.storage.get<Partial<InvoiceCustomFields>>(`invoice:${invoiceId}`)
    if (!stored || typeof stored !== 'object') return { ...DEFAULT_FIELDS }
    return {
      reviewed: stored.reviewed === true,
      note: typeof stored.note === 'string' ? stored.note : ''
    }
  } catch {
    return { ...DEFAULT_FIELDS }
  }
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

function toArrayBuffer(text: string): ArrayBuffer {
  return new TextEncoder().encode(text).buffer
}

function outstanding(invoices: Invoice[]): number {
  return invoices
    .filter((doc) => doc.status === 'sent' || doc.status === 'overdue')
    .reduce((sum, doc) => sum + doc.total, 0)
}

function weekKey(date: Date): string {
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNumber = (target.getUTCDay() + 6) % 7
  target.setUTCDate(target.getUTCDate() - dayNumber + 3)
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4))
  const firstDayNumber = (firstThursday.getUTCDay() + 6) % 7
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNumber + 3)
  const week = 1 + Math.round((target.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000))
  return `${target.getUTCFullYear()}-KW${String(week).padStart(2, '0')}`
}

function issueDateOf(doc: Invoice): Date {
  const raw = doc.issueDate || doc.issue_date || doc.createdAt
  const date = new Date(raw)
  return Number.isNaN(date.getTime()) ? new Date(doc.createdAt) : date
}

/* ------------------------------------------------------------------ Settings section */

function SettingsSection({ ctx }: SettingsSectionProps): React.JSX.Element {
  const { Card, CardHeader, CardTitle, CardContent, Input, Label, Button, Badge } = ctx.ui
  const [code, setCode] = useState(() => readConfig(ctx).companyCode)
  const [saved, setSaved] = useState(false)

  const save = (): void => {
    ctx.config.set({ companyCode: code.trim() })
    setSaved(true)
    ctx.notify.success('Company code saved.')
    window.setTimeout(() => setSaved(false), 2000)
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Company Example</CardTitle>
        <Badge variant={saved ? 'success' : 'secondary'}>{saved ? 'Saved' : 'Local only'}</Badge>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2">
          <Label htmlFor="plugin-company-code">Company code</Label>
          <Input
            id="plugin-company-code"
            value={code}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => setCode(event.target.value)}
            placeholder="e.g. ACME"
          />
          <p className="text-xs text-muted-foreground">
            Stored locally with <code>ctx.config</code>; it is never sent to the server.
          </p>
        </div>
        <Button size="sm" onClick={save}>
          Save settings
        </Button>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ Dashboard widget */

function DashboardWidget({ ctx }: DashboardWidgetProps): React.JSX.Element {
  const { Card, CardHeader, CardTitle, CardContent, Badge } = ctx.ui
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ctx.api
      .get<Invoice[]>('/invoices')
      .then((res) => {
        if (!cancelled) setInvoices(res.data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [ctx])

  const openCount = invoices
    ? invoices.filter((doc) => doc.status === 'sent' || doc.status === 'overdue').length
    : 0

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base">Company Example · Open invoices</CardTitle>
        <Badge variant="outline">Plugin</Badge>
      </CardHeader>
      <CardContent className="space-y-1">
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : !invoices ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            <p className="text-2xl font-bold">{openCount}</p>
            <p className="text-xs text-muted-foreground">
              Outstanding volume: {formatMoney(outstanding(invoices))}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ Invoice detail section */

function InvoiceDetailSection({ ctx, invoice }: InvoiceDetailSectionProps): React.JSX.Element {
  const { Card, CardHeader, CardTitle, CardContent, Textarea, Label, Checkbox, Button } = ctx.ui
  const [fields, setFields] = useState<InvoiceCustomFields>(DEFAULT_FIELDS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let cancelled = false
    loadFields(ctx, invoice.id).then((value) => {
      if (!cancelled) {
        setFields(value)
        setLoaded(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [ctx, invoice.id])

  const save = async (): Promise<void> => {
    await ctx.storage.set(`invoice:${invoice.id}`, fields)
    ctx.notify.success('Custom fields saved.')
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Company Example · Custom fields</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={fields.reviewed}
            onCheckedChange={(value: boolean | 'indeterminate') =>
              setFields((prev) => ({ ...prev, reviewed: value === true }))
            }
            disabled={!loaded}
          />
          Reviewed internally
        </label>
        <div className="grid gap-2">
          <Label htmlFor="plugin-invoice-note">Internal note</Label>
          <Textarea
            id="plugin-invoice-note"
            rows={3}
            value={fields.note}
            onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
              setFields((prev) => ({ ...prev, note: event.target.value }))
            }
            disabled={!loaded}
          />
        </div>
        <Button size="sm" onClick={() => void save()} disabled={!loaded}>
          Save custom fields
        </Button>
      </CardContent>
    </Card>
  )
}

/* ------------------------------------------------------------------ Invoice detail action */

function InvoiceDetailAction({ ctx, invoice, refresh }: InvoiceDetailActionProps): React.JSX.Element {
  const { Button } = ctx.ui
  const [busy, setBusy] = useState(false)

  const markReviewed = async (): Promise<void> => {
    setBusy(true)
    try {
      const current = await loadFields(ctx, invoice.id)
      await ctx.storage.set(`invoice:${invoice.id}`, { ...current, reviewed: true })
      ctx.notify.success(`Invoice ${invoice.invoiceNumber || invoice.id} marked as reviewed.`)
      refresh()
    } catch (err) {
      ctx.notify.error(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size="sm" variant="outline" onClick={() => void markReviewed()} disabled={busy}>
      {busy ? 'Saving…' : 'Mark reviewed'}
    </Button>
  )
}

/* ------------------------------------------------------------------ Invoice list toolbar */

function InvoiceListToolbar({ ctx, invoices }: InvoiceListToolbarProps): React.JSX.Element {
  const { Button } = ctx.ui
  const [exporting, setExporting] = useState(false)

  const exportCsv = async (): Promise<void> => {
    setExporting(true)
    try {
      const header = 'number,status,currency,total,issueDate'
      const rows = invoices.map((doc) =>
        [
          csvEscape(doc.invoiceNumber || ''),
          doc.status,
          doc.currency,
          String(doc.total),
          doc.issueDate || doc.issue_date || doc.createdAt
        ].join(',')
      )
      const ok = await saveBufferWithDialog(
        toArrayBuffer([header, ...rows].join('\n')),
        'invoices.csv',
        [{ name: 'CSV', extensions: ['csv'] }]
      )
      if (ok) ctx.notify.success('Invoice list exported.')
    } catch (err) {
      ctx.notify.error(err instanceof Error ? err.message : String(err))
    } finally {
      setExporting(false)
    }
  }

  return (
    <Button size="sm" variant="outline" onClick={() => void exportCsv()} disabled={exporting}>
      {exporting ? 'Exporting…' : 'Export CSV'}
    </Button>
  )
}

/* ------------------------------------------------------------------ Invoice list action */

function InvoiceListAction({ ctx, invoice }: InvoiceListActionProps): React.JSX.Element {
  const { Button } = ctx.ui

  const copyNumber = async (): Promise<void> => {
    const ok = await copyText(invoice.invoiceNumber || invoice.id)
    if (ok) ctx.notify.success('Number copied.')
    else ctx.notify.error('Could not copy to clipboard.')
  }

  return (
    <Button size="sm" variant="ghost" onClick={() => void copyNumber()}>
      Copy no.
    </Button>
  )
}

/* ------------------------------------------------------------------ Custom page */

function WeeklyOverviewPage({ ctx }: { ctx: PluginContext }): React.JSX.Element {
  const { Card, CardHeader, CardTitle, CardContent, Button, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } =
    ctx.ui
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    setInvoices(null)
    setError(null)
    ctx.api
      .get<Invoice[]>('/invoices')
      .then((res) => setInvoices(res.data))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : String(err)))
  }, [ctx])

  useEffect(() => {
    load()
  }, [load])

  const weeks = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const doc of invoices ?? []) {
      const key = weekKey(issueDateOf(doc))
      const entry = map.get(key) ?? { count: 0, total: 0 }
      entry.count += 1
      entry.total += doc.total
      map.set(key, entry)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [invoices])

  const exportCsv = async (): Promise<void> => {
    const header = 'week,documents,total'
    const rows = weeks.map(([week, data]) => `${week},${data.count},${data.total}`)
    const ok = await saveBufferWithDialog(
      toArrayBuffer([header, ...rows].join('\n')),
      'weekly-overview.csv',
      [{ name: 'CSV', extensions: ['csv'] }]
    )
    if (ok) ctx.notify.success('Weekly overview exported.')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Weekly overview</h1>
          <p className="text-sm text-muted-foreground">
            Provided by the Company Example plugin ({readConfig(ctx).companyCode || 'no company code'}).
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={load}>
            Refresh
          </Button>
          <Button size="sm" onClick={() => void exportCsv()} disabled={weeks.length === 0}>
            Export CSV
          </Button>
        </div>
      </div>

      {error ? (
        <Card>
          <CardContent className="py-6 text-sm text-destructive">{error}</CardContent>
        </Card>
      ) : !invoices ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">Loading…</CardContent>
        </Card>
      ) : weeks.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-sm text-muted-foreground">
            No documents yet.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Documents per calendar week</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Week</TableHead>
                  <TableHead className="text-right">Documents</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {weeks.map(([week, data]) => (
                  <TableRow key={week}>
                    <TableCell className="font-medium">{week}</TableCell>
                    <TableCell className="text-right">{data.count}</TableCell>
                    <TableCell className="text-right">{formatMoney(data.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Generated {formatDate(new Date().toISOString())} · plugin v{ctx.manifest.version}
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ Definition */

export default definePlugin({
  activate(ctx) {
    ctx.log.info('activated', `v${ctx.manifest.version}`)
  },
  deactivate() {
    console.info('[plugin:company-example] deactivated')
  },
  routes: [
    {
      path: '/plugins/company-example/weekly',
      component: WeeklyOverviewPage,
      sidebarLabel: 'Weekly overview',
      sidebarIcon: 'calendar'
    }
  ],
  slots: {
    settingsSections: [SettingsSection],
    dashboardWidgets: [DashboardWidget],
    invoiceDetailSections: [InvoiceDetailSection],
    invoiceDetailActions: [InvoiceDetailAction],
    invoiceListToolbar: [InvoiceListToolbar],
    invoiceListActions: [InvoiceListAction]
  },
  hooks: {
    onAppReady(ctx) {
      ctx.log.info('app ready')
    },
    onInvoiceCreated({ invoice }, ctx) {
      ctx.log.info(`invoice created: ${invoice.invoiceNumber || invoice.id}`)
    },
    onInvoiceUpdated({ invoice }, ctx) {
      ctx.log.info(`invoice updated: ${invoice.invoiceNumber || invoice.id}`)
    },
    onInvoicePaid({ invoice }, ctx) {
      ctx.log.info(`invoice paid: ${invoice.invoiceNumber || invoice.id}`)
    },
    onInvoiceVoided({ invoice }, ctx) {
      ctx.log.info(`invoice voided: ${invoice.invoiceNumber || invoice.id}`)
    },
    onInvoiceEmailed({ invoice }, ctx) {
      ctx.log.info(`invoice emailed: ${invoice.invoiceNumber || invoice.id}`)
    },
    onCustomerCreated({ customer }, ctx) {
      ctx.log.info(`customer created: ${customer.name}`)
    }
  }
})
