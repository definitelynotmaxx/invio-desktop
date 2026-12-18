import type { DocumentType, Invoice } from '@/api/types'

export function documentTypeOf(doc: Pick<Invoice, 'documentType'>): DocumentType {
  return doc.documentType ?? 'invoice'
}

export function isCreditNote(doc: Pick<Invoice, 'documentType'>): boolean {
  return documentTypeOf(doc) === 'credit_note'
}

export function isQuote(doc: Pick<Invoice, 'documentType'>): boolean {
  return documentTypeOf(doc) === 'quote'
}

/** Credit notes are stored with positive totals and count negative in sums. */
export function signedTotal(doc: Pick<Invoice, 'documentType' | 'total'>): number {
  return isCreditNote(doc) ? -Math.abs(doc.total || 0) : doc.total || 0
}

export interface DocumentPermissions {
  canUpdate: boolean
  canDelete: boolean
  canCreate: boolean
  canPublish: boolean
  canVoid: boolean
  allowProtectedInvoiceChanges: boolean
}

export function canEditDocument(
  doc: Pick<Invoice, 'status' | 'documentType'>,
  perms: Pick<DocumentPermissions, 'canUpdate' | 'allowProtectedInvoiceChanges'>
): boolean {
  if (!perms.canUpdate) return false
  if (doc.status === 'voided') return false
  if (isQuote(doc)) return doc.status !== 'accepted' && doc.status !== 'declined'
  if (doc.status === 'draft') return true
  return perms.allowProtectedInvoiceChanges
}

export function canDeleteDocument(
  doc: Pick<Invoice, 'status' | 'documentType'>,
  perms: Pick<DocumentPermissions, 'canDelete' | 'allowProtectedInvoiceChanges'>
): boolean {
  if (!perms.canDelete) return false
  if (doc.status === 'draft' || doc.status === 'voided') return true
  if (isQuote(doc)) return true
  return perms.allowProtectedInvoiceChanges
}

export function canCreateCreditNoteFor(
  doc: Pick<Invoice, 'status' | 'documentType'>,
  perms: Pick<DocumentPermissions, 'canCreate'>
): boolean {
  if (!perms.canCreate) return false
  if (isCreditNote(doc) || isQuote(doc)) return false
  return ['sent', 'overdue', 'paid', 'complete'].includes(doc.status)
}

export function canVoidDocument(
  doc: Pick<Invoice, 'status'>,
  perms: Pick<DocumentPermissions, 'canVoid'>
): boolean {
  return perms.canVoid && (doc.status === 'sent' || doc.status === 'overdue')
}

export function canMarkPaid(doc: Pick<Invoice, 'status' | 'documentType'>): boolean {
  return !isQuote(doc) && (doc.status === 'sent' || doc.status === 'overdue')
}

export function documentIssueDate(
  doc: Pick<Invoice, 'issueDate' | 'issue_date'>
): string | undefined {
  return doc.issue_date ?? doc.issueDate
}

export function documentDueDate(
  doc: Pick<Invoice, 'dueDate' | 'due_date'>
): string | undefined {
  return doc.due_date ?? doc.dueDate
}

export function buildPublicLink(baseUrl: string, shareToken?: string | null): string {
  if (!shareToken) return ''
  return `${baseUrl.replace(/\/+$/, '')}/public/invoices/${shareToken}`
}
