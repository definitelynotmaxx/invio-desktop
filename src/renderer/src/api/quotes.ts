import { api } from './client'
import type { CreateInvoiceRequest, Invoice, InvoiceWithDetails } from './types'

export async function fetchQuotes(includeItems = false): Promise<Invoice[]> {
  const res = await api.get<Invoice[]>('/quotes', {
    params: includeItems ? { includeItems: 1 } : undefined
  })
  return res.data
}

export async function fetchNextQuoteNumber(customerId?: string): Promise<string> {
  const params = customerId ? { customerId } : undefined
  const res = await api.get<{ next: string }>('/quotes/next-number', { params })
  return res.data.next
}

export async function createQuote(payload: CreateInvoiceRequest): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>('/quotes', payload)
  return res.data
}

export async function acceptQuote(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/quotes/${id}/accept`)
  return res.data
}

export async function declineQuote(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/quotes/${id}/decline`)
  return res.data
}

export async function convertQuoteToInvoice(id: string): Promise<InvoiceWithDetails> {
  const res = await api.post<InvoiceWithDetails>(`/quotes/${id}/invoice`)
  return res.data
}
