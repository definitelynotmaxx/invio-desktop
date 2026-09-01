import { api } from './client'
import type { Invoice, InvoiceWithDetails, CreateInvoiceRequest, UpdateInvoiceRequest } from './types'

export async function fetchInvoices(): Promise<Invoice[]> {
  const res = await api.get<Invoice[]>('/invoices')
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

export async function publishInvoice(id: string): Promise<Invoice> {
  const res = await api.post<Invoice>(`/invoices/${id}/publish`)
  return res.data
}

export async function unpublishInvoice(id: string): Promise<Invoice> {
  const res = await api.post<Invoice>(`/invoices/${id}/unpublish`)
  return res.data
}

export async function duplicateInvoice(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/invoices/${id}/duplicate`)
  return res.data
}

export async function voidInvoice(id: string): Promise<Invoice> {
  const res = await api.post<Invoice>(`/invoices/${id}/void`)
  return res.data
}

/** Lädt die PDF als Blob (für den Speicherdialog). */
export async function downloadInvoicePdf(id: string): Promise<{ blob: Blob; fileName: string }> {
  const res = await api.get(`/invoices/${id}/pdf`, { responseType: 'blob' })
  const disposition = res.headers['content-disposition'] ?? ''
  const match = /filename="?([^";]+)"?/.exec(disposition)
  const fileName = match?.[1] ?? `Rechnung-${id}.pdf`
  return { blob: res.data as Blob, fileName }
}

/**
 * Stellt sicher, dass die Rechnung einen gültigen ISO-Währungscode hat.
 * Behebt alte Rechnungen mit ungültigen Werten (z. B. „Euro“), die die
 * PDF-Erstellung auf dem Server sonst mit 500 beenden.
 */
export async function ensureInvoiceCurrencyValid(id: string): Promise<void> {
  const inv = await fetchInvoice(id)
  const code = (inv.currency ?? '').trim().toUpperCase()
  if (code && !/^[A-Z]{3}$/.test(code)) {
    await updateInvoice({ id, currency: 'EUR' })
  }
}

/** Lädt die PDF und repariert bei Bedarf zuvor die Währung. */
export async function downloadInvoicePdfSafe(id: string): Promise<{ blob: Blob; fileName: string }> {
  await ensureInvoiceCurrencyValid(id)
  return downloadInvoicePdf(id)
}