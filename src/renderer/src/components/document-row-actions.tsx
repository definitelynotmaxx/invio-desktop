import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import {
  Ban,
  Check,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileMinus2,
  FileText,
  Mail,
  MoreHorizontal,
  Pencil,
  Printer,
  Send,
  Trash2,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmailDialog } from '@/components/email-dialog'
import { apiErrorMessage, deleteInvoice, fetchInvoice } from '@/api'
import type { Invoice, InvoiceWithDetails } from '@/api/types'
import { useCan } from '@/store/authStore'
import { baseUrl } from '@/store/configStore'
import {
  canCreateCreditNoteFor,
  canDeleteDocument,
  canEditDocument,
  canMarkPaid,
  canVoidDocument,
  buildPublicLink,
  documentTypeOf,
  isCreditNote,
  isQuote
} from '@/lib/documents'
import {
  acceptQuoteDocument,
  convertQuoteDocument,
  createCreditNoteDocument,
  declineQuoteDocument,
  duplicateDocument,
  markDocumentStatus,
  publishDocument,
  saveDocumentPdf,
  unpublishDocument,
  voidDocument
} from '@/lib/document-mutations'
import { copyText } from '@/lib/download'
import { useTranslation } from '@/lib/i18n'
import {
  PluginSlot,
  emitPluginEvent,
  useHasPluginSlot
} from '@/plugins'

export function openPublicLink(token: string | undefined | null): boolean {
  const link = buildPublicLink(baseUrl(), token)
  if (!link) return false
  void window.api.shell.openExternal(link).catch((err: unknown) => {
    toast.error(apiErrorMessage(err))
  })
  return true
}

export function DocumentRowActions({
  doc,
  allowProtectedInvoiceChanges,
  onChanged,
  onDeleted
}: {
  doc: Invoice
  allowProtectedInvoiceChanges: boolean
  onChanged: () => void
  onDeleted?: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const can = useCan()
  const hasListActions = useHasPluginSlot('invoiceListActions')
  const quoteDoc = isQuote(doc)
  const creditNote = isCreditNote(doc)
  const resource = quoteDoc ? 'quotes' : 'invoices'
  const basePath = quoteDoc ? '/quotes' : '/invoices'

  const canUpdate = can(resource, 'update')
  const canDelete = can(resource, 'delete')
  const canPublish = can(resource, 'publish')
  const canVoid = can(resource, 'void')
  const canExport = can(resource, 'export')
  const canOpen = can(resource, 'read')
  const canInvoiceCreate = can('invoices', 'create')

  const editable = canEditDocument(doc, { canUpdate, allowProtectedInvoiceChanges })
  const deletable = canDeleteDocument(doc, { canDelete, allowProtectedInvoiceChanges })
  const creditNoteAllowed = canCreateCreditNoteFor(doc, { canCreate: canInvoiceCreate })
  const voidable = canVoidDocument(doc, { canVoid })
  const paidAllowed = canUpdate && canMarkPaid(doc)
  const markSentAllowed = canUpdate && doc.status === 'draft' && !creditNote
  const markCompleteAllowed =
    canUpdate && !quoteDoc && !creditNote && (doc.status === 'sent' || doc.status === 'overdue')
  const quoteDecisionAllowed =
    quoteDoc &&
    canUpdate &&
    (doc.status === 'draft' || doc.status === 'sent' || doc.status === 'expired')
  const convertAllowed =
    quoteDoc && can('quotes', 'read') && canInvoiceCreate && doc.status !== 'declined' && doc.status !== 'voided'
  const publishAllowed = canPublish && doc.status === 'draft'
  const unpublishAllowed = canPublish && (doc.status === 'sent' || doc.status === 'overdue')
  const hasPublicLink = doc.status !== 'draft' && doc.status !== 'voided' && Boolean(doc.shareToken)

  const [busy, setBusy] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [voidOpen, setVoidOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payMethod, setPayMethod] = useState('')
  const [emailOpen, setEmailOpen] = useState(false)

  const run = async (
    fn: () => Promise<void>,
    successMessage?: string
  ): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      if (successMessage) toast.success(successMessage)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const emitUpdated = (invoice: InvoiceWithDetails): void => {
    emitPluginEvent('onInvoiceUpdated', { invoice })
  }

  const doStatus = async (status: Invoice['status'], message: string): Promise<void> => {
    await run(async () => {
      const updated = await markDocumentStatus(doc.id, status)
      emitUpdated(updated)
      if (status === 'paid') emitPluginEvent('onInvoicePaid', { invoice: updated })
    }, message)
  }

  const doPaid = async (): Promise<void> => {
    setBusy(true)
    try {
      const updated = await markDocumentStatus(doc.id, 'paid', payMethod)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
      emitPluginEvent('onInvoicePaid', { invoice: updated })
      toast.success(t.web.detail.paidToast)
      setPayOpen(false)
      setPayMethod('')
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doPublish = async (): Promise<void> => {
    await run(async () => {
      const { result, invoice } = await publishDocument(doc.id)
      emitPluginEvent('onInvoicePublished', { invoice })
      emitUpdated(invoice)
      const link = buildPublicLink(baseUrl(), result.shareToken)
      if (link && (await copyText(link))) toast.success(t.web.detail.copied)
    }, t.web.detail.publishedToast)
  }

  const doUnpublish = async (): Promise<void> => {
    await run(async () => {
      const invoice = await unpublishDocument(doc.id)
      emitUpdated(invoice)
    }, t.web.detail.unpublishedToast)
  }

  const doDuplicate = async (): Promise<void> => {
    setBusy(true)
    try {
      const copy = await duplicateDocument(doc.id)
      toast.success(t.web.detail.duplicated)
      onChanged()
      navigate(`${basePath}/${copy.id}/edit`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doCreditNote = async (): Promise<void> => {
    setBusy(true)
    try {
      const note = await createCreditNoteDocument(doc.id)
      toast.success(t.web.detail.creditNoteCreated)
      onChanged()
      navigate(`/invoices/${note.id}/edit`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doConvert = async (): Promise<void> => {
    setBusy(true)
    try {
      const invoice = await convertQuoteDocument(doc.id)
      toast.success(t.web.detail.convertedToast)
      onChanged()
      navigate(`/invoices/${invoice.id}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doVoid = async (): Promise<void> => {
    setBusy(true)
    try {
      const invoice = await voidDocument(doc.id)
      emitPluginEvent('onInvoiceVoided', { invoice })
      emitUpdated(invoice)
      toast.success(t.web.detail.voidedToast)
      setVoidOpen(false)
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async (): Promise<void> => {
    setBusy(true)
    try {
      await deleteInvoice(doc.id)
      toast.success(t.web.detail.deleted)
      setDeleteOpen(false)
      if (onDeleted) onDeleted()
      onChanged()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doAccept = async (): Promise<void> => {
    await run(async () => {
      const updated = await acceptQuoteDocument(doc.id)
      emitUpdated(updated)
    }, t.web.detail.acceptedToast)
  }

  const doDecline = async (): Promise<void> => {
    await run(async () => {
      const updated = await declineQuoteDocument(doc.id)
      emitUpdated(updated)
    }, t.web.detail.declinedToast)
  }

  const copyLink = async (): Promise<void> => {
    const link = buildPublicLink(baseUrl(), doc.shareToken)
    if (!link) {
      toast.error(t.web.detail.shareTokenMissing)
      return
    }
    if (await copyText(link)) toast.success(t.web.detail.copied)
    else toast.error(t.web.detail.actionError)
  }

  const handleEmailSent = (): void => {
    onChanged()
    void fetchInvoice(doc.id)
      .then((invoice) => {
        emitPluginEvent('onInvoiceEmailed', { invoice })
        emitPluginEvent('onInvoiceUpdated', { invoice })
      })
      .catch(() => {
        /* refreshed on next manual reload */
      })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={busy}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuLabel>{doc.invoiceNumber || t.web.docType[documentTypeOf(doc)]}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          {canOpen && (
            <DropdownMenuItem onClick={() => navigate(`${basePath}/${doc.id}`)}>
              <Eye className="h-4 w-4" /> {t.web.detail.openInvoice}
            </DropdownMenuItem>
          )}
          {editable && (
            <DropdownMenuItem onClick={() => navigate(`${basePath}/${doc.id}/edit`)}>
              <Pencil className="h-4 w-4" /> {t.web.detail.edit}
            </DropdownMenuItem>
          )}
          {canExport && (
            <DropdownMenuItem
              onClick={() => {
                void run(async () => {
                  if (await saveDocumentPdf(doc.id)) toast.success(t.web.detail.pdfSaved)
                })
              }}
            >
              <Download className="h-4 w-4" /> {t.web.detail.downloadPdf}
            </DropdownMenuItem>
          )}
          {canExport && (
            <DropdownMenuItem onClick={() => navigate(`/print/${doc.id}`)}>
              <Printer className="h-4 w-4" /> {t.web.detail.print}
            </DropdownMenuItem>
          )}
          {canExport && (
            <DropdownMenuItem onClick={() => setEmailOpen(true)}>
              <Mail className="h-4 w-4" /> {t.web.detail.sendEmail}
            </DropdownMenuItem>
          )}

          {(publishAllowed || unpublishAllowed || hasPublicLink) && <DropdownMenuSeparator />}
          {publishAllowed && (
            <DropdownMenuItem onClick={() => void doPublish()}>
              <CloudUpload className="h-4 w-4" /> {t.web.detail.publish}
            </DropdownMenuItem>
          )}
          {unpublishAllowed && (
            <DropdownMenuItem onClick={() => void doUnpublish()}>
              <CloudOff className="h-4 w-4" /> {t.web.detail.unpublish}
            </DropdownMenuItem>
          )}
          {hasPublicLink && (
            <>
              <DropdownMenuItem onClick={() => void copyLink()}>
                <Copy className="h-4 w-4" /> {t.web.detail.copyLink}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  if (!openPublicLink(doc.shareToken)) toast.error(t.web.detail.shareTokenMissing)
                }}
              >
                <ExternalLink className="h-4 w-4" /> {t.web.detail.openLink}
              </DropdownMenuItem>
            </>
          )}

          {(markSentAllowed ||
            markCompleteAllowed ||
            paidAllowed ||
            quoteDecisionAllowed ||
            voidable) && <DropdownMenuSeparator />}
          {markSentAllowed && (
            <DropdownMenuItem onClick={() => void doStatus('sent', t.web.detail.sentToast)}>
              <Send className="h-4 w-4" /> {t.web.detail.markSent}
            </DropdownMenuItem>
          )}
          {markCompleteAllowed && (
            <DropdownMenuItem onClick={() => void doStatus('complete', t.web.detail.completeToast)}>
              <CheckCircle2 className="h-4 w-4" /> {t.web.detail.markComplete}
            </DropdownMenuItem>
          )}
          {paidAllowed && (
            <DropdownMenuItem onClick={() => setPayOpen(true)}>
              <CheckCircle2 className="h-4 w-4" /> {t.web.detail.markPaid}
            </DropdownMenuItem>
          )}
          {quoteDecisionAllowed && (
            <>
              <DropdownMenuItem onClick={() => void doAccept()}>
                <Check className="h-4 w-4" /> {t.web.detail.markAccepted}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void doDecline()}>
                <X className="h-4 w-4" /> {t.web.detail.markDeclined}
              </DropdownMenuItem>
            </>
          )}
          {voidable && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => setVoidOpen(true)}
            >
              <Ban className="h-4 w-4" /> {t.web.detail.voidDocument}
            </DropdownMenuItem>
          )}

          {(can(resource, 'create') || canUpdate) && <DropdownMenuSeparator />}
          {can(resource, 'create') && (
            <DropdownMenuItem onClick={() => void doDuplicate()}>
              <Copy className="h-4 w-4" /> {t.web.detail.duplicate}
            </DropdownMenuItem>
          )}
          {creditNoteAllowed && (
            <DropdownMenuItem onClick={() => void doCreditNote()}>
              <FileMinus2 className="h-4 w-4" /> {t.web.detail.createCreditNote}
            </DropdownMenuItem>
          )}
          {convertAllowed && (
            <DropdownMenuItem onClick={() => void doConvert()}>
              <FileText className="h-4 w-4" /> {t.web.detail.convertToInvoice}
            </DropdownMenuItem>
          )}
          {deletable && (
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4" /> {t.common.delete}
            </DropdownMenuItem>
          )}

          {hasListActions && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                {t.web.detail.pluginActions}
              </DropdownMenuLabel>
              <PluginSlot name="invoiceListActions" props={{ invoice: doc, refresh: onChanged }} />
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.web.detail.deleteConfirmTitle}
        description={t.web.detail.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={busy}
        onConfirm={doDelete}
      />

      <ConfirmDialog
        open={voidOpen}
        onOpenChange={setVoidOpen}
        title={t.web.detail.voidConfirmTitle}
        description={t.web.detail.voidConfirmDesc}
        confirmLabel={t.web.detail.voidDocument}
        cancelLabel={t.common.cancel}
        loading={busy}
        onConfirm={doVoid}
      />

      <Dialog open={payOpen} onOpenChange={(v) => !busy && setPayOpen(v)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.web.detail.confirmPayTitle}</DialogTitle>
            <DialogDescription>{t.web.detail.confirmPayDesc}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor={`pay-method-${doc.id}`}>{t.web.detail.paymentMethod}</Label>
            <Input
              id={`pay-method-${doc.id}`}
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              placeholder={t.web.detail.paymentMethodPlaceholder}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setPayOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button disabled={busy} onClick={() => void doPaid()}>
              {t.web.detail.markPaid}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {emailOpen && (
        <EmailDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          invoiceId={doc.id}
          invoiceNumber={doc.invoiceNumber}
          defaultSubject={`${quoteDoc ? t.web.detail.quoteTitle : creditNote ? t.web.detail.creditNoteTitle : t.web.detail.invoiceTitle} ${doc.invoiceNumber ?? ''}`.trim()}
          onSent={handleEmailSent}
        />
      )}
    </>
  )
}
