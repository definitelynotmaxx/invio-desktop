import { Badge } from '@/components/ui/badge'
import type { InvoiceStatus } from '@/api/types'
import { isOverdue } from '@/lib/format'

export const STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: 'Entwurf',
  sent: 'Offen',
  complete: 'Abgeschlossen',
  paid: 'Bezahlt',
  overdue: 'Überfällig',
  voided: 'Storniert'
}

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
  const effective = effectiveStatus({ status, dueDate })
  return (
    <Badge variant={statusVariant(effective)} className={className}>
      {STATUS_LABELS[effective]}
    </Badge>
  )
}