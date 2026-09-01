import { Badge } from '@/components/ui/badge'
import type { InvoiceStatus } from '@/api/types'
import { isOverdue } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'

export const STATUS_ORDER: InvoiceStatus[] = ['draft', 'sent', 'overdue', 'paid', 'complete', 'voided']

export function statusVariant(status: InvoiceStatus): 'secondary' | 'info' | 'success' | 'warning' | 'destructive' {
  switch (status) {
    case 'draft':
      return 'secondary'
    case 'sent':
      return 'info'
    case 'paid':
    case 'complete':
      return 'success'
    case 'overdue':
      return 'warning'
    case 'voided':
      return 'destructive'
  }
}

export function effectiveStatus(
  invoice: { status: InvoiceStatus; dueDate?: string | null }
): InvoiceStatus {
  if (invoice.status === 'sent' && isOverdue(invoice)) return 'overdue'
  return invoice.status
}

export function StatusBadge({
  status,
  dueDate,
  className
}: {
  status: InvoiceStatus
  dueDate?: string | null
  className?: string
}): React.JSX.Element {
  const { t } = useTranslation()
  const effective = effectiveStatus({ status, dueDate })
  const labels: Record<InvoiceStatus, string> = {
    draft: t.status.draft,
    sent: t.status.sent,
    complete: t.status.paid,
    paid: t.status.paid,
    overdue: t.status.overdue,
    voided: t.status.cancelled
  }

  return (
    <Badge variant={statusVariant(effective)} className={className}>
      {labels[effective]}
    </Badge>
  )
}