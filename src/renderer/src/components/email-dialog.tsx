import { useEffect, useState } from 'react'
import { Loader2, Send } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { downloadInvoicePdfSafe, apiErrorMessage } from '@/api'
import { useTranslation } from '@/lib/i18n'

export function EmailDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  defaultTo,
  defaultSubject
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string
  invoiceNumber?: string
  defaultTo?: string
  defaultSubject?: string
}): React.JSX.Element {
  const { t } = useTranslation()
  const [to, setTo] = useState(defaultTo ?? '')
  const [subject, setSubject] = useState(defaultSubject ?? `Invoice ${invoiceNumber ?? ''}`.trim())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    window.api.config
      .getInvoiceEmailMessage()
      .then((m) => setMessage(m))
      .catch(() => {
        /* Standardtext */
      })
  }, [open])

  const send = async (): Promise<void> => {
    const recipients = to
      .split(/[;,]/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'))
    if (recipients.length === 0) {
      setError('Please provide at least one valid recipient email.')
      return
    }
    if (!subject.trim()) {
      setError('Subject cannot be empty.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      let blob: Blob
      let fileName: string
      try {
        const pdf = await downloadInvoicePdfSafe(invoiceId)
        blob = pdf.blob
        fileName = pdf.fileName
      } catch (pdfErr) {
        const pdfMsg = apiErrorMessage(pdfErr)
        setError(`Failed to load PDF: ${pdfMsg}`)
        return
      }
      const buffer = await blob.arrayBuffer()
      await window.api.mail.send({
        to: recipients,
        subject: subject.trim(),
        text: message.trim() || 'Attached is your invoice.',
        attachment: { filename: fileName, contentType: 'application/pdf', data: buffer }
      })
      onOpenChange(false)
      setTo('')
      setMessage('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t.emailDialog.title}</DialogTitle>
          <DialogDescription>{t.emailDialog.attachPdf}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="email-to">{t.emailDialog.recipientLabel}</Label>
            <Input
              id="email-to"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="customer@example.com"
              type="email"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email-subject">{t.emailDialog.subjectLabel}</Label>
            <Input
              id="email-subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email-message">{t.emailDialog.messageLabel}</Label>
            <Textarea
              id="email-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={8}
            />
          </div>
          {error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button onClick={send} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            <Send className="h-4 w-4" />
            {t.emailDialog.sendButton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}