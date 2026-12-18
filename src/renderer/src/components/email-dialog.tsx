import { useEffect, useState } from 'react'
import { Info, Loader2, Send } from 'lucide-react'
import axios from 'axios'
import { toast } from 'sonner'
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
import { downloadInvoicePdfSafe, sendInvoiceEmail, apiErrorMessage } from '@/api'
import { useTranslation } from '@/lib/i18n'

export function isEmailNotConfiguredError(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status
    const body = err.response?.data as { error?: string; message?: string } | undefined
    const text = `${body?.error ?? ''} ${body?.message ?? ''}`.toLowerCase()
    if (status === 503) return true
    if (text.includes('not configured')) return true
  }
  const message = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase()
  return message.includes('not configured') || message.includes('503')
}

export function EmailDialog({
  open,
  onOpenChange,
  invoiceId,
  invoiceNumber,
  defaultTo,
  defaultSubject,
  onSent
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  invoiceId: string
  invoiceNumber?: string
  defaultTo?: string
  defaultSubject?: string
  onSent?: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [to, setTo] = useState(defaultTo ?? '')
  const [subject, setSubject] = useState(defaultSubject ?? `Invoice ${invoiceNumber ?? ''}`.trim())
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fallbackNote, setFallbackNote] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSuccessMessage(null)
    setFallbackNote(false)
    if (defaultTo) setTo(defaultTo)
    window.api.config
      .getInvoiceEmailMessage()
      .then((m) => setMessage(m))
      .catch(() => {
        /* keep current/default text */
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, invoiceId])

  const sendLocalFallback = async (
    recipients: string[],
    trimmedSubject: string
  ): Promise<void> => {
    setFallbackNote(true)
    const { blob, fileName } = await downloadInvoicePdfSafe(invoiceId)
    const buffer = await blob.arrayBuffer()
    await window.api.mail.send({
      to: recipients,
      subject: trimmedSubject,
      text: message.trim() || 'Attached is your document.',
      attachment: { filename: fileName, contentType: 'application/pdf', data: buffer }
    })
  }

  const send = async (): Promise<void> => {
    const recipients = to
      .split(/[;,]/)
      .map((e) => e.trim())
      .filter((e) => e.includes('@'))
    if (recipients.length === 0) {
      setError(t.web.emailExtra.recipientRequired)
      return
    }
    const trimmedSubject = subject.trim()
    if (!trimmedSubject) {
      setError(t.web.emailExtra.subjectRequired)
      return
    }
    setBusy(true)
    setError(null)
    setSuccessMessage(null)
    try {
      try {
        await sendInvoiceEmail(invoiceId, {
          to: recipients,
          subject: trimmedSubject,
          message: message.trim()
        })
        toast.success(t.web.emailExtra.sentServer)
        onSent?.()
        onOpenChange(false)
        return
      } catch (serverErr) {
        if (!isEmailNotConfiguredError(serverErr)) throw serverErr
      }
      // Server email delivery is not configured: fall back to local SMTP with the PDF attached.
      try {
        await sendLocalFallback(recipients, trimmedSubject)
      } catch (localErr) {
        throw new Error(`${t.web.emailExtra.fallbackFailed}: ${apiErrorMessage(localErr)}`)
      }
      setSuccessMessage(t.web.emailExtra.sentLocal)
      toast.success(t.web.emailExtra.sentLocal)
      onSent?.()
      onOpenChange(false)
    } catch (err) {
      const msg = apiErrorMessage(err)
      setError(msg)
      toast.error(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t.emailDialog.title}</DialogTitle>
          <DialogDescription>{t.web.emailExtra.serverHint}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {(fallbackNote || successMessage) && (
            <p className="flex items-start gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              {t.web.emailExtra.fallbackNote}
            </p>
          )}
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
