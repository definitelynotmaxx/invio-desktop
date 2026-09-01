import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Search,
  MoreHorizontal,
  Plus,
  Download,
  Mail,
  Pencil,
  Copy,
  Ban,
  Trash2,
  Send,
  RotateCcw,
  CheckCircle2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Printer
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmailDialog } from '@/components/email-dialog'
import { StatusBadge } from '@/components/status-badge'
import {
  fetchInvoices,
  deleteInvoice,
  publishInvoice,
  unpublishInvoice,
  voidInvoice,
  duplicateInvoice,
  downloadInvoicePdfSafe,
  apiErrorMessage,
  updateInvoice
} from '@/api'
import type { Invoice, InvoiceStatus } from '@/api/types'
import { baseUrl } from '@/store/configStore'
import { useAsync, useDebouncedValue } from '@/lib/hooks'
import { formatMoney, formatDate } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'
import { toast } from 'sonner'

type StatusFilter = 'all' | InvoiceStatus
type SortKey = 'newest' | 'oldest' | 'amount-desc' | 'amount-asc' | 'due-date'

function SortIcon({ sortKey, thisKey }: { sortKey: SortKey; thisKey: SortKey }): React.JSX.Element | null {
  if (sortKey !== thisKey) return <ArrowUpDown className="h-3 w-3 text-muted-foreground" />
  return sortKey === 'newest' || sortKey === 'amount-desc' ? (
    <ArrowDown className="h-3 w-3" />
  ) : (
    <ArrowUp className="h-3 w-3" />
  )
}

function StatusSubMenu({
  invoice,
  onChanged
}: {
  invoice: Invoice
  onChanged: () => void
}): React.JSX.Element {
  const [busy, setBusy] = useState(false)
  const { t } = useTranslation()

  const run = async (fn: () => Promise<unknown>, successMsg: string): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      toast.success(successMsg)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (busy) return <DropdownMenuLabel>{t.common.loading}</DropdownMenuLabel>

  if (invoice.status === 'draft') {
    return (
      <>
        <DropdownMenuItem
          onClick={async () => {
            setBusy(true)
            try {
              const published = await publishInvoice(invoice.id)
              const link = `${baseUrl().replace(/\/+$/, '')}/public/invoices/${published.shareToken}`
              await navigator.clipboard.writeText(link)
              toast.success('Share link copied to clipboard.')
              onChanged()
            } catch (err) {
              toast.error(apiErrorMessage(err))
            } finally {
              setBusy(false)
            }
          }}
        >
          <Send className="h-4 w-4" /> {t.invoiceForm.saveAndSend}
        </DropdownMenuItem>
      </>
    )
  }
  if (invoice.status === 'sent' || invoice.status === 'overdue') {
    return (
      <>
        <DropdownMenuItem
          onClick={() => run(() => updateInvoice({ id: invoice.id, status: 'paid' }), 'Marked as paid.')}
        >
          <CheckCircle2 className="h-4 w-4" /> {t.status.paid}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => run(() => unpublishInvoice(invoice.id), 'Reverted to draft.')}>
          <RotateCcw className="h-4 w-4" /> {t.status.draft}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => run(() => voidInvoice(invoice.id), 'Invoice cancelled.')}>
          <Ban className="h-4 w-4" /> {t.status.cancelled}
        </DropdownMenuItem>
      </>
    )
  }
  return <DropdownMenuLabel>—</DropdownMenuLabel>
}

export function InvoicesPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { data: invoices, loading, error, reload } = useAsync<Invoice[]>(fetchInvoices, [])

  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [sortKey, setSortKey] = useState<SortKey>('newest')
  const debouncedSearch = useDebouncedValue(search, 250)

  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [emailTarget, setEmailTarget] = useState<Invoice | null>(null)

  const statusOptions: Array<{ value: StatusFilter; label: string }> = [
    { value: 'all', label: t.common.all },
    { value: 'draft', label: t.status.draft },
    { value: 'sent', label: t.status.sent },
    { value: 'overdue', label: t.status.overdue },
    { value: 'paid', label: t.status.paid },
    { value: 'voided', label: t.status.cancelled }
  ]

  const downloadPdf = async (invoice: Invoice): Promise<void> => {
    try {
      const { blob, fileName } = await downloadInvoicePdfSafe(invoice.id)
      const buffer = await blob.arrayBuffer()
      const result = await window.api.dialog.saveBuffer({
        defaultFileName: fileName,
        buffer,
        filters: [{ name: 'PDF Files', extensions: ['pdf'] }]
      })
      if (!result.canceled && result.filePath) {
        toast.success('PDF saved successfully.')
      }
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  const doDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteInvoice(deleteTarget.id)
      toast.success('Invoice deleted.')
      setDeleteTarget(null)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const filtered = (invoices ?? [])
    .filter((inv) => {
      if (status !== 'all' && inv.status !== status) return false
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase()
        const customerName = inv.customer?.name ?? ''
        const number = inv.invoiceNumber ?? ''
        if (!customerName.toLowerCase().includes(q) && !number.toLowerCase().includes(q)) return false
      }
      return true
    })
    .sort((a, b) => {
      switch (sortKey) {
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        case 'amount-desc':
          return b.total - a.total
        case 'amount-asc':
          return a.total - b.total
        case 'due-date':
          return (a.dueDate ?? '').localeCompare(b.dueDate ?? '')
        case 'newest':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      }
    })

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.invoices.title}</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} {t.invoices.title}</p>
        </div>
        <Button onClick={() => navigate('/invoices/new')}>
          <Plus className="h-4 w-4" />
          {t.invoices.newInvoice}
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.invoices.searchPlaceholder}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Select value={status} onValueChange={(v) => setStatus(v as StatusFilter)}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest first</SelectItem>
              <SelectItem value="oldest">Oldest first</SelectItem>
              <SelectItem value="amount-desc">Amount (high → low)</SelectItem>
              <SelectItem value="amount-asc">Amount (low → high)</SelectItem>
              <SelectItem value="due-date">Due date</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <Card className="border">
          <EmptyState
            title={t.invoices.noInvoices}
          />
        </Card>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.invoices.invoiceNumber}</TableHead>
                <TableHead>{t.invoices.customer}</TableHead>
                <TableHead>
                  <span className="inline-flex items-center gap-1">
                    {t.invoices.date} <SortIcon sortKey={sortKey} thisKey="oldest" />
                  </span>
                </TableHead>
                <TableHead>{t.invoices.dueDate}</TableHead>
                <TableHead>{t.common.status}</TableHead>
                <TableHead className="text-right">{t.invoices.amount}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">
                    <Link to={`/invoices/${inv.id}/edit`} className="hover:underline">
                      {inv.invoiceNumber || '—'}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Link
                      to={inv.customerId ? `/customers/${inv.customerId}` : '#'}
                      className="hover:underline"
                    >
                      {inv.customer?.name ?? '—'}
                    </Link>
                  </TableCell>
                  <TableCell>{formatDate(inv.issue_date ?? inv.issueDate)}</TableCell>
                  <TableCell>{formatDate(inv.due_date ?? inv.dueDate)}</TableCell>
                  <TableCell>
                    <StatusBadge status={inv.status} dueDate={inv.dueDate} />
                  </TableCell>
                  <TableCell className="text-right font-medium">
                    {formatMoney(inv.total, inv.currency)}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuLabel>{inv.invoiceNumber || t.invoices.title}</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate(`/invoices/${inv.id}/edit`)}>
                          <Pencil className="h-4 w-4" /> {t.common.edit}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => void downloadPdf(inv)}>
                          <Download className="h-4 w-4" /> Download PDF
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate(`/print/${inv.id}`)}>
                          <Printer className="h-4 w-4" /> {t.invoiceForm.print}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => {
                            setEmailTarget(inv)
                          }}
                        >
                          <Mail className="h-4 w-4" /> {t.invoiceForm.sendEmail}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <StatusSubMenu invoice={inv} onChanged={reload} />
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={async () => {
                            try {
                              const copy = await duplicateInvoice(inv.id)
                              toast.success('Duplicate created.')
                              navigate(`/invoices/${copy.id}/edit`)
                            } catch (err) {
                              toast.error(apiErrorMessage(err))
                            }
                          }}
                        >
                          <Copy className="h-4 w-4" /> Duplicate
                        </DropdownMenuItem>
                        {inv.status === 'draft' && (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteTarget(inv)}
                          >
                            <Trash2 className="h-4 w-4" /> {t.common.delete}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={t.invoiceForm.deleteConfirmTitle}
        description={t.invoiceForm.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={doDelete}
      />

      {emailTarget && (
        <EmailDialog
          key={emailTarget.id}
          open={!!emailTarget}
          onOpenChange={(v) => !v && setEmailTarget(null)}
          invoiceId={emailTarget.id}
          invoiceNumber={emailTarget.invoiceNumber}
          defaultSubject={`Invoice ${emailTarget.invoiceNumber ?? ''}`.trim()}
        />
      )}
    </div>
  )
}