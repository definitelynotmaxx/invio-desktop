import { Badge } from '@/components/ui/badge'
import type { InvoiceStatus } from '@/api/types'
import { isOverdue } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'

export const STATUS_ORDER: InvoiceStatus[] = ['draft', 'sent', 'overdue', 'paid', 'complete', 'voided']

export function statusVariant(
  status: InvoiceStatus
): 'secondary' | 'info' | 'success' | 'warning' | 'destructive' {
  switch (status) {
    case 'draft':
      return 'secondary'
    case 'sent':
      return 'info'
    case 'paid':
    case 'complete':
    case 'accepted':
      return 'success'
    case 'overdue':
    case 'expired':
      return 'warning'
    case 'voided':
    case 'declined':
      return 'destructive'
  }
}

export function effectiveStatus(doc: {
  status: InvoiceStatus
  dueDate?: string | null
}): InvoiceStatus {
  if (doc.status === 'sent' && isOverdue(doc)) return 'overdue'
  return doc.status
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

  return (
    <Badge variant={statusVariant(effective)} className={className}>
      {labels[effective]}
    </Badge>
  )
}
