import { downloadInvoicePdfSafe, apiErrorMessage } from '@/api'
import { toast } from 'sonner'

export async function printInvoiceDirect(id: string): Promise<void> {
  const toastId = toast.loading('Drucken wird vorbereitet...')
  try {
    const { blob } = await downloadInvoicePdfSafe(id)
    const buffer = await blob.arrayBuffer()
    await window.api.print.pdf(buffer)
    toast.dismiss(toastId)
  } catch (err) {
    toast.dismiss(toastId)
    toast.error(`Druckfehler: ${apiErrorMessage(err)}`)
  }
}
