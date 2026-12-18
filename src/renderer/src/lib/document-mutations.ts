import {
  acceptQuote,
  declineQuote,
  convertQuoteToInvoice,
  createCreditNote,
  downloadInvoicePdfSafe,
  downloadInvoiceXml,
  duplicateInvoice,
  fetchInvoice,
  publishInvoice,
  unpublishInvoice,
  updateInvoice,
  voidInvoice
} from '@/api'
import type { InvoiceStatus, InvoiceWithDetails, PublishResult } from '@/api/types'
import { saveBufferWithDialog } from './download'

/** Marks a document as paid with an optional payment method. */
export async function markDocumentStatus(
  id: string,
  status: InvoiceStatus,
  paymentMethod?: string
): Promise<InvoiceWithDetails> {
  const trimmed = paymentMethod?.trim()
  return updateInvoice({ id, status, ...(trimmed ? { paymentMethod: trimmed } : {}) })
}

/** Publishes a document and returns the fresh detail record. */
export async function publishDocument(id: string): Promise<{
  result: PublishResult
  invoice: InvoiceWithDetails
}> {
  const result = await publishInvoice(id)
  const invoice = await fetchInvoice(id)
  return { result, invoice }
}

/** Revokes the public link and returns the fresh detail record. */
export async function unpublishDocument(id: string): Promise<InvoiceWithDetails> {
  await unpublishInvoice(id)
  return fetchInvoice(id)
}

/** Voids a document and returns the fresh detail record. */
export async function voidDocument(id: string): Promise<InvoiceWithDetails> {
  await voidInvoice(id)
  return fetchInvoice(id)
}

export async function duplicateDocument(id: string): Promise<InvoiceWithDetails> {
  return duplicateInvoice(id)
}

export async function createCreditNoteDocument(id: string): Promise<InvoiceWithDetails> {
  return createCreditNote(id)
}

export async function acceptQuoteDocument(id: string): Promise<InvoiceWithDetails> {
  return acceptQuote(id)
}

export async function declineQuoteDocument(id: string): Promise<InvoiceWithDetails> {
  return declineQuote(id)
}

export async function convertQuoteDocument(id: string): Promise<InvoiceWithDetails> {
  return convertQuoteToInvoice(id)
}

/** Downloads the PDF and writes it to a user-selected path. Returns true when saved. */
export async function saveDocumentPdf(id: string): Promise<boolean> {
  const { blob, fileName } = await downloadInvoicePdfSafe(id)
  return saveBufferWithDialog(await blob.arrayBuffer(), fileName, [
    { name: 'PDF', extensions: ['pdf'] }
  ])
}

/** Downloads the e-invoice XML for a profile (or the server default) to a user-selected path. */
export async function saveDocumentXml(id: string, profile?: string): Promise<boolean> {
  const { blob, fileName } = await downloadInvoiceXml(id, profile)
  const lower = fileName.toLowerCase()
  const ext = lower.endsWith('.xml') ? 'xml' : lower.split('.').pop() || 'xml'
  const safeName = lower.endsWith('.xml') ? fileName : `${fileName}.${ext}`
  return saveBufferWithDialog(await blob.arrayBuffer(), safeName, [
    { name: 'XML', extensions: [ext.replace(/[^a-z0-9]/g, '') || 'xml'] }
  ])
}
