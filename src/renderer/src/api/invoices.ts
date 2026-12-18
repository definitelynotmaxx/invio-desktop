import { api } from './client'
import type {
  CreateInvoiceRequest,
  Invoice,
  InvoiceWithDetails,
  PublishResult,
  SendEmailRequest,
  SendEmailResponse,
  UnpublishResult,
  UpdateInvoiceRequest
} from './types'

export async function fetchInvoices(includeItems = false): Promise<Invoice[]> {
  const res = await api.get<Invoice[]>('/invoices', {
    params: includeItems ? { includeItems: 1 } : undefined
  })
  return res.data
}

export async function fetchInvoice(id: string): Promise<InvoiceWithDetails> {
  const res = await api.get<InvoiceWithDetails>(`/invoices/${id}`)
  return res.data
}

export async function createInvoice(payload: CreateInvoiceRequest): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>('/invoices', payload)
  return res.data
}

export async function updateInvoice(payload: UpdateInvoiceRequest): Promise<InvoiceWithDetails> {
  const { id, ...data } = payload
  const res = await api.put<InvoiceWithDetails>(`/invoices/${id}`, data)
  return res.data
}

export async function deleteInvoice(id: string): Promise<void> {
  await api.delete(`/invoices/${id}`)
}

export async function fetchNextInvoiceNumber(customerId?: string): Promise<string> {
  const params = customerId ? { customerId } : undefined
  const res = await api.get<{ next: string }>('/invoices/next-number', { params })
  return res.data.next
}

/** Makes the document public (moves a draft to `sent`, replacing DRAFT- numbers). */
export async function publishInvoice(id: string): Promise<PublishResult> {
  const res = await api.post<PublishResult>(`/invoices/${id}/publish`)
  return res.data
}

/** Revokes the public link, rotates the share token and moves the document back to draft. */
export async function unpublishInvoice(id: string): Promise<UnpublishResult> {
  const res = await api.post<UnpublishResult>(`/invoices/${id}/unpublish`)
  return res.data
}

export async function duplicateInvoice(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/invoices/${id}/duplicate`)
  return res.data
}

export async function createCreditNote(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/invoices/${id}/credit-note`)
  return res.data
}

export async function voidInvoice(id: string): Promise<{ success: boolean }> {
  const res = await api.post<{ success: boolean }>(`/invoices/${id}/void`)
  return res.data
}

/** Loads the server-rendered HTML of a document (invoice, quote, credit note). */
export async function fetchInvoiceHtml(id: string, print = false): Promise<string> {
  const res = await api.get<string>(`/invoices/${id}/html`, {
    params: print ? { print: '1' } : undefined,
    responseType: 'text',
    headers: { Accept: 'text/html' },
    transformResponse: [(d: string) => d]
  })
  return typeof res.data === 'string' ? res.data : String(res.data)
}

/** Sends a document through the server-side SMTP2GO integration. */
export async function sendInvoiceEmail(
  id: string,
  payload: SendEmailRequest
): Promise<SendEmailResponse> {
  const res = await api.post<SendEmailResponse>(`/invoices/${id}/send-email`, payload)
  return res.data
}

/** Downloads an e-invoice XML document for the selected profile (default from settings). */
export async function downloadInvoiceXml(
  id: string,
  profile?: string
): Promise<{ blob: Blob; fileName: string }> {
  const res = await api.get(`/invoices/${id}/xml`, {
    params: profile ? { profile } : undefined,
    responseType: 'blob'
  })
  const disposition = String(res.headers['content-disposition'] ?? '')
  const match = /filename="?([^";]+)"?/.exec(disposition)
  const ext = match?.[1]?.split('.').pop()?.toLowerCase() || 'xml'
  const fileName = match?.[1] ?? `document-${id}.${ext}`
  return { blob: res.data as Blob, fileName }
}

/** Downloads the PDF as a Blob (for the save dialog). */
export async function downloadInvoicePdf(id: string): Promise<{ blob: Blob; fileName: string }> {
  const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' })
  const disposition = res.headers['content-disposition'] ?? ''
  const match = /filename="?([^";]+)"?/.exec(disposition)
  const fileName = match?.[1] ?? `Rechnung-${id}.pdf`
  return { blob: res.data as Blob, fileName }
}

/**
 * Ensures the invoice has a valid ISO currency code.
 * Fixes legacy invoices with invalid values (e.g. "Euro") which would otherwise
 * make server-side PDF generation fail with a 500.
 */
export async function ensureInvoiceCurrencyValid(id: string): Promise<void> {
  const inv = await fetchInvoice(id)
  const code = (inv.currency ?? '').trim().toUpperCase()
  if (code && !/^[A-Z]{3}$/.test(code)) {
    await updateInvoice({ id, currency: 'EUR' })
  }
}

/** Downloads the PDF, repairing legacy currency values first. */
export async function downloadInvoicePdfSafe(id: string): Promise<{ blob: Blob; fileName: string }> {
  await ensureInvoiceCurrencyValid(id)
  return downloadInvoicePdf(id)
}
