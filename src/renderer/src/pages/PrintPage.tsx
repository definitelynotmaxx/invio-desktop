import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Printer
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  fetchInvoice,
  fetchInvoiceHtml,
  downloadInvoicePdfSafe,
  apiErrorMessage
} from '@/api'
import type { InvoiceWithDetails } from '@/api/types'
import { formatMoney, formatDate } from '@/lib/format'
import { documentIssueDate } from '@/lib/documents'
import { useTranslation } from '@/lib/i18n'

export function PrintPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const [invoice, setInvoice] = useState<InvoiceWithDetails | null>(null)
  const [html, setHtml] = useState<string | null>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [pdfBuffer, setPdfBuffer] = useState<ArrayBuffer | null>(null)
  const [fileName, setFileName] = useState<string>('Rechnung.pdf')
  const [loading, setLoading] = useState<boolean>(true)
  const [printing, setPrinting] = useState<boolean>(false)
  const [saving, setSaving] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    let objectUrl: string | null = null
    setLoading(true)
    setError(null)
    setHtml(null)
    setPdfBuffer(null)
    setPdfUrl(null)

    const load = async (): Promise<void> => {
      const invoicePromise = fetchInvoice(id).catch(() => null)
      let htmlDoc: string | null = null
      try {
        htmlDoc = await fetchInvoiceHtml(id, true)
      } catch {
        htmlDoc = null
      }
      if (cancelled) return
      setHtml(htmlDoc)

      // PDF is loaded lazily for preview fallback/saving, but also prepared in the background.
      const pdfPromise = downloadInvoicePdfSafe(id).catch(() => null)
      const [inv, pdf] = await Promise.all([invoicePromise, pdfPromise])
      if (cancelled) return
      setInvoice(inv)
      if (pdf) {
        const buffer = await pdf.blob.arrayBuffer()
        if (cancelled) return
        objectUrl = URL.createObjectURL(pdf.blob)
        setPdfUrl(objectUrl)
        setPdfBuffer(buffer)
        setFileName(pdf.fileName)
      }
      if (!htmlDoc && !pdf) {
        setError(t.web.printPage.loadError)
      }
      if (!htmlDoc && pdf) {
        toast.info(t.web.printPage.htmlUnavailable)
      }
      setLoading(false)
    }
    void load()

    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const ensurePdfBuffer = async (): Promise<ArrayBuffer | null> => {
    if (pdfBuffer) return pdfBuffer
    if (!id) return null
    try {
      const { blob, fileName: fn } = await downloadInvoicePdfSafe(id)
      const buffer = await blob.arrayBuffer()
      setPdfBuffer(buffer)
      setFileName(fn)
      const url = URL.createObjectURL(blob)
      setPdfUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev)
        return url
      })
      return buffer
    } catch (err) {
      toast.error(`PDF: ${apiErrorMessage(err)}`)
      return null
    }
  }

  const handlePrint = async (): Promise<void> => {
    if (!html && !pdfBuffer) return
    setPrinting(true)
    const toastId = toast.loading(t.web.printPage.preparing)
    try {
      if (html) {
        await window.api.print.html({
          html,
          title: invoice?.invoiceNumber || t.web.printPage.document
        })
      } else {
        const buffer = pdfBuffer ?? (await ensurePdfBuffer())
        if (!buffer) {
          toast.dismiss(toastId)
          return
        }
        await window.api.print.pdf(buffer)
      }
      toast.dismiss(toastId)
      toast.success(t.web.printPage.printed)
    } catch (err) {
      toast.dismiss(toastId)
      toast.error(`${t.web.errors.generic}: ${apiErrorMessage(err)}`)
    } finally {
      setPrinting(false)
    }
  }

  const handleDownload = async (): Promise<void> => {
    setSaving(true)
    try {
      const buffer = await ensurePdfBuffer()
      if (!buffer) return
      const res = await window.api.dialog.saveBuffer({
        defaultFileName: fileName,
        buffer,
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      })
      if (!res.canceled && res.filePath) {
        toast.success(t.web.printPage.pdfSaved)
      }
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (error && !html && !pdfUrl) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-neutral-950 p-6 text-white">
        <p className="text-sm text-destructive">{error}</p>
        <Button onClick={() => navigate('/invoices')} variant="outline">
          <ArrowLeft className="mr-2 h-4 w-4" /> {t.web.printPage.back}
        </Button>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-neutral-950 text-white">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-neutral-400">{t.web.printPage.preparing}</p>
      </div>
    )
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-900 text-slate-100">
      <div className="flex w-72 shrink-0 flex-col justify-between border-r border-neutral-800 bg-neutral-950 p-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-tight text-white">{t.web.printPage.title}</h1>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/invoices')}
              className="text-neutral-400 hover:bg-neutral-800 hover:text-white"
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> {t.web.printPage.back}
            </Button>
          </div>

          <div className="space-y-3 pt-1">
            <Button
              size="lg"
              className="flex h-12 w-full items-center justify-center gap-2 text-base font-semibold shadow-md"
              onClick={() => void handlePrint()}
              disabled={printing || (!html && !pdfBuffer)}
            >
              {printing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t.web.printPage.printing}
                </>
              ) : (
                <>
                  <Printer className="h-5 w-5" />
                  {t.web.printPage.printButton}
                </>
              )}
            </Button>

            <Button
              variant="outline"
              size="lg"
              className="flex h-10 w-full items-center justify-center gap-2 border-neutral-800 bg-neutral-900 text-sm text-slate-200 hover:bg-neutral-800 hover:text-white"
              onClick={() => void handleDownload()}
              disabled={saving}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {t.web.printPage.savePdf}
            </Button>
          </div>

          <div className="space-y-3 border-t border-neutral-800 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
              {t.web.printPage.details}
            </p>
            {invoice && (
              <div className="space-y-2 rounded-lg border border-neutral-800 bg-neutral-900/80 p-3 text-xs">
                <div className="flex items-center gap-2 border-b border-neutral-800 pb-1 font-medium text-neutral-300">
                  <FileText className="h-4 w-4 text-primary" />
                  <span className="truncate">{invoice.invoiceNumber || t.web.printPage.document}</span>
                </div>
                <div className="flex justify-between gap-2 text-neutral-400">
                  <span>{t.web.printPage.customer}:</span>
                  <span className="max-w-[140px] truncate font-medium text-neutral-200">
                    {invoice.customer?.name || '–'}
                  </span>
                </div>
                <div className="flex justify-between gap-2 text-neutral-400">
                  <span>{t.web.printPage.date}:</span>
                  <span className="text-neutral-200">{formatDate(documentIssueDate(invoice))}</span>
                </div>
                <div className="flex justify-between gap-2 text-neutral-400">
                  <span>{t.web.printPage.amount}:</span>
                  <span className="font-semibold text-white">
                    {formatMoney(invoice.total, invoice.currency)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-1 border-t border-neutral-800 pt-4 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
            <span>{html ? t.web.printPage.htmlPreview : t.web.printPage.pdfFallback}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-hidden bg-neutral-900 p-6">
        <div className="h-full w-full max-w-5xl overflow-hidden rounded-lg border border-neutral-800 bg-white shadow-2xl">
          {html ? (
            <iframe
              title={invoice?.invoiceNumber || t.web.printPage.htmlPreview}
              srcDoc={html}
              sandbox=""
              className="h-full w-full border-0 bg-white"
            />
          ) : (
            <object
              data={pdfUrl ?? undefined}
              type="application/pdf"
              className="h-full w-full border-0"
              title={fileName}
            >
              <iframe
                ref={iframeRef}
                src={pdfUrl ?? undefined}
                className="h-full w-full border-0"
                title={fileName}
              />
            </object>
          )}
        </div>
      </div>
    </div>
  )
}
